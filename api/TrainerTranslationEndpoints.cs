using System.Net;
using System.Security.Claims;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
public record TranslateTrainerNotesInput(int Version);
public static class TrainerTranslationEndpoints {
 static readonly HttpClient Client=new(){Timeout=TimeSpan.FromSeconds(60)};
 public static void MapTrainerTranslation(this WebApplication app){
 app.MapPost("/api/training-assessments/{id:guid}/translate",async(Guid id,TranslateTrainerNotesInput input,DocflowDb db,ClaimsPrincipal actor,IConfiguration config,CancellationToken cancellation)=>{
 var initial=await db.Set<TrainingAssessment>().AsNoTracking().FirstOrDefaultAsync(r=>r.Id==id,cancellation);
 if(initial==null)return Results.NotFound();
 var uid=actor.FindFirstValue(ClaimTypes.NameIdentifier)!;
 var manager=actor.IsInRole("Admin")||actor.IsInRole("HR")||actor.IsInRole("EmployeeManager");
 if(!manager&&!(await db.Set<TrainerAssignment>().AnyAsync(a=>a.Id==initial.AssignmentId&&a.TrainerId==uid,cancellation)&&await db.Set<ForeignWorkerProfile>().AnyAsync(p=>p.EmployeeId==uid&&p.IsTrainer&&p.WorkerType!="thai",cancellation)))return Results.Forbid();
 await using var tx=await db.Database.BeginTransactionAsync(cancellation);
 await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtext({initial.AssignmentId.ToString()}))",cancellation);
 var row=await db.Set<TrainingAssessment>().SingleAsync(r=>r.Id==id,cancellation);
 if(row.Version!=input.Version)return Results.Conflict(new{message="ข้อมูลถูกแก้ไขแล้ว กรุณาโหลดใหม่"});
 if(string.IsNullOrWhiteSpace(row.Notes))return Results.BadRequest(new{message="ยังไม่มีข้อความให้แปล"});
 if(row.NotesThai!=""&&row.NotesTranslatedSource==row.Notes)return Results.Ok(row);
 var key=config["GeminiTranslation:ApiKey"] ?? config["GEMINI_API_KEY"];
 if(string.IsNullOrWhiteSpace(key))return Results.Json(new{message="ยังไม่ได้ตั้งค่า Gemini API Key กรุณาติดต่อผู้ดูแลระบบ"},statusCode:503);
 try{
 var translated=await GeminiNotesTranslator.TranslateAsync(Client,key!,config["GeminiTranslation:Model"] ?? GeminiNotesTranslator.DefaultModel,row.Notes,cancellation);
 row.NotesThai=translated;row.NotesTranslatedSource=row.Notes;row.NotesTranslatedAt=DateTime.UtcNow;row.NotesTranslatedBy=uid;row.Version++;
 await db.SaveChangesAsync(cancellation);await tx.CommitAsync(cancellation);return Results.Ok(row);
 }catch(HttpRequestException ex) when(ex.StatusCode is HttpStatusCode.ServiceUnavailable or HttpStatusCode.BadGateway or HttpStatusCode.GatewayTimeout){return Results.Json(new{message="Gemini มีผู้ใช้งานหนาแน่นชั่วคราว ลองใหม่อัตโนมัติแล้ว กรุณารอสักครู่แล้วกดแปลอีกครั้ง"},statusCode:503);
 }catch(HttpRequestException ex) when(ex.StatusCode==HttpStatusCode.TooManyRequests){return Results.Json(new{message="Gemini จำกัดจำนวนคำขอหรือโควตาการแปล กรุณารอสักครู่ หรือติดต่อ Admin ตรวจโควตา"},statusCode:429);
 }catch(HttpRequestException ex) when(ex.StatusCode is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden){return Results.Json(new{message="Gemini ไม่อนุญาตให้ใช้ API Key นี้ กรุณาให้ Admin ตรวจ Key และสิทธิ์ใช้งาน"},statusCode:503);
 }catch(OperationCanceledException){return Results.Json(new{message="บริการแปลใช้เวลานานเกินไป กรุณาลองใหม่อีกครั้ง"},statusCode:504);
 }catch(Exception ex) when(ex is HttpRequestException or OperationCanceledException or JsonException or KeyNotFoundException or InvalidOperationException){return Results.Json(new{message="แปลไม่สำเร็จ กรุณาลองใหม่ภายหลัง"},statusCode:502);}
 }).RequireAuthorization();
 }
}

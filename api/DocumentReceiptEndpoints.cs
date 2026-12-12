using System.Security.Claims;
using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
public class DocumentReceiptEvent {
 public DateTime? CreatedAt {get;set;} public DateTime? UpdatedAt {get;set;}
 public Guid Id {get;set;} public Guid DocumentId {get;set;} public string Status {get;set;}="";public string Reason {get;set;}="";public string ActorName {get;set;}="";public string ActorId {get;set;}="";public DateTime RecordedAt {get;set;} public string PayloadHash {get;set;}="";
}
public record ReceiptFile(Guid Id,string Name,string Data);
public record ReceiptInput(Guid OperationId,string Status,string? Reason,ReceiptFile[] Files);
public static class DocumentReceiptEndpoints {
 public static void MapDocumentReceipts(this WebApplication app){
 app.MapPost("/api/documents/{id:guid}/receipt",async(Guid id,ReceiptInput input,DocflowDb db,ClaimsPrincipal actor)=>{
  if(input.OperationId==Guid.Empty||!new[]{"signed","refused","cancelled","stored"}.Contains(input.Status))return Results.BadRequest(new{message="กรุณาเลือกผลการลงนาม"});
  var reason=(input.Reason??"").Trim();if(reason.Length>1000)return Results.BadRequest(new{message="เหตุผลต้องไม่เกิน 1,000 ตัวอักษร"});
  if(input.Files==null||input.Files.Length>10)return Results.BadRequest(new{message="แนบได้ไม่เกิน 10 ไฟล์ต่อครั้ง"});
  var files=new List<DocumentReturnFile>();
  foreach(var file in input.Files){
   if(file.Id==Guid.Empty||string.IsNullOrWhiteSpace(file.Name)||file.Name.Length>200||!file.Name.EndsWith(".pdf",StringComparison.OrdinalIgnoreCase)||file.Data==null||file.Data.Length>14*1024*1024)return Results.BadRequest(new{message="กรุณาแนบ PDF ขนาดไม่เกิน 10 MB ต่อไฟล์"});
   byte[] data;try{data=Convert.FromBase64String(file.Data);}catch{return Results.BadRequest();}
   if(data.Length>10*1024*1024||!data.AsSpan().StartsWith("%PDF-"u8))return Results.BadRequest(new{message="ไฟล์ไม่ใช่ PDF หรือมีขนาดเกิน 10 MB"});
   files.Add(new(){Id=file.Id,DocumentId=id,Name=file.Name,Data=data});
  }
  if(files.Select(f=>f.Id).Distinct().Count()!=files.Count)return Results.BadRequest();
  var hash=Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(input)));
  await using var tx=await db.Database.BeginTransactionAsync();await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtext({id.ToString()}))");
  var d=await db.Set<IssuedDocument>().FindAsync(id);if(d==null)return Results.NotFound();
  if(d.Source=="upload"&&input.Status is not ("stored" or "cancelled")||d.Source!="upload"&&input.Status=="stored")return Results.BadRequest(new{message="สถานะไม่ตรงกับประเภทเอกสาร"});
  var prior=await db.Set<DocumentReceiptEvent>().FindAsync(input.OperationId);if(prior!=null)return prior.DocumentId==id&&prior.PayloadHash==hash?Results.Ok():Results.Conflict();
  if(d.ReceiptStatus!="waiting"||await db.Set<DocumentReturnFile>().AnyAsync(f=>f.DocumentId==id))return Results.Conflict(new{message="เอกสารอยู่ในคลังแล้ว ไม่สามารถแก้ไขสถานะได้"});
  // A previous refusal attachment is not proof of a signature. Require new signed evidence.
  if((input.Status=="signed"||input.Status=="stored")&&files.Count==0)return Results.BadRequest(new{message="กรุณาแนบเอกสารที่ลงนามครบแล้ว"});
  var ids=files.Select(f=>f.Id).ToArray();if(await db.Set<DocumentReturnFile>().AnyAsync(f=>ids.Contains(f.Id)))return Results.Conflict();
  var actorId=actor.FindFirstValue(ClaimTypes.NameIdentifier)!;var name=await db.Users.Where(u=>u.Id==actorId).Select(u=>u.FullName+" · "+u.EmployeeCode).SingleAsync();var now=DateTime.UtcNow;
  foreach(var f in files){f.UploadedBy=actorId;f.UploadedByName=name;f.AddedAt=now;db.Add(f);}
  d.ReceiptStatus=input.Status;d.ReceiptReason=reason;d.ReceiptAt=now;if(input.Status=="signed"||input.Status=="stored")d.StoredAt=now;
  db.Add(new DocumentReceiptEvent{Id=input.OperationId,DocumentId=id,Status=input.Status,Reason=reason,ActorId=actorId,ActorName=name,RecordedAt=now,PayloadHash=hash});await db.SaveChangesAsync();
  if(d.ChangeRequestId is Guid requestId)await PendingChangeService.Apply(db,requestId);
  await tx.CommitAsync();return Results.Ok();
 }).RequireAuthorization("ManageEmployees").WithMetadata(new Microsoft.AspNetCore.Mvc.RequestSizeLimitAttribute(150*1024*1024));
 }
}

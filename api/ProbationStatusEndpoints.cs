using System.Security.Claims;
using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;
public class ProbationStatus {[Key] public int Id{get;set;}public string Name{get;set;}="";}
public partial class AppUser {public int ProbationStatusId{get;set;}public int ProbationVersion{get;set;}}
public record ProbationStatusInput(int StatusId,int Version);
public static class ProbationStatusEndpoints {
 public const int Pending=1;
 public static void MapProbationStatus(this WebApplication app){
 app.MapGet("/api/probation-statuses",async(DocflowDb db)=>Results.Ok(await db.Set<ProbationStatus>().OrderBy(x=>x.Id).ToListAsync())).RequireAuthorization();
 app.MapPut("/api/employees/{id}/probation-status",async(string id,ProbationStatusInput input,DocflowDb db,ClaimsPrincipal actor)=>{
 var actorId=actor.FindFirstValue(ClaimTypes.NameIdentifier);
 if(!await (from ur in db.UserRoles join r in db.Roles on ur.RoleId equals r.Id where ur.UserId==actorId&&(r.Name=="HR"||r.Name=="Admin"||r.Name=="CEO") select ur).AnyAsync())return Results.Forbid();
 await using var tx=await db.Database.BeginTransactionAsync();await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtext({id}))");
 var u=await db.Users.FindAsync(id);if(u==null)return Results.NotFound();if(u.ProbationVersion!=input.Version)return Results.Conflict(new{message="ข้อมูลเปลี่ยนแล้ว กรุณาโหลดใหม่"});
 if(!await db.Set<ProbationStatus>().AnyAsync(x=>x.Id==input.StatusId))return Results.BadRequest(new{message="สถานะทดลองงานไม่ถูกต้อง"});
 u.ProbationStatusId=input.StatusId;u.ProbationVersion++;await db.SaveChangesAsync();await tx.CommitAsync();return Results.Ok(new{u.ProbationStatusId,u.ProbationVersion});
 }).RequireAuthorization();
 }
}

using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
public record AccessRoleInput(string Role,string[] ExpectedRoles);
public static class AccessEndpoints {
 public static readonly string[] Roles=["Employee","HR","Admin","CEO"];
 public static void MapAccessEndpoints(this WebApplication app){
  var group=app.MapGroup("/api/admin/access-users").RequireAuthorization(p=>p.RequireRole("Admin"));
  group.MapGet("",async(DocflowDb db)=>{
   var memberships=await (from ur in db.UserRoles join r in db.Roles on ur.RoleId equals r.Id select new{ur.UserId,r.Name}).ToListAsync();
   var users=await db.Users.AsNoTracking().OrderBy(u=>u.FullName).Select(u=>new{u.Id,employeeId=u.EmployeeCode,name=u.FullName,u.Department,u.Position}).ToListAsync();
   return Results.Ok(users.Select(u=>new{u.Id,u.employeeId,u.name,u.Department,u.Position,roles=memberships.Where(r=>r.UserId==u.Id).Select(r=>r.Name).ToArray()}));
  });
  group.MapGet("/{id}",async(string id,DocflowDb db,UserManager<AppUser> users)=>{
   var u=await users.FindByIdAsync(id);if(u==null)return Results.NotFound();
   var history=await db.Set<AuditRecord>().AsNoTracking().Where(a=>a.EntityType=="UserAccess"&&a.EntityId==id).OrderByDescending(a=>a.RecordedAt).Select(a=>new{a.Id,a.RecordedAt,a.ActorName,a.Changes}).ToListAsync();
   return Results.Ok(new{u.Id,employeeId=u.EmployeeCode,name=u.FullName,u.Department,u.Position,roles=await users.GetRolesAsync(u),history});
  });
  group.MapPut("/{id}",async(string id,AccessRoleInput input,ClaimsPrincipal principal,DocflowDb db,UserManager<AppUser> users)=>{
   if(!Roles.Contains(input.Role)||input.ExpectedRoles==null||input.ExpectedRoles.Length>20)return Results.BadRequest(new{message="กรุณาเลือกบทบาทที่ระบบรองรับ"});
   var actorId=principal.FindFirstValue(ClaimTypes.NameIdentifier)!;
   if(id==actorId)return Results.BadRequest(new{message="ไม่สามารถเปลี่ยนสิทธิ์บัญชีที่กำลังใช้งานได้"});
   await using var tx=await db.Database.BeginTransactionAsync();await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(78491502)");
   var actor=await users.FindByIdAsync(actorId);if(actor==null||!await users.IsInRoleAsync(actor,"Admin"))return Results.Forbid();
   var target=await users.FindByIdAsync(id);if(target==null)return Results.NotFound();
   var before=(await users.GetRolesAsync(target)).Order().ToArray();
   if(!before.SequenceEqual(input.ExpectedRoles.Distinct().Order()))return Results.Conflict(new{message="สิทธิ์ถูกเปลี่ยนโดยผู้ดูแลคนอื่นแล้ว กรุณาโหลดข้อมูลใหม่"});
   var after=(input.Role=="Employee"?new[]{"Employee"}:input.Role=="CEO"?new[]{"Employee","CEO","Admin"}:new[]{"Employee",input.Role}).Order().ToArray();
   if(before.SequenceEqual(after))return Results.Ok(new{roles=before});
   if(before.Contains("Admin")&&!after.Contains("Admin")){
    var admins=await users.GetUsersInRoleAsync("Admin");if(admins.Count<=1)return Results.Conflict(new{message="ระบบต้องมีผู้ดูแลอย่างน้อย 1 คน"});
   }
   var remove=before.Except(after).ToArray();var add=after.Except(before).ToArray();
   if(remove.Length>0){var result=await users.RemoveFromRolesAsync(target,remove);if(!result.Succeeded)return Results.Conflict(new{message="บันทึกสิทธิ์ไม่สำเร็จ กรุณาโหลดข้อมูลใหม่"});}
   if(add.Length>0){var result=await users.AddToRolesAsync(target,add);if(!result.Succeeded)return Results.Conflict(new{message="บันทึกสิทธิ์ไม่สำเร็จ กรุณาโหลดข้อมูลใหม่"});}
   var stamp=await users.UpdateSecurityStampAsync(target);if(!stamp.Succeeded)return Results.Conflict(new{message="ปรับปรุงการเข้าสู่ระบบไม่สำเร็จ"});
   db.Add(new AuditRecord{Id=Guid.NewGuid(),EntityType="UserAccess",EntityId=id,Action="update",RecordedAt=DateTime.UtcNow,ActorId=actorId,ActorName=actor.FullName+" · "+actor.EmployeeCode,Changes=JsonSerializer.Serialize(new{before,after})});
   await db.SaveChangesAsync();await tx.CommitAsync();return Results.Ok(new{roles=after});
  });
 }
}

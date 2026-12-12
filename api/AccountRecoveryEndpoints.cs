using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
public class AccountRecoveryRequest {
 public Guid Id { get; set; } = Guid.NewGuid();
 public string UserId { get; set; } = "";
 public string EmployeeCode { get; set; } = "";
 public string FullName { get; set; } = "";
 public string Email { get; set; } = "";
 public string Status { get; set; } = "pending";
 public DateTime? CreatedAt { get; set; }
 public DateTime? UpdatedAt { get; set; }
 public DateTime? ReviewedAt { get; set; }
 public string? ReviewedBy { get; set; }
}
public record RecoveryInput(string? EmployeeId, string? Name, string? Email);
public record ReviewRecoveryInput(bool Approve, string? Password);
public static class AccountRecoveryEndpoints {
 public static void MapAccountRecoveryEndpoints(this WebApplication app) {
  app.MapPost("/api/auth/recovery-request", async (RecoveryInput input, DocflowDb db, UserManager<AppUser> users) => {
   if(string.IsNullOrWhiteSpace(input.EmployeeId)||input.EmployeeId.Length>50||string.IsNullOrWhiteSpace(input.Name)||input.Name.Length>160||input.Email==null||input.Email.Length>254||!new EmailAddressAttribute().IsValid(input.Email.Trim()))return Results.BadRequest(new {message="กรุณากรอกรหัสพนักงาน ชื่อ–นามสกุล และอีเมลให้ครบ"});
   var accepted=Results.Ok(new {message="หากข้อมูลตรงกับบัญชี ระบบจะส่งคำขอให้ผู้ดูแลตรวจสอบ กรุณาติดต่อผู้ดูแลเพื่อยืนยันตัวตนและรับรหัสผ่านใหม่"});
   var found=await users.FindByNameAsync(input.EmployeeId.Trim());
   if(found==null||!string.Equals(found.Email,input.Email.Trim(),StringComparison.OrdinalIgnoreCase)||!string.Equals(found.FullName.Trim(),input.Name.Trim(),StringComparison.OrdinalIgnoreCase))return accepted;
   var id=found.Id;db.Entry(found).State=EntityState.Detached;
   await using var transaction=await db.Database.BeginTransactionAsync();
   var user=await db.Users.FromSqlInterpolated($"SELECT * FROM \"AspNetUsers\" WHERE \"Id\" = {id} FOR UPDATE").SingleAsync();
   if(await db.Set<AccountRecoveryRequest>().AnyAsync(r=>r.UserId==id&&(r.Status=="pending"||r.CreatedAt>DateTime.UtcNow.AddMinutes(-5))))return accepted;
   db.Set<AccountRecoveryRequest>().Add(new() {UserId=id,EmployeeCode=user.EmployeeCode,FullName=user.FullName,Email=user.Email!});
   await db.SaveChangesAsync();await transaction.CommitAsync();return accepted;
  }).RequireRateLimiting("auth");
  app.MapGet("/api/admin/recovery-requests",async(DocflowDb db)=>await db.Set<AccountRecoveryRequest>().AsNoTracking().OrderByDescending(r=>r.CreatedAt).ToListAsync()).RequireAuthorization(p=>p.RequireRole("Admin"));
  app.MapPost("/api/admin/recovery-requests/{id:guid}/review",async(Guid id,ReviewRecoveryInput input,ClaimsPrincipal principal,DocflowDb db,UserManager<AppUser> users)=>{
   if(input.Approve&&(string.IsNullOrEmpty(input.Password)||input.Password.Length>128))return Results.BadRequest(new{message="กรุณากำหนดรหัสผ่านใหม่ ไม่เกิน 128 ตัวอักษร"});
   await using var transaction=await db.Database.BeginTransactionAsync();
   var request=await db.Set<AccountRecoveryRequest>().FromSqlInterpolated($"SELECT * FROM \"AccountRecoveryRequest\" WHERE \"Id\" = {id} FOR UPDATE").SingleOrDefaultAsync();
   if(request==null)return Results.NotFound();if(request.Status!="pending")return Results.Conflict(new{message="คำขอนี้ดำเนินการแล้ว"});
   if(input.Approve){
    var user=await users.FindByIdAsync(request.UserId);if(user==null)return Results.NotFound();
    var result=await users.ResetPasswordAsync(user,await users.GeneratePasswordResetTokenAsync(user),input.Password!);
    if(!result.Succeeded)return Results.BadRequest(new{message="ตั้งรหัสผ่านไม่สำเร็จ"});
    user.LockoutEnd=null;user.AccessFailedCount=0;
   }
   request.Status=input.Approve?"approved":"rejected";request.ReviewedAt=DateTime.UtcNow;request.ReviewedBy=principal.FindFirstValue(ClaimTypes.NameIdentifier);
   db.Set<AuditRecord>().Add(new(){EntityType="AppUser",EntityId=request.UserId,Action=input.Approve?"password_reset":"recovery_rejected",RecordedAt=DateTime.UtcNow,ActorId=request.ReviewedBy,ActorName=principal.Identity?.Name??"Admin",Changes="[]"});
   await db.SaveChangesAsync();await transaction.CommitAsync();return Results.Ok(new{message=input.Approve?"ตั้งรหัสผ่านใหม่แล้ว กรุณาแจ้งพนักงานผ่านช่องทางที่ยืนยันตัวตนแล้ว":"ปฏิเสธคำขอแล้ว"});
  }).RequireAuthorization(p=>p.RequireRole("Admin"));
 }
}

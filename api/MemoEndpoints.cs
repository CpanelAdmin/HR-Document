using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
public class MemoTopic {
 public string Kind {get;set;}="legacy";
 [Key] public int Id {get;set;} public int Version {get;set;} public DateTime? CreatedAt {get;set;} public DateTime? UpdatedAt {get;set;} public string Name {get;set;}="";public string NameMy {get;set;}="";public string DescriptionMy {get;set;}="";
 public string PositiveExample {get;set;}="";public string NegativeExample {get;set;}="";public string EvaluationTopics {get;set;}="";
}
public class MemoRecord {
 [Key] public Guid Id {get;set;} public string EmployeeId {get;set;}="";public string Date {get;set;}="";
 public string Kind {get;set;}="";public int TopicId {get;set;} public string Details {get;set;}="";
 public string Department {get;set;}="";public string RecordedBy {get;set;}="";public string RecordedByName {get;set;}="";
 public int Version {get;set;}public DateTime? CreatedAt {get;set;}public DateTime? UpdatedAt {get;set;}
}
public record MemoInput(string? EmployeeId,string? Date,string? Kind,int TopicId,string? Details,int Version);
public static class MemoEndpoints {
 public static void MapMemos(this WebApplication app){
  var group=app.MapGroup("/api/memos").RequireAuthorization("ManageEmployees");
  group.MapGet("/topics",async(DocflowDb db)=>Results.Ok(await db.Set<MemoTopic>().AsNoTracking().OrderBy(t=>t.Id).ToListAsync()));
  group.MapGet("",async(DocflowDb db)=>Results.Ok(await (from m in db.Set<MemoRecord>().AsNoTracking() join e in db.Users on m.EmployeeId equals e.Id join t in db.Set<MemoTopic>() on m.TopicId equals t.Id orderby m.Date descending,m.CreatedAt descending select new {m.Id,m.EmployeeId,employeeCode=e.EmployeeCode,employeeName=e.FullName,m.Department,m.Date,m.Kind,m.TopicId,topic=t.Name,t.EvaluationTopics,m.Details,m.RecordedByName,m.Version,m.CreatedAt,m.UpdatedAt}).ToListAsync()));
  group.MapPut("/{id:guid}",async(Guid id,MemoInput input,DocflowDb db,ClaimsPrincipal actor)=>{
   if(id==Guid.Empty||string.IsNullOrWhiteSpace(input.EmployeeId)||!DateOnly.TryParseExact(input.Date,"yyyy-MM-dd",out _)||input.Kind is not ("positive" or "negative")||(input.Details?.Length??0)>4000||input.Version<0)return Results.BadRequest(new{message="กรุณากรอกข้อมูลที่ * ให้ครบ และระบุวันที่ให้ถูกต้อง"});
   var topic=await db.Set<MemoTopic>().FindAsync(input.TopicId);if(topic==null)return Results.BadRequest(new{message="กรุณาเลือกหัวข้อ MEMO จากรายการ"});
   if(topic.Kind!=input.Kind && !(topic.Kind=="legacy" && await db.Set<MemoRecord>().AnyAsync(m=>m.Id==id&&m.TopicId==input.TopicId&&m.Kind==input.Kind)))return Results.BadRequest(new{message="หัวข้อ MEMO ไม่ตรงกับประเภทที่เลือก"});
   var employee=await db.Users.FindAsync(input.EmployeeId);if(employee==null)return Results.BadRequest(new{message="ไม่พบพนักงาน"});
   await using var tx=await db.Database.BeginTransactionAsync();await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtext({id.ToString()}))");
   var row=await db.Set<MemoRecord>().FindAsync(id);
   if(row!=null&&row.Version!=input.Version){
    if(input.Version==0&&row.RecordedBy==actor.FindFirstValue(ClaimTypes.NameIdentifier)&&row.EmployeeId==input.EmployeeId&&row.Date==input.Date&&row.Kind==input.Kind&&row.TopicId==input.TopicId&&row.Details==(input.Details?.Trim()??""))return Results.Ok(row);
    return Results.Conflict(new{message="รายการถูกแก้ไขแล้ว กรุณาโหลดข้อมูลใหม่"});
   }
   if(row==null&&input.Version!=0)return Results.NotFound();
   if(row==null){var user=await db.Users.FindAsync(actor.FindFirstValue(ClaimTypes.NameIdentifier));row=new(){Id=id,RecordedBy=user!.Id,RecordedByName=user.FullName+" · "+user.EmployeeCode};db.Add(row);}
   row.EmployeeId=employee.Id;row.Department=employee.Department;row.Date=input.Date!;row.Kind=input.Kind!;row.TopicId=input.TopicId;row.Details=(input.Details?.Trim()??"");row.Version++;
   await db.SaveChangesAsync();await tx.CommitAsync();return Results.Ok(row);
  });
 }
}

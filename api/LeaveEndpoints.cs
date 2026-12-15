using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
public class LeaveRecord {
 public Guid Id{get;set;} public string EmployeeId{get;set;}=""; public string LeaveType{get;set;}=""; public string Note{get;set;}=""; public DateOnly StartDate{get;set;} public DateOnly EndDate{get;set;} public decimal TotalDays{get;set;} public string PayloadHash{get;set;}=""; public string CreatedBy{get;set;}=""; public string CreatedByName{get;set;}=""; public DateTime? CreatedAt{get;set;} public DateTime? UpdatedAt{get;set;} public List<LeaveDay> Days{get;set;}=[];
}
public class LeaveDay {public Guid Id{get;set;} public Guid LeaveRecordId{get;set;} public DateOnly Date{get;set;} public string Kind{get;set;}="full"; public decimal Units{get;set;} public DateTime? CreatedAt{get;set;} public DateTime? UpdatedAt{get;set;}}
public record LeaveDayInput(string Date,string Kind);
public record LeaveFileInput(Guid Id,string Name,string Data);
public record LeaveInput(string EmployeeId,string LeaveType,string StartDate,string EndDate,string? Note,List<LeaveDayInput>? Days,List<LeaveFileInput>? Files=null);
public class LeaveAttachment {public Guid Id{get;set;} public Guid LeaveRecordId{get;set;} public string Name{get;set;}="";public string ContentType{get;set;}="";public byte[] Data{get;set;}=[];public string UploadedBy{get;set;}="";public DateTime? CreatedAt{get;set;}public DateTime? UpdatedAt{get;set;}}
public static class LeaveEndpoints {
 static List<LeaveAttachment>? Files(List<LeaveFileInput>? inputs,Guid recordId,string actor){
  if(inputs==null)return [];if(inputs.Count>10||inputs.Select(f=>f.Id).Distinct().Count()!=inputs.Count)return null;
  var result=new List<LeaveAttachment>();foreach(var f in inputs){if(f.Id==Guid.Empty||string.IsNullOrWhiteSpace(f.Name)||f.Name.Length>200||f.Data==null||f.Data.Length>14*1024*1024)return null;byte[] bytes;try{bytes=Convert.FromBase64String(f.Data);}catch{return null;}if(bytes.Length==0||bytes.Length>10*1024*1024)return null;
   var ext=Path.GetExtension(f.Name).ToLowerInvariant();var type=ext==".pdf"&&bytes.AsSpan().StartsWith("%PDF-"u8)?"application/pdf":(ext==".jpg"||ext==".jpeg")&&bytes.AsSpan().StartsWith(new byte[]{255,216,255})?"image/jpeg":ext==".png"&&bytes.AsSpan().StartsWith(new byte[]{137,80,78,71,13,10,26,10})?"image/png":"";if(type=="")return null;
   result.Add(new(){Id=f.Id,LeaveRecordId=recordId,Name=Path.GetFileName(f.Name),ContentType=type,Data=bytes,UploadedBy=actor,CreatedAt=DateTime.UtcNow,UpdatedAt=DateTime.UtcNow});}return result;
 }

 public static void MapLeaveEndpoints(this WebApplication app){
 app.MapGet("/api/leave-types",()=>Results.Ok(new{current=LeaveDefinitions.Current,all=LeaveDefinitions.All})).RequireAuthorization();
 app.MapPost("/api/leaves/{id:guid}/files",async(Guid id,List<LeaveFileInput> input,ClaimsPrincipal actor,DocflowDb db)=>{
  var actorId=actor.FindFirstValue(ClaimTypes.NameIdentifier)!;var files=Files(input,id,actorId);if(files==null||files.Count==0)return Results.BadRequest(new{message="เลือก PDF/JPG/PNG ไม่เกิน 10 MB ต่อไฟล์ สูงสุด 10 ไฟล์"});
  await using var tx=await db.Database.BeginTransactionAsync();await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtext({id.ToString()}))");if(!await db.Set<LeaveRecord>().AnyAsync(r=>r.Id==id))return Results.NotFound();
  foreach(var file in files){var old=await db.Set<LeaveAttachment>().FindAsync(file.Id);if(old!=null){if(old.LeaveRecordId!=id||old.UploadedBy!=actorId||old.Name!=file.Name||!old.Data.SequenceEqual(file.Data))return Results.Conflict();}else db.Add(file);}await db.SaveChangesAsync();await tx.CommitAsync();return Results.Ok();
 }).RequireAuthorization("ManageEmployees");
 app.MapGet("/api/leaves/{id:guid}/files/{fileId:guid}",async(Guid id,Guid fileId,DocflowDb db)=>{var f=await db.Set<LeaveAttachment>().AsNoTracking().FirstOrDefaultAsync(f=>f.LeaveRecordId==id&&f.Id==fileId);return f==null?Results.NotFound():Results.File(f.Data,f.ContentType,f.Name,enableRangeProcessing:true);}).RequireAuthorization("ManageEmployees");

 app.MapGet("/api/leaves",async(string? employeeId,DocflowDb db)=>await db.Set<LeaveRecord>().AsNoTracking().Where(r=>employeeId==null||r.EmployeeId==employeeId).OrderByDescending(r=>r.CreatedAt).Select(r=>new{r.Id,r.EmployeeId,EmployeeCode=db.Users.Where(u=>u.Id==r.EmployeeId).Select(u=>u.EmployeeCode).First(),EmployeeName=db.Users.Where(u=>u.Id==r.EmployeeId).Select(u=>u.FullName).First(),Department=db.Users.Where(u=>u.Id==r.EmployeeId).Select(u=>u.Department).First(),r.LeaveType,r.Note,r.StartDate,r.EndDate,r.TotalDays,r.CreatedAt,r.CreatedByName,Files=db.Set<LeaveAttachment>().Where(f=>f.LeaveRecordId==r.Id).OrderBy(f=>f.CreatedAt).Select(f=>new{f.Id,f.Name,f.ContentType,f.CreatedAt,UploadedBy=db.Users.Where(u=>u.Id==f.UploadedBy).Select(u=>u.FullName).FirstOrDefault()}).ToList(),Days=r.Days.OrderBy(d=>d.Date).Select(d=>new{d.Date,d.Kind,d.Units}).ToList()}).ToListAsync()).RequireAuthorization("ManageEmployees");
 app.MapPut("/api/leaves/{id:guid}",async(Guid id,LeaveInput input,DocflowDb db,ClaimsPrincipal actor)=>{
  if(id==Guid.Empty||!LeaveDefinitions.IsValid(input.LeaveType)||(input.Note?.Length??0)>1000||!DateOnly.TryParseExact(input.StartDate,"yyyy-MM-dd",out var start)||!DateOnly.TryParseExact(input.EndDate,"yyyy-MM-dd",out var end)||end<start||end.DayNumber-start.DayNumber>365)return Results.BadRequest(new{message="กรุณาตรวจสอบประเภทลาและช่วงวันที่ (ไม่เกิน 366 วัน)"});
  if(input.Days==null||input.Days.Count!=end.DayNumber-start.DayNumber+1)return Results.BadRequest(new{message="กรุณาสร้างรายการรายวันให้ครบช่วงวันที่"});
  var days=new List<LeaveDay>();var seen=new HashSet<DateOnly>();
  foreach(var item in input.Days){if(!DateOnly.TryParseExact(item.Date,"yyyy-MM-dd",out var date)||date<start||date>end||!seen.Add(date)||!new[]{"full","morning","afternoon","holiday"}.Contains(item.Kind))return Results.BadRequest(new{message="วันที่หรือระยะเวลาการลาไม่ถูกต้อง"});days.Add(new(){Id=Guid.NewGuid(),LeaveRecordId=id,Date=date,Kind=item.Kind,Units=item.Kind=="full"?1:item.Kind=="holiday"?0:0.5m});}
  if(days.Sum(d=>d.Units)==0)return Results.BadRequest(new{message="ต้องมีวันลาอย่างน้อยครึ่งวัน"});
  var actorId=actor.FindFirstValue(ClaimTypes.NameIdentifier)!;var hash=Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(JsonSerializer.Serialize(input))));
  await using var tx=await db.Database.BeginTransactionAsync();await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtext({input.EmployeeId}))");
  var attachments=Files(input.Files,id,actorId);if(attachments==null)return Results.BadRequest(new{message="แนบ PDF/JPG/PNG ไม่เกิน 10 MB ต่อไฟล์ สูงสุด 10 ไฟล์"});
  var existing=await db.Set<LeaveRecord>().FindAsync(id);if(existing!=null)return existing.CreatedBy==actorId&&existing.PayloadHash==hash?Results.Ok(new{id,totalDays=existing.TotalDays}):Results.Conflict(new{message="รายการนี้บันทึกแล้ว กรุณาเปิดรายการใหม่"});
  if(!await db.Users.AnyAsync(u=>u.Id==input.EmployeeId))return Results.NotFound();
  var prior=await db.Set<LeaveRecord>().Where(r=>r.EmployeeId==input.EmployeeId).SelectMany(r=>r.Days).Where(d=>d.Date>=start&&d.Date<=end&&d.Units>0).ToListAsync();
  foreach(var d in days.Where(d=>d.Units>0)){if(prior.Any(p=>p.Date==d.Date&&(p.Kind=="full"||d.Kind=="full"||p.Kind==d.Kind)))return Results.Conflict(new{message=$"วันที่ {d.Date:dd/MM/yyyy} มีรายการลาหรือขาดงานในช่วงเวลานี้แล้ว"});}
  var now=DateTime.UtcNow;foreach(var d in days){d.CreatedAt=now;d.UpdatedAt=now;}var row=new LeaveRecord{Id=id,EmployeeId=input.EmployeeId,LeaveType=input.LeaveType,StartDate=start,EndDate=end,Note=input.Note?.Trim()??"",TotalDays=days.Sum(d=>d.Units),PayloadHash=hash,CreatedBy=actorId,CreatedByName=await db.Users.Where(u=>u.Id==actorId).Select(u=>u.FullName).SingleAsync(),CreatedAt=now,UpdatedAt=now,Days=days};db.Add(row);db.AddRange(attachments);await db.SaveChangesAsync();await tx.CommitAsync();return Results.Ok(new{id,totalDays=row.TotalDays});
 }).RequireAuthorization("ManageEmployees");
 }
}

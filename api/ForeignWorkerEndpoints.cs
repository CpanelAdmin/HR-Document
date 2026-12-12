using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Identity;
public class ForeignWorkerProfile {
 [Key] public string EmployeeId {get;set;}="";
 public string WorkerType {get;set;}="thai";
 public string[] Positions {get;set;}=[];
 public bool IsTrainer {get;set;}
 public int Version {get;set;}
 public DateTime? CreatedAt {get;set;} public DateTime? UpdatedAt {get;set;}
 public string UpdatedBy {get;set;}="";
 public string Owner {get;set;}="";
 public string Note {get;set;}="";
 public string PassportNumber {get;set;}="";
 public string PassportRenew {get;set;}="";
 public string PassportEnd {get;set;}="";
 public string WpNumber {get;set;}="";
 public string WpRenew {get;set;}="";
 public string WpStart {get;set;}="";
 public string WpEnd {get;set;}="";
 public string VisaType {get;set;}="";
 public string VisaRenew {get;set;}="";
 public string VisaStart {get;set;}="";
 public string VisaEnd {get;set;}="";
 public string ReportLast {get;set;}="";
 public string ReportNext {get;set;}="";
 public string Tm30 {get;set;}="";
 public string MouRound {get;set;}="";
 public string MouEnd {get;set;}="";
 [System.ComponentModel.DataAnnotations.Schema.NotMapped] public string MouStatus => DateOnly.TryParseExact(MouEnd,"yyyy-MM-dd",out var end)?(end<DateOnly.FromDateTime(DateTime.UtcNow.AddHours(7))?"หมดอายุ":"ยังไม่หมดอายุ"):"ยังไม่ระบุวันหมดอายุ";
 public string MouDocuments {get;set;}="";
 public string MouNote {get;set;}="";
 public string WpAppointment {get;set;}="";
 public string ApplicationNumber {get;set;}="";
 public string EwpSequence {get;set;}="";
 public string EmploymentStatus {get;set;}="";
 public string WpReferenceNote {get;set;}="";
 public string PassportChecklist {get;set;}="";
 public string WpChecklist {get;set;}="";
 public string VisaChecklist {get;set;}="";
 public string ReportChecklist {get;set;}="";
 public string Tm30Checklist {get;set;}="";
}
public static class ForeignWorkerEndpoints {
 public static string[] ParsePositions(string value)=>value.Split(" · ",StringSplitOptions.RemoveEmptyEntries|StringSplitOptions.TrimEntries).Select(v=>v.Equals("Trainer",StringComparison.OrdinalIgnoreCase)||v=="เทรนเนอร์ (Trainer)"?"เทรนเนอร์":v).Distinct(StringComparer.OrdinalIgnoreCase).ToArray();
 public static bool HasTrainer(IEnumerable<string> positions)=>positions.Any(v=>v=="เทรนเนอร์"||v.Equals("Trainer",StringComparison.OrdinalIgnoreCase));
 public static void MapForeignWorkers(this WebApplication app){
 app.MapGet("/api/lookups/foreign-positions",async(DocflowDb db)=>{
 var positions=await db.Users.AsNoTracking().Where(u=>u.Position!="").Select(u=>u.Position).Distinct().ToListAsync();
 return Results.Ok(positions.SelectMany(ParsePositions).Append("เทรนเนอร์").Distinct(StringComparer.OrdinalIgnoreCase).OrderBy(s=>s).ToArray());
 }).RequireAuthorization("ManageEmployees");
 app.MapGet("/api/employees/{id}/foreign-worker",async(string id,DocflowDb db)=>{
 var u=await db.Users.AsNoTracking().FirstOrDefaultAsync(u=>u.Id==id);if(u==null)return Results.NotFound();
 return Results.Ok(await db.Set<ForeignWorkerProfile>().AsNoTracking().FirstOrDefaultAsync(p=>p.EmployeeId==id)??new ForeignWorkerProfile{EmployeeId=id,Positions=ParsePositions(u.Position),WorkerType=new[]{"พม่า","เมียนมา","Myanmar","Burmese"}.Contains(u.Nationality)?"myanmar":"thai"});
 }).RequireAuthorization("ManageEmployees");
 app.MapGet("/api/reports/foreign-workers",async(DocflowDb db)=>Results.Ok(await (from p in db.Set<ForeignWorkerProfile>().AsNoTracking() join u in db.Users.AsNoTracking() on p.EmployeeId equals u.Id where p.WorkerType!="thai" select new {id=u.Id,code=u.EmployeeCode,name=u.FullName,department=u.Department,position=u.Position,profile=p}).ToListAsync())).RequireAuthorization("ManageEmployees");
 app.MapPut("/api/employees/{id}/foreign-worker",async(string id,ForeignWorkerProfile input,DocflowDb db,ClaimsPrincipal actor)=>{
 if(input.Positions==null||input.Positions.Length>10||input.Positions.Any(s=>string.IsNullOrWhiteSpace(s)||s.Contains(" · "))||string.Join(" · ",input.Positions).Length>160)return Results.BadRequest(new{message="เลือกได้ไม่เกิน 10 ตำแหน่ง และรวมไม่เกิน 160 ตัวอักษร"});
 var positions=ParsePositions(string.Join(" · ",input.Positions));
 if(!new[]{"thai","myanmar","other"}.Contains(input.WorkerType))return Results.BadRequest(new{message="เลือกประเภทพนักงานให้ถูกต้อง"});
 foreach(var name in FieldNames){var value=(string?)typeof(ForeignWorkerProfile).GetProperty(name)!.GetValue(input);if(value==null||value.Length>2000)return Results.BadRequest(new{message="ข้อมูลแต่ละช่องต้องไม่เกิน 2,000 ตัวอักษร"});}
 foreach(var name in DateFields){var value=(string)typeof(ForeignWorkerProfile).GetProperty(name)!.GetValue(input)!;if(value!=""&&!DateOnly.TryParseExact(value,"yyyy-MM-dd",out _))return Results.BadRequest(new{message="กรุณาระบุวันที่ให้ถูกต้อง"});}
 foreach(var pair in new[]{("PassportRenew","PassportEnd"),("WpRenew","WpEnd"),("VisaRenew","VisaEnd"),("ReportLast","ReportNext"),("MouRound","MouEnd")}){var a=(string)typeof(ForeignWorkerProfile).GetProperty(pair.Item1)!.GetValue(input)!;var b=(string)typeof(ForeignWorkerProfile).GetProperty(pair.Item2)!.GetValue(input)!;if(a!=""&&b!=""&&string.CompareOrdinal(a,b)>0)return Results.BadRequest(new{message="วันหมดอายุ / ครบกำหนดต้องไม่ก่อนวันที่ดำเนินการล่าสุด"});}
 if(input.EmploymentStatus!=""&&!new[]{"อยู่","ออก"}.Contains(input.EmploymentStatus))return Results.BadRequest(new{message="สถานะพนักงานไม่ถูกต้อง"});
 await using var tx=await db.Database.BeginTransactionAsync();await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtext({id}))");
 var u=await db.Users.FromSqlInterpolated($"SELECT * FROM \"AspNetUsers\" WHERE \"Id\" = {id} FOR UPDATE").SingleOrDefaultAsync();if(u==null)return Results.NotFound();
 var p=await db.Set<ForeignWorkerProfile>().FirstOrDefaultAsync(p=>p.EmployeeId==id);
 if((p?.Version??0)!=input.Version)return Results.Conflict(new{message="ข้อมูลถูกแก้ไขแล้ว กรุณาโหลดใหม่ก่อนบันทึก"});
 if(input.WorkerType!="thai"&&u.Position!=""&&positions.Length==0)return Results.BadRequest(new{message="กรุณาเลือกตำแหน่งอย่างน้อยหนึ่งรายการ"});
 if(p==null){p=new(){EmployeeId=id};db.Add(p);}foreach(var name in FieldNames)typeof(ForeignWorkerProfile).GetProperty(name)!.SetValue(p,((string)typeof(ForeignWorkerProfile).GetProperty(name)!.GetValue(input)!).Trim());
 if(input.WorkerType!="thai"){
 var newPosition=string.Join(" · ",positions);
 if(u.Position!=newPosition){
 var recorder=await db.Users.AsNoTracking().FirstAsync(a=>a.Id==actor.FindFirstValue(ClaimTypes.NameIdentifier));
 db.EmploymentChanges.Add(new(){EmployeeId=u.Id,EmployeeCode=u.EmployeeCode,EmployeeName=u.FullName,OldDepartment=u.Department,NewDepartment=u.Department,OldPosition=u.Position,NewPosition=newPosition,OldSalary=u.Salary,NewSalary=u.Salary,EffectiveDate=DateOnly.FromDateTime(DateTime.UtcNow.AddHours(7)),Reason="ปรับตำแหน่งแรงงานต่างด้าว",RecordedAt=DateTime.UtcNow,RecordedById=recorder.Id,RecordedByCode=recorder.EmployeeCode,RecordedByName=recorder.FullName});
 u.Position=newPosition;u.EmploymentVersion++;u.ConcurrencyStamp=Guid.NewGuid().ToString();
 }
 }
 p.Positions=positions;p.IsTrainer=input.WorkerType!="thai"&&HasTrainer(positions);p.WorkerType=input.WorkerType;p.Version++;p.UpdatedBy=actor.FindFirstValue(ClaimTypes.NameIdentifier)!;
 if(p.WorkerType=="myanmar")u.Nationality="เมียนมา";else if(p.WorkerType=="thai")u.Nationality="ไทย";
 await db.SaveChangesAsync();await tx.CommitAsync();return Results.Ok(p);
 }).RequireAuthorization("ManageEmployees");
 }
 public static readonly string[] FieldNames=["Owner","Note","PassportNumber","PassportRenew","PassportEnd","WpNumber","WpRenew","WpStart","WpEnd","VisaType","VisaRenew","VisaStart","VisaEnd","ReportLast","ReportNext","Tm30","MouRound","MouEnd","MouDocuments","MouNote","WpAppointment","ApplicationNumber","EwpSequence","EmploymentStatus","WpReferenceNote","PassportChecklist","WpChecklist","VisaChecklist","ReportChecklist","Tm30Checklist"];
 static readonly string[] DateFields=["PassportRenew","PassportEnd","WpRenew","WpStart","WpEnd","VisaRenew","VisaStart","VisaEnd","ReportLast","ReportNext","Tm30","MouRound","MouEnd","WpAppointment"];
}

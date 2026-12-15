using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
public class MonthlyLatenessImport {
 [Key] public string Month{get;set;}="";public string FileName{get;set;}="";public int Version{get;set;}public string ImportedBy{get;set;}="";public string ImportedByName{get;set;}="";public DateTime? CreatedAt{get;set;}public DateTime? UpdatedAt{get;set;}
}
public class MonthlyLateness {
 public Guid Id{get;set;}public string Month{get;set;}="";public string EmployeeId{get;set;}="";public int LateCount{get;set;}public int LateMinutes{get;set;}public decimal? AbsentDays{get;set;}public decimal? SickDays{get;set;}public decimal? PersonalDays{get;set;}public decimal? VacationDays{get;set;}public decimal? UnpaidDays{get;set;}public decimal? OrdinationDays{get;set;}public DateTime? CreatedAt{get;set;}public DateTime? UpdatedAt{get;set;}
}
public record LatenessRowInput(string EmployeeCode,int? LateCount,int? LateMinutes,decimal? AbsentDays=null,decimal? SickDays=null,decimal? PersonalDays=null,decimal? VacationDays=null,decimal? UnpaidDays=null,decimal? OrdinationDays=null);
public record LatenessImportInput(string Month,string FileName,int ExpectedVersion,List<LatenessRowInput>? Rows);
public static class LatenessEndpoints {
 static bool ValidMonth(string? month)=>month!=null&&System.Text.RegularExpressions.Regex.IsMatch(month,@"^20\d{2}-(0[1-9]|1[0-2])$");
 static async Task<(List<object> Errors,List<(LatenessRowInput Row,AppUser User)> Valid)> Check(LatenessImportInput input,DocflowDb db){
  var errors=new List<object>();var valid=new List<(LatenessRowInput,AppUser)>();
  if(!ValidMonth(input.Month))errors.Add(new{row=0,message="เลือกเดือนให้ถูกต้อง (ค.ศ.)"});
  if(input.Rows==null||input.Rows.Count==0||input.Rows.Count>10000){errors.Add(new{row=0,message="ไฟล์ต้องมี 1–10,000 รายการ"});return(errors,valid);}
  var codes=input.Rows.Select(r=>(r.EmployeeCode??"").Trim().ToUpperInvariant()).ToList();
  var users=await db.Users.AsNoTracking().Where(u=>codes.Contains(u.EmployeeCode.ToUpper())).ToListAsync();var seen=new HashSet<string>();
  for(var i=0;i<input.Rows.Count;i++){var r=input.Rows[i];var code=codes[i];var matches=users.Where(u=>u.EmployeeCode.ToUpperInvariant()==code).ToList();var messages=new List<string>();
   if(!seen.Add(code))messages.Add("รหัสพนักงานซ้ำในไฟล์");if(matches.Count!=1)messages.Add(matches.Count==0?"ไม่พบรหัสพนักงาน":"รหัสพนักงานซ้ำในระบบ");
   if(r.LateCount is null or <0 or >31)messages.Add("จำนวนครั้งต้องเป็น 0–31");if(r.LateMinutes is null or <0 or >44640)messages.Add("นาทีต้องเป็น 0–44,640");
   if((r.LateCount==0&&r.LateMinutes>0)||(r.LateCount>0&&r.LateMinutes<r.LateCount))messages.Add("จำนวนครั้งกับนาทีไม่สอดคล้องกัน");
   if(r.AbsentDays is <0 or >31)messages.Add("ขาดงานต้องเป็น 0–31 วัน");if(r.SickDays is <0 or >31)messages.Add("ลาป่วยต้องเป็น 0–31 วัน");if(r.PersonalDays is <0 or >31)messages.Add("ลากิจต้องเป็น 0–31 วัน");if(r.VacationDays is <0 or >31)messages.Add("พักร้อนต้องเป็น 0–31 วัน");if(r.UnpaidDays is <0 or >31)messages.Add("หยุดไม่จ่ายค่าจ้างต้องเป็น 0–31 วัน");if(r.OrdinationDays is <0 or >31)messages.Add("ลาบวชต้องเป็น 0–31 วัน");if(messages.Count>0)errors.Add(new{row=i+1,employeeCode=r.EmployeeCode,message=string.Join(" / ",messages)});else valid.Add((r,matches[0]));
  }return(errors,valid);
 }
 public static void MapLateness(this WebApplication app){var group=app.MapGroup("/api/lateness").RequireAuthorization("ManageEmployees");
 group.MapGet("",async(string? month,DocflowDb db)=>Results.Ok(new{imports=await db.Set<MonthlyLatenessImport>().AsNoTracking().OrderByDescending(x=>x.Month).ToListAsync(),rows=await (from r in db.Set<MonthlyLateness>().AsNoTracking() join u in db.Users on r.EmployeeId equals u.Id where month==null||month==""||r.Month==month orderby r.Month descending,u.EmployeeCode select new{r.Id,r.Month,r.EmployeeId,employeeCode=u.EmployeeCode,employeeName=u.FullName,department=u.Department,r.LateCount,r.LateMinutes,r.AbsentDays,r.SickDays,r.PersonalDays,r.VacationDays,r.UnpaidDays,r.OrdinationDays}).ToListAsync()}));
 group.MapPost("/preview",async(LatenessImportInput input,DocflowDb db)=>{var result=await Check(input,db);var existing=await db.Set<MonthlyLatenessImport>().AsNoTracking().FirstOrDefaultAsync(x=>x.Month==input.Month);return Results.Ok(new{errors=result.Errors,version=existing?.Version??0,rows=result.Valid.Select(x=>new{employeeCode=x.User.EmployeeCode,employeeName=x.User.FullName,department=x.User.Department,x.Row.LateCount,x.Row.LateMinutes,x.Row.AbsentDays,x.Row.SickDays,x.Row.PersonalDays,x.Row.VacationDays,x.Row.UnpaidDays,x.Row.OrdinationDays})});});
 group.MapPost("/import",async(LatenessImportInput input,DocflowDb db,ClaimsPrincipal actor)=>{
  if(input.ExpectedVersion<0||string.IsNullOrWhiteSpace(input.FileName)||input.FileName.Length>250)return Results.BadRequest(new{message="ข้อมูลไฟล์ไม่ถูกต้อง"});
  var result=await Check(input,db);if(result.Errors.Count>0)return Results.BadRequest(new{message="พบข้อมูลไม่ถูกต้อง กรุณาตรวจไฟล์",errors=result.Errors});
  await using var tx=await db.Database.BeginTransactionAsync();await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtext({"lateness:"+input.Month}))");
  var batch=await db.Set<MonthlyLatenessImport>().FindAsync(input.Month);if((batch?.Version??0)!=input.ExpectedVersion)return Results.Conflict(new{message="ข้อมูลเดือนนี้มีการเปลี่ยนแปลง กรุณาตรวจไฟล์อีกครั้ง"});
  if(batch==null){batch=new(){Month=input.Month};db.Add(batch);}batch.FileName=Path.GetFileName(input.FileName);batch.Version++;batch.ImportedBy=actor.FindFirstValue(ClaimTypes.NameIdentifier)!;batch.ImportedByName=await db.Users.Where(u=>u.Id==batch.ImportedBy).Select(u=>u.FullName).SingleAsync();
  var old=await db.Set<MonthlyLateness>().Where(x=>x.Month==input.Month).ToListAsync();db.RemoveRange(old);await db.SaveChangesAsync();
  db.AddRange(result.Valid.Select(x=>new MonthlyLateness{Id=Guid.NewGuid(),Month=input.Month,EmployeeId=x.User.Id,LateCount=x.Row.LateCount!.Value,LateMinutes=x.Row.LateMinutes!.Value,AbsentDays=x.Row.AbsentDays,SickDays=x.Row.SickDays,PersonalDays=x.Row.PersonalDays,VacationDays=x.Row.VacationDays,UnpaidDays=x.Row.UnpaidDays,OrdinationDays=x.Row.OrdinationDays}));await db.SaveChangesAsync();await tx.CommitAsync();return Results.Ok(new{batch.Month,batch.Version,count=result.Valid.Count});
 });}
}

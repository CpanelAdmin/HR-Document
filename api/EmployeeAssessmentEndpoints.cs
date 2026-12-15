using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
public class AssessmentMaster {
 [Key] public int Id{get;set;}=1;public int Version{get;set;}public bool Configured{get;set;}public string RulesJson{get;set;}="{}";public DateTime? CreatedAt{get;set;}public DateTime? UpdatedAt{get;set;}
}
public record MemoWeight(int TopicId,decimal Positive,decimal Negative);
public record AssessmentRules(List<MemoWeight> Memo,decimal LeaveDaysPerPoint,decimal LeavePoints,decimal LateMinutesPerPoint,decimal LatePoints,decimal AbsencePoints,decimal VerbalPoints,decimal WrittenPoints,decimal? MaximumScore,bool FloorAtZero);
public record MasterInput(int Version,AssessmentRules Rules);
public class EmployeeAssessment {
 public string AssessmentType{get;set;}="annual";public Guid Id{get;set;}public string EmployeeId{get;set;}="";public DateOnly StartDate{get;set;}public DateOnly EndDate{get;set;}public int Version{get;set;}public int RuleVersion{get;set;}public string RulesJson{get;set;}="{}";public string SnapshotJson{get;set;}="{}";public string InputJson{get;set;}="{}";public string RecordedBy{get;set;}="";public string RecordedByName{get;set;}="";public DateTime? CreatedAt{get;set;}public DateTime? UpdatedAt{get;set;}
}
public record AssessmentItemInput(int CriterionId,List<decimal?> Scores,string? Details);
public record EmployeeAssessmentInput(string EmployeeId,string StartDate,string EndDate,List<string> ReviewerIds,List<AssessmentItemInput> Items,string? Details,int Version,int RuleVersion,string AssessmentType="annual");
public static class EmployeeAssessmentEndpoints {
 static readonly JsonSerializerOptions Json=new(JsonSerializerDefaults.Web);
 static string Serialize(object o)=>JsonSerializer.Serialize(o,Json);
 static T Parse<T>(string s)=>JsonSerializer.Deserialize<T>(s,Json)!;
 static bool DateRange(EmployeeAssessmentInput input,out DateOnly start,out DateOnly end){start=default;end=default;return DateOnly.TryParseExact(input.StartDate,"yyyy-MM-dd",out start)&&DateOnly.TryParseExact(input.EndDate,"yyyy-MM-dd",out end)&&end>=start&&end.DayNumber-start.DayNumber<=730;}
 public static void MapEmployeeAssessments(this WebApplication app){
 var g=app.MapGroup("/api/employee-assessments").RequireAuthorization("ManageEmployees");
 g.MapGet("/eligible-employees",async(string? type,DocflowDb db)=>Results.Ok(await db.Users.AsNoTracking().Where(u=>!db.Set<ForeignWorkerProfile>().Any(p=>p.EmployeeId==u.Id&&p.WorkerType!="thai")&&(type!="probation"||u.ProbationStatusId==ProbationStatusEndpoints.Pending)).Select(u=>u.Id).ToListAsync()));
 g.MapGet("/master",async(DocflowDb db)=>{var master=await db.Set<AssessmentMaster>().AsNoTracking().SingleAsync();return Results.Ok(new{master.Version,master.Configured,rules=Parse<AssessmentRules>(master.RulesJson),topics=await db.Set<MemoTopic>().AsNoTracking().OrderBy(t=>t.Id).Select(t=>new{t.Id,t.Name}).ToListAsync()});}).RequireAuthorization(p=>p.RequireRole("Admin"));
 g.MapGet("/configuration",async(DocflowDb db)=>{var master=await db.Set<AssessmentMaster>().AsNoTracking().SingleAsync();return Results.Ok(new{master.Version,master.Configured});});
 g.MapPut("/master",async(MasterInput input,DocflowDb db)=>{
 var r=input.Rules;var topicIds=await db.Set<MemoTopic>().Select(t=>t.Id).ToListAsync();if(r==null||r.Memo==null||r.Memo.Count!=topicIds.Count||r.Memo.Select(x=>x.TopicId).Distinct().Count()!=topicIds.Count||r.Memo.Any(x=>!topicIds.Contains(x.TopicId)||x.Positive<0||x.Positive>100||x.Negative<0||x.Negative>100)||r.LeaveDaysPerPoint<=0||r.LateMinutesPerPoint<=0||new[]{r.LeavePoints,r.LatePoints,r.AbsencePoints,r.VerbalPoints,r.WrittenPoints}.Any(x=>x<0||x>100)||r.MaximumScore is <1 or >1000)return Results.BadRequest(new{message="ตรวจคะแนนและจำนวนหน่วยใน Master ให้ถูกต้อง"});
 await using var tx=await db.Database.BeginTransactionAsync();await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(934017)");var m=await db.Set<AssessmentMaster>().SingleAsync();if(m.Version!=input.Version)return Results.Conflict(new{message="Master ถูกแก้ไขแล้ว กรุณาโหลดใหม่"});m.RulesJson=Serialize(r);m.Version++;m.Configured=true;await db.SaveChangesAsync();await tx.CommitAsync();return Results.Ok(new{m.Version});}).RequireAuthorization(p=>p.RequireRole("Admin"));
 g.MapGet("",async(string? employeeId,string? type,DocflowDb db)=>Results.Ok(await (from a in db.Set<EmployeeAssessment>().AsNoTracking() join e in db.Users on a.EmployeeId equals e.Id where (employeeId==null||a.EmployeeId==employeeId)&&a.AssessmentType==(type??"annual") orderby a.CreatedAt descending select new{a.Id,a.AssessmentType,a.EmployeeId,employeeCode=e.EmployeeCode,employeeName=e.FullName,department=e.Department,a.StartDate,a.EndDate,a.Version,a.RuleVersion,a.RecordedByName,a.CreatedAt,a.UpdatedAt,a.SnapshotJson}).ToListAsync()));
 g.MapGet("/{id:guid}",async(Guid id,DocflowDb db)=>{var row=await db.Set<EmployeeAssessment>().AsNoTracking().FirstOrDefaultAsync(x=>x.Id==id);return row==null?Results.NotFound():Results.Ok(new{row.Id,row.AssessmentType,row.Version,row.RuleVersion,input=Parse<EmployeeAssessmentInput>(row.InputJson),snapshot=JsonSerializer.Deserialize<JsonElement>(row.SnapshotJson)});});
 g.MapPost("/calculate",async(EmployeeAssessmentInput input,DocflowDb db)=>{var master=await db.Set<AssessmentMaster>().AsNoTracking().SingleAsync();if(!master.Configured)return Results.BadRequest(new{message="กรุณาบันทึก Master คะแนนประเมินก่อน"});if(master.Version!=input.RuleVersion)return Results.Conflict(new{message="Master เปลี่ยนแล้ว กรุณาโหลดหน้าใหม่"});try{return Results.Ok(await Calculate(input,Parse<AssessmentRules>(master.RulesJson),master.Version,db));}catch(ArgumentException e){return Results.BadRequest(new{message=e.Message});}});
 g.MapPut("/{id:guid}",async(Guid id,EmployeeAssessmentInput input,DocflowDb db,ClaimsPrincipal actor)=>{
 if(id==Guid.Empty)return Results.BadRequest();await using var tx=await db.Database.BeginTransactionAsync();await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(934017)");var existing=await db.Set<EmployeeAssessment>().FindAsync(id);
 if(existing!=null)return Results.Conflict(new{message="รอบนี้บันทึกแล้ว กรุณาเปิดผลประเมินจากหน้ารายการ"});if(input.Version!=0)return Results.Conflict(new{message="ข้อมูลรุ่นไม่ถูกต้อง"});
 var master=await db.Set<AssessmentMaster>().SingleAsync();if(!master.Configured||master.Version!=input.RuleVersion)return Results.Conflict(new{message="Master เปลี่ยนแล้ว กรุณาโหลดหน้าใหม่"});
 await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtext({input.EmployeeId}))");
 object snapshot;try{snapshot=await Calculate(input,Parse<AssessmentRules>(master.RulesJson),master.Version,db);}catch(ArgumentException e){return Results.BadRequest(new{message=e.Message});}
 DateRange(input,out var start,out var end);if(await db.Set<EmployeeAssessment>().AnyAsync(a=>a.EmployeeId==input.EmployeeId&&a.AssessmentType==input.AssessmentType&&a.StartDate==start&&a.EndDate==end))return Results.Conflict(new{message="พนักงานนี้มีผลประเมินช่วงวันที่นี้แล้ว"});
 var user=await db.Users.FindAsync(actor.FindFirstValue(ClaimTypes.NameIdentifier));var row=new EmployeeAssessment{Id=id,AssessmentType=input.AssessmentType,EmployeeId=input.EmployeeId,StartDate=start,EndDate=end,Version=1,RuleVersion=master.Version,RulesJson=master.RulesJson,InputJson=Serialize(input),SnapshotJson=Serialize(snapshot),RecordedBy=user!.Id,RecordedByName=user.FullName};db.Add(row);await db.SaveChangesAsync();await tx.CommitAsync();return Results.Ok(new{row.Id});
 });}
 static async Task<object> Calculate(EmployeeAssessmentInput input,AssessmentRules rules,int ruleVersion,DocflowDb db){
 if(!new[]{"annual","probation"}.Contains(input.AssessmentType))throw new ArgumentException("ประเภทประเมินไม่ถูกต้อง");
 if(!DateRange(input,out var start,out var end)||input.ReviewerIds==null||input.ReviewerIds.Count<1||input.ReviewerIds.Count>3||input.ReviewerIds.Any(string.IsNullOrWhiteSpace)||input.ReviewerIds.Distinct().Count()!=input.ReviewerIds.Count||(input.Details?.Length??0)>4000)throw new ArgumentException("กรุณาเลือกพนักงาน ช่วงวันที่ และผู้ประเมิน 1–3 คนให้ถูกต้อง");
 if(await db.Set<ForeignWorkerProfile>().AnyAsync(p=>p.EmployeeId==input.EmployeeId&&p.WorkerType!="thai"))throw new ArgumentException("ประเมินประจำปีและผ่านโปรได้เฉพาะพนักงานไทย");
 var employee=await db.Users.AsNoTracking().FirstOrDefaultAsync(e=>e.Id==input.EmployeeId);if(employee==null)throw new ArgumentException("ไม่พบพนักงาน");var reviewers=await db.Users.AsNoTracking().Where(e=>input.ReviewerIds.Contains(e.Id)).ToListAsync();if(reviewers.Count!=input.ReviewerIds.Count)throw new ArgumentException("ไม่พบผู้ประเมิน");
 if(input.AssessmentType=="probation"&&employee.ProbationStatusId!=ProbationStatusEndpoints.Pending)throw new ArgumentException("ประเมินผ่านโปรได้เฉพาะพนักงานสถานะยังไม่ผ่านโปร");
 var criteria=await db.Set<AssessmentCriterion>().AsNoTracking().Where(c=>c.AssessmentType==input.AssessmentType).OrderBy(c=>c.Id).ToListAsync();if(criteria.Count==0||input.Items==null||input.Items.Count!=criteria.Count||input.Items.Select(x=>x.CriterionId).Distinct().Count()!=criteria.Count)throw new ArgumentException("กรุณาให้คะแนนทุกหัวข้อ");
 foreach(var item in input.Items){var c=criteria.Find(c=>c.Id==item.CriterionId);if(c==null||item.Scores==null||item.Scores.Count!=reviewers.Count||item.Scores.Any(x=>x==null||x<0||x>c.MaxScore)||(item.Details?.Length??0)>2000)throw new ArgumentException("คะแนนแต่ละหัวข้อต้องครบและไม่เกินคะแนนเต็ม");}
 var totals=Enumerable.Range(0,reviewers.Count).Select(i=>input.Items.Sum(x=>x.Scores[i]!.Value)).ToArray();var baseScore=Math.Round(totals.Average(),2);
 var adjustment=await AssessmentScoreCalculation.Calculate(input.EmployeeId,start,end,baseScore,rules,db);
 var memoItems=adjustment.memoItems;
 var bonus=adjustment.bonus;
 var penalty=adjustment.penalty;
 var attendance=adjustment.attendance;
 var leaveDays=adjustment.leaveDays;
 var leaveDeduction=adjustment.leaveDeduction;
 var verbal=adjustment.verbal;
 var written=adjustment.written;
 var verbalDeduction=adjustment.verbalDeduction;
 var writtenDeduction=adjustment.writtenDeduction;
 var lateMinutes=adjustment.lateMinutes;
 var lateDeduction=adjustment.lateDeduction;
 var deductions=adjustment.deductions;
 var pending=adjustment.pending;
 var raw=adjustment.raw;
 var total=adjustment.total;

 return new{input.AssessmentType,employee=new{employee.Id,employee.EmployeeCode,employee.FullName,employee.Department,employee.Position,employee.ProbationStatusId},input.StartDate,input.EndDate,ruleVersion,rules,reviewers=input.ReviewerIds.Select(id=>new{id,name=reviewers.Single(r=>r.Id==id).FullName}).ToList(),items=criteria.Select(c=>new{c.Id,c.Name,c.Description,c.MaxScore,scores=input.Items.Single(x=>x.CriterionId==c.Id).Scores,details=input.Items.Single(x=>x.CriterionId==c.Id).Details}),totals,baseScore,memoItems,memoBonus=bonus,memoPenalty=penalty,leaveDays,leaveDeduction,verbalCount=verbal,writtenCount=written,verbalDeduction,writtenDeduction,lateMinutes,lateDeduction,attendance,absenceDays=attendance.AbsenceDays,absenceDeduction=attendance.AbsenceDeduction,deductionTotal=deductions,pending,rawScore=raw,totalScore=total,input.Details};
 }
}

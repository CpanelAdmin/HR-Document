using System.Text.Json;
using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
public class TrainingAssessment {
 [Key] public Guid Id {get;set;}
 public Guid? AssignmentId {get;set;} public string EmployeeId {get;set;}=""; public string Period {get;set;}="";
 public string CriteriaJson {get;set;}="[]";public string TopicScoresJson {get;set;}="[]";
 public int[] Scores {get;set;}=[]; public decimal? ExamPercent {get;set;}
 public string ScoreSnapshotJson {get;set;}="{}";
 public string GradeSummaryJson {get;set;}="{}";
 public string GradeItemsJson {get;set;}="[]";public string GradeCriteriaJson {get;set;}="[]";
 public string Grade {get;set;}="";public string GradeEmployeeId {get;set;}="";public string GradeEmployeeName {get;set;}="";public string GradeDate {get;set;}="";public string GradeNotes {get;set;}="";public string GradeRecordedBy {get;set;}="";public string GradeRecordedByName {get;set;}="";public DateTime? GradeSavedAt {get;set;}public DateTime? TrainerSavedAt {get;set;}
 public string NotesThai {get;set;}="";public string NotesTranslatedSource {get;set;}="";public DateTime? NotesTranslatedAt {get;set;}public string NotesTranslatedBy {get;set;}="";
 public string Notes {get;set;}="";public string RecordedBy {get;set;}="";
 public string RecordedByName {get;set;}="";public int Version {get;set;}
 public DateTime? CreatedAt {get;set;}public DateTime? UpdatedAt {get;set;}
}
public record SupervisorGradeInput(int CriterionId,string? Grade=null,decimal? Score=null);
public record TrainingAssessmentInput(Guid? AssignmentId,string? Period,int[]? Scores,decimal? ExamPercent,string? Notes,int Version,string Section="trainer",string? Grade=null,string? GradeEmployeeId=null,string? GradeDate=null,string? GradeNotes=null,int[]? CriterionIds=null,List<SupervisorGradeInput>? GradeItems=null,int? GradeScaleVersion=null,string? EmployeeId=null);
public static class TrainingAssessmentEndpoints {
 static bool Manager(ClaimsPrincipal u)=>u.IsInRole("Admin")||u.IsInRole("HR")||u.IsInRole("EmployeeManager");
 public static void MapTrainingAssessments(this WebApplication app){
 app.MapTrainerTranslation();
 var group=app.MapGroup("/api/training-assessments").RequireAuthorization();
 group.MapGet("/access",async(DocflowDb db,ClaimsPrincipal actor)=>{var uid=actor.FindFirstValue(ClaimTypes.NameIdentifier);var trainer=await db.Set<ForeignWorkerProfile>().AsNoTracking().AnyAsync(p=>p.EmployeeId==uid&&p.IsTrainer&&p.WorkerType!="thai");return Results.Ok(new{isTrainer=trainer,canAssess=Manager(actor)||trainer});});
 group.MapGet("",async(DocflowDb db,ClaimsPrincipal actor)=>{
 var manager=Manager(actor);var uid=actor.FindFirstValue(ClaimTypes.NameIdentifier);
 var active=await db.Set<ForeignWorkerProfile>().AnyAsync(p=>p.EmployeeId==uid&&p.IsTrainer&&p.WorkerType!="thai");
 if(!manager&&!active)return Results.Forbid();
 var assignments=await (from a in db.Set<TrainerAssignment>().AsNoTracking() join trainer in db.Users on a.TrainerId equals trainer.Id join trainee in db.Users on a.TraineeId equals trainee.Id where (manager||(active&&a.TrainerId==uid))&&db.Set<ForeignWorkerProfile>().Any(p=>p.EmployeeId==trainee.Id&&p.WorkerType=="myanmar") select new {a.Id,a.TrainerId,a.TraineeId,a.StartDate,a.EndDate,trainerName=trainer.FullName,trainerNameMy=trainer.FullNameMy,trainerCode=trainer.EmployeeCode,traineeName=trainee.FullName,traineeNameMy=trainee.FullNameMy,traineeCode=trainee.EmployeeCode,department=trainee.Department,workerType=db.Set<ForeignWorkerProfile>().Where(p=>p.EmployeeId==trainee.Id).Select(p=>p.WorkerType).FirstOrDefault()??"thai"}).ToListAsync();
 var ids=assignments.Select(a=>a.Id).ToArray();
 var assessments=await db.Set<TrainingAssessment>().AsNoTracking().Where(r=>manager?db.Set<ForeignWorkerProfile>().Any(p=>p.EmployeeId==r.EmployeeId&&p.WorkerType=="myanmar"):(r.AssignmentId!=null&&ids.Contains(r.AssignmentId.Value))).OrderByDescending(r=>r.Period).ToListAsync();
 var gradeEmployees=await db.Users.AsNoTracking().Where(u=>manager&&!db.Set<ForeignWorkerProfile>().Any(p=>p.EmployeeId==u.Id&&p.WorkerType!="thai")).OrderBy(u=>u.EmployeeCode).Select(u=>new{u.Id,u.EmployeeCode,u.FullName}).ToListAsync();
 var gradingEmployees=await db.Users.AsNoTracking().Where(u=>manager&&db.Set<ForeignWorkerProfile>().Any(p=>p.EmployeeId==u.Id&&p.WorkerType=="myanmar")).OrderBy(u=>u.EmployeeCode).Select(u=>new{u.Id,u.EmployeeCode,u.FullName,u.FullNameMy,u.Department}).ToListAsync();
 return Results.Ok(new{assignments,assessments,gradeEmployees,gradingEmployees});
 });
 group.MapGet("/score-preview",async(Guid assignmentId,string period,decimal baseScore,DocflowDb db,ClaimsPrincipal actor)=>{
 if(baseScore<0||baseScore>100||!DateOnly.TryParseExact(period+"-01","yyyy-MM-dd",out var month))return Results.BadRequest();
 var a=await db.Set<TrainerAssignment>().AsNoTracking().FirstOrDefaultAsync(x=>x.Id==assignmentId);if(a==null)return Results.NotFound();
 var uid=actor.FindFirstValue(ClaimTypes.NameIdentifier);
 if(!Manager(actor)&&(a.TrainerId!=uid||!await db.Set<ForeignWorkerProfile>().AnyAsync(p=>p.EmployeeId==uid&&p.IsTrainer&&p.WorkerType!="thai")))return Results.Forbid();
 if(!await db.Set<ForeignWorkerProfile>().AnyAsync(p=>p.EmployeeId==a.TraineeId&&p.WorkerType=="myanmar"))return Results.BadRequest();
 if(DateOnly.Parse(a.StartDate)>month.AddMonths(1).AddDays(-1)||(a.EndDate!=""&&DateOnly.Parse(a.EndDate)<month))return Results.BadRequest(new{message="รอบประเมินต้องอยู่ในช่วงที่รับผิดชอบสอน"});
 try{return Results.Ok(await TrainingScoreCalculation.Calculate(a.TraineeId,month,month.AddMonths(1).AddDays(-1),baseScore,db));}catch(ArgumentException e){return Results.BadRequest(new{message=e.Message});}
 });
 group.MapPut("/{id:guid}",async(Guid id,TrainingAssessmentInput input,DocflowDb db,ClaimsPrincipal actor)=>{
 if(input.Section=="grade"&&!Manager(actor))return Results.Forbid();
 if(id==Guid.Empty||!DateOnly.TryParseExact(input.Period+"-01","yyyy-MM-dd",out var month)||input.Version<0||!new[]{"trainer","grade"}.Contains(input.Section))return Results.BadRequest(new{message="กรุณาเลือกพนักงานและรอบเดือนให้ถูกต้อง"});
 if(input.Section=="trainer"&&(input.Scores==null||input.Scores.Length==0||input.Scores.Any(s=>s<1||s>100)||(input.Notes?.Length??0)>2000))return Results.BadRequest(new{message="ผล Trainer: กรุณากรอกคะแนน 1–5 ให้ครบ"});
 AppUser? grader=null;
 if(input.Section=="grade"){
 if(!DateOnly.TryParseExact(input.GradeDate,"yyyy-MM-dd",out _)||(input.GradeNotes?.Length??0)>2000)return Results.BadRequest(new{message="กรุณาระบุหัวหน้างานผู้ให้เกรด และวันที่ให้ครบ"});
 grader=await db.Users.FirstOrDefaultAsync(u=>u.Id==input.GradeEmployeeId);
 if(grader==null||await db.Set<ForeignWorkerProfile>().AnyAsync(p=>p.EmployeeId==grader.Id&&p.WorkerType!="thai"))return Results.BadRequest(new{message="กรุณาเลือกหัวหน้างานผู้ให้เกรดจากรายชื่อพนักงานไทย"});
 }
 await using var tx=await db.Database.BeginTransactionAsync();
 await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(934017)");
 await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtext({input.AssignmentId.ToString()}))");
 var a=input.AssignmentId==null?null:await db.Set<TrainerAssignment>().FirstOrDefaultAsync(r=>r.Id==input.AssignmentId);
 if(input.AssignmentId!=null&&a==null)return Results.NotFound();
 var employeeId=a?.TraineeId??input.EmployeeId;
 if(string.IsNullOrWhiteSpace(employeeId)||!await db.Set<ForeignWorkerProfile>().AnyAsync(p=>p.EmployeeId==employeeId&&p.WorkerType=="myanmar"))return Results.BadRequest(new{message="ประเมินและให้เกรดได้เฉพาะพนักงานพม่า"});
 if(input.EmployeeId!=null&&input.EmployeeId!=employeeId)return Results.BadRequest(new{message="พนักงานไม่ตรงกับรายการสอน"});
 await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtext({employeeId}))");
 var uid=actor.FindFirstValue(ClaimTypes.NameIdentifier);
 if(input.Section=="trainer"){
  if(a==null)return Results.BadRequest(new{message="กรุณาเลือกรายการสอน"});
  if(!Manager(actor)&&(a.TrainerId!=uid||!await db.Set<ForeignWorkerProfile>().AnyAsync(p=>p.EmployeeId==uid&&p.IsTrainer&&p.WorkerType!="thai")))return Results.Forbid();
  var last=month.AddMonths(1).AddDays(-1);
  if(DateOnly.Parse(a.StartDate)>last||(a.EndDate!=""&&DateOnly.Parse(a.EndDate)<month))return Results.BadRequest(new{message="รอบประเมินต้องอยู่ในช่วงที่รับผิดชอบสอนพนักงานคนนี้"});
 }
 var row=await db.Set<TrainingAssessment>().FindAsync(id);
 if(row!=null&&(row.EmployeeId!=employeeId||row.AssignmentId!=input.AssignmentId||row.Period!=input.Period))return Results.Conflict(new{message="ไม่สามารถเปลี่ยนพนักงานหรือรอบของผลประเมินเดิม"});
 if(input.Section=="trainer"&&row?.TrainerSavedAt!=null)return Results.Conflict(new{message="ผลประเมินนี้บันทึกแล้ว ไม่สามารถแก้ไขได้"});
 if((row?.Version??0)!=input.Version)return Results.Conflict(new{message="ข้อมูลถูกแก้ไขแล้ว กรุณาโหลดใหม่"});
 if(await db.Set<TrainingAssessment>().AnyAsync(r=>r.Id!=id&&r.Period==input.Period&&((input.AssignmentId!=null&&r.AssignmentId==input.AssignmentId)||(input.Section=="grade"&&r.EmployeeId==employeeId&&(r.GradeSavedAt!=null||r.AssignmentId==null)))))return Results.Conflict(new{message="มีผลประเมินรอบเดือนนี้แล้ว กรุณาเปิดรายการเดิม"});
 if(row==null){row=new(){Id=id,AssignmentId=input.AssignmentId,EmployeeId=employeeId};db.Add(row);}

 var jsonOptions=new JsonSerializerOptions(JsonSerializerDefaults.Web);
 var criteria=row.CriteriaJson!="[]"?JsonSerializer.Deserialize<List<AssessmentCriterion>>(row.CriteriaJson,jsonOptions)!:await db.Set<AssessmentCriterion>().AsNoTracking().Where(c=>c.AssessmentType=="training").OrderBy(c=>c.Id).ToListAsync();
 if(input.Section=="trainer"&&(criteria.Count==0||input.Scores!.Length!=criteria.Count||input.CriterionIds==null||!input.CriterionIds.SequenceEqual(criteria.Select(c=>c.Id))||input.Scores.Where((score,i)=>score>criteria[i].MaxScore).Any()))return Results.BadRequest(new{message="หัวข้อประเมินเปลี่ยนแล้ว หรือคะแนนไม่ถูกต้อง กรุณาโหลดใหม่"});
 var gradeCriteria=row.GradeSummaryJson!="{}"&&row.GradeCriteriaJson!="[]"?JsonSerializer.Deserialize<List<AssessmentCriterion>>(row.GradeCriteriaJson,jsonOptions)!:await db.Set<AssessmentCriterion>().AsNoTracking().Where(c=>c.AssessmentType=="supervisor-grade").OrderBy(c=>c.Id).ToListAsync();
 if(input.Section=="grade"){
 if(gradeCriteria.Count==0)return Results.BadRequest(new{message="กรุณาให้ Admin เพิ่มหัวข้อให้เกรดของหัวหน้างานก่อน"});
 if(input.GradeItems==null||input.GradeItems.Count!=gradeCriteria.Count||input.GradeItems.Select(x=>x.CriterionId).Distinct().Count()!=gradeCriteria.Count||input.GradeItems.Any(x=>!gradeCriteria.Any(c=>c.Id==x.CriterionId)||x.Score==null||x.Score<0||x.Score>gradeCriteria.SingleOrDefault(c=>c.Id==x.CriterionId)?.MaxScore))return Results.BadRequest(new{message="กรุณากรอกเกรดทุกหัวข้อให้ครบ หรือโหลดใหม่หากหัวข้อเปลี่ยน"});
 }
 var scale=await db.Set<SupervisorGradeScale>().AsNoTracking().SingleAsync();
 if(input.Section=="grade"&&row.GradeSummaryJson=="{}"&&input.GradeScaleVersion!=scale.Version)return Results.Conflict(new{message="เกณฑ์เกรดเปลี่ยนแล้ว กรุณาโหลดหน้าใหม่"});
 if(row.GradeSummaryJson!="{}") {using var saved=JsonDocument.Parse(row.GradeSummaryJson);scale=JsonSerializer.Deserialize<SupervisorGradeScale>(saved.RootElement.GetProperty("scale").GetRawText(),jsonOptions)!;}
 var user=await db.Users.FindAsync(uid);
 if(input.Section=="trainer"){
 try{var baseScore=Math.Round(input.Scores!.Sum()*100m/criteria.Sum(c=>c.MaxScore),2);row.ScoreSnapshotJson=JsonSerializer.Serialize(await TrainingScoreCalculation.Calculate(employeeId,month,month.AddMonths(1).AddDays(-1),baseScore,db),jsonOptions);}
 catch(ArgumentException e){return Results.BadRequest(new{message=e.Message});}
 }
 row.Period=input.Period!;
 if(input.Section=="trainer"){row.TopicScoresJson=JsonSerializer.Serialize(input.Scores);row.CriteriaJson=JsonSerializer.Serialize(criteria,jsonOptions);row.Notes=input.Notes?.Trim()??"";row.RecordedBy=uid!;row.RecordedByName=user!.FullName+" · "+user.EmployeeCode;row.TrainerSavedAt=DateTime.UtcNow;}
 else{row.GradeCriteriaJson=JsonSerializer.Serialize(gradeCriteria,jsonOptions);row.GradeItemsJson=JsonSerializer.Serialize(gradeCriteria.Select(c=>new SupervisorGradeInput(c.Id,null,input.GradeItems!.Single(x=>x.CriterionId==c.Id).Score)),jsonOptions);var total=input.GradeItems!.Sum(x=>x.Score!.Value);var maximum=gradeCriteria.Sum(c=>c.MaxScore);var percent=total/maximum*100;row.GradeSummaryJson=JsonSerializer.Serialize(new{total,maximum,percent=Math.Round(percent,2),letter=scale.Letter(percent),scale},jsonOptions);row.GradeEmployeeId=grader!.Id;row.GradeEmployeeName=grader.FullName+" · "+grader.EmployeeCode;row.GradeDate=input.GradeDate!;row.GradeNotes=input.GradeNotes?.Trim()??"";row.GradeRecordedBy=uid!;row.GradeRecordedByName=user!.FullName+" · "+user.EmployeeCode;row.GradeSavedAt=DateTime.UtcNow;}
 row.Version++;
 await db.SaveChangesAsync();await tx.CommitAsync();return Results.Ok(row);
 });
 }
}

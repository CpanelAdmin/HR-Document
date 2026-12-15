using System.Security.Claims;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
public static class PersonalHistoryEndpoints {
 public static void MapPersonalHistory(this WebApplication app){app.MapGet("/api/personal-history",async(ClaimsPrincipal user,DocflowDb db,int? year,string? employeeId)=>{
 var currentId=user.FindFirstValue(ClaimTypes.NameIdentifier)!;
 var id=string.IsNullOrWhiteSpace(employeeId)?currentId:employeeId;
 if(id!=currentId&&!user.IsInRole("Admin")&&!user.IsInRole("HR")&&!user.IsInRole("CEO")){
 var access=await db.Set<UserScreenAccess>().AsNoTracking().FirstOrDefaultAsync(x=>x.Id==currentId);
 var grants=access==null?null:JsonSerializer.Deserialize<Dictionary<string,string>>(access.GrantsJson);
 if(grants==null||!grants.TryGetValue("employees",out var mode)||(mode!="read"&&mode!="write"))return Results.Forbid();
 }
 if(!await db.Users.AnyAsync(x=>x.Id==id))return Results.NotFound();
 var today=DateOnly.FromDateTime(DateTime.UtcNow.AddHours(7));var selectedYear=year??today.Year;
 if(selectedYear<2000||selectedYear>today.Year)return Results.BadRequest(new{message="ปีที่เลือกไม่ถูกต้อง"});
 var start=new DateOnly(selectedYear,1,1);var end=selectedYear==today.Year?today:new DateOnly(selectedYear,12,31);
 object? score=null;string? scoreMessage=null;
 var master=await db.Set<AssessmentMaster>().AsNoTracking().SingleOrDefaultAsync();
 if(master?.Configured==true)score=await TrainingScoreCalculation.Calculate(id,start,end,0,db);
 else scoreMessage="รอ Admin ตั้งค่า Master คะแนนประเมิน";
 var memos=await (from m in db.Set<MemoRecord>().AsNoTracking() join t in db.Set<MemoTopic>() on m.TopicId equals t.Id where m.EmployeeId==id orderby m.Date descending select new{m.Id,m.Date,m.Kind,topic=t.Name,m.Details,m.RecordedByName}).ToListAsync();
 var warnings=await db.Set<IssuedDocument>().AsNoTracking().Where(x=>x.EmployeeKey==id&&x.WarningJson!="").Select(x=>new{x.Id,x.Number,x.WarningJson,x.ReceiptStatus}).ToListAsync();
 var leaves=await db.Set<LeaveRecord>().AsNoTracking().Where(x=>x.EmployeeId==id).OrderByDescending(x=>x.StartDate).Select(x=>new{x.Id,x.LeaveType,x.StartDate,x.EndDate,x.TotalDays,x.Note}).ToListAsync();
 var attendance=await db.Set<MonthlyLateness>().AsNoTracking().Where(x=>x.EmployeeId==id).OrderByDescending(x=>x.Month).Select(x=>new{x.Month,x.LateCount,x.LateMinutes,x.AbsentDays,x.SickDays,x.PersonalDays,x.VacationDays,x.UnpaidDays,x.OrdinationDays}).ToListAsync();
 var assessments=await db.Set<EmployeeAssessment>().AsNoTracking().Where(x=>x.EmployeeId==id).OrderByDescending(x=>x.EndDate).Select(x=>new{x.Id,x.AssessmentType,x.StartDate,x.EndDate,x.SnapshotJson,x.RecordedByName}).ToListAsync();
 var training=await db.Set<TrainingAssessment>().AsNoTracking().Where(x=>x.EmployeeId==id).OrderByDescending(x=>x.Period).Select(x=>new{x.Id,x.Period,x.Notes,x.NotesThai,x.ScoreSnapshotJson,x.GradeSummaryJson,x.Grade,x.GradeNotes,x.TrainerSavedAt,x.GradeSavedAt,x.CriteriaJson,x.TopicScoresJson,x.Scores,x.GradeCriteriaJson,x.GradeItemsJson,x.GradeEmployeeName,x.RecordedByName}).ToListAsync();
 return Results.Ok(new{memos,warnings,leaves,attendance,assessments,training,score,scoreMessage,year=selectedYear,asOf=today});
 }).RequireAuthorization();}
}

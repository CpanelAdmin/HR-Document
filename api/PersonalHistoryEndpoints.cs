using System.Security.Claims;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
public static class PersonalHistoryEndpoints {
 public static void MapPersonalHistory(this WebApplication app){app.MapGet("/api/personal-history",async(ClaimsPrincipal user,DocflowDb db)=>{
 var id=user.FindFirstValue(ClaimTypes.NameIdentifier)!;
 var memos=await (from m in db.Set<MemoRecord>().AsNoTracking() join t in db.Set<MemoTopic>() on m.TopicId equals t.Id where m.EmployeeId==id orderby m.Date descending select new{m.Id,m.Date,m.Kind,topic=t.Name,m.Details}).ToListAsync();
 var warnings=await db.Set<IssuedDocument>().AsNoTracking().Where(x=>x.EmployeeKey==id&&x.WarningJson!="").Select(x=>new{x.Id,x.Number,x.WarningJson,x.ReceiptStatus}).ToListAsync();
 var leaves=await db.Set<LeaveRecord>().AsNoTracking().Where(x=>x.EmployeeId==id).OrderByDescending(x=>x.StartDate).Select(x=>new{x.Id,x.LeaveType,x.StartDate,x.EndDate,x.TotalDays,x.Note}).ToListAsync();
 var attendance=await db.Set<MonthlyLateness>().AsNoTracking().Where(x=>x.EmployeeId==id).OrderByDescending(x=>x.Month).Select(x=>new{x.Month,x.LateCount,x.LateMinutes,x.AbsentDays,x.SickDays,x.PersonalDays,x.VacationDays,x.UnpaidDays,x.OrdinationDays}).ToListAsync();
 var assessments=await db.Set<EmployeeAssessment>().AsNoTracking().Where(x=>x.EmployeeId==id).OrderByDescending(x=>x.EndDate).Select(x=>new{x.Id,x.AssessmentType,x.StartDate,x.EndDate,x.SnapshotJson}).ToListAsync();
 var training=await db.Set<TrainingAssessment>().AsNoTracking().Where(x=>x.EmployeeId==id).OrderByDescending(x=>x.Period).Select(x=>new{x.Id,x.Period,x.Notes,x.NotesThai,x.ScoreSnapshotJson,x.GradeSummaryJson,x.Grade,x.GradeNotes,x.TrainerSavedAt,x.GradeSavedAt}).ToListAsync();
 return Results.Ok(new{memos,warnings,leaves,attendance,assessments,training});
 }).RequireAuthorization();}
}

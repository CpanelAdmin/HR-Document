using System.Text.Json;
using Microsoft.EntityFrameworkCore;

// Shared adjustments and final-score rules for annual, probation, training and dashboard previews.
public static class AssessmentScoreCalculation {
 public static async Task<AssessmentScoreResult> Calculate(string employeeId,DateOnly start,DateOnly end,decimal baseScore,AssessmentRules rules,DocflowDb db) {
 var memos=await db.Set<MemoRecord>().AsNoTracking().Where(m=>m.EmployeeId==employeeId&&string.Compare(m.Date,start.ToString("yyyy-MM-dd"))>=0&&string.Compare(m.Date,end.ToString("yyyy-MM-dd"))<=0).OrderBy(m=>m.Date).ToListAsync();var topics=await db.Set<MemoTopic>().AsNoTracking().ToListAsync();
 var memoItems=memos.Select(m=>{var weight=rules.Memo.Single(x=>x.TopicId==m.TopicId);return new MemoScoreItem(m.Id,m.Date,m.Kind,topics.Single(t=>t.Id==m.TopicId).Name,m.Details,m.Kind=="positive"?weight.Positive:-weight.Negative);}).ToList();var bonus=memoItems.Where(x=>x.Kind=="positive").Sum(x=>x.points);var penalty=-memoItems.Where(x=>x.Kind=="negative").Sum(x=>x.points);
 var attendance=await AssessmentAttendance.Calculate(employeeId,start,end,rules,db);var leaveDays=attendance.LeaveDays;var leaveDeduction=attendance.LeaveDeduction;
 var warnings=await db.Set<IssuedDocument>().AsNoTracking().Where(d=>d.EmployeeKey==employeeId&&d.ReceiptStatus!="cancelled"&&d.WarningJson!="").Select(d=>d.WarningJson).ToListAsync();int verbal=0,written=0;foreach(var json in warnings){try{using var doc=JsonDocument.Parse(json);var root=doc.RootElement;var day=DateOnly.Parse(root.GetProperty("date").GetString()!);if(day<start||day>end)continue;var kind=root.TryGetProperty("warningKind",out var warningKind)?warningKind.GetString():root.GetProperty("documentType").GetString();if((kind=="verbal"||kind=="บันทึกการตักเตือนเป็นวาจา"))verbal++;if((kind=="written"||kind=="บันทึกการตักเตือนเป็นหนังสือ"))written++;}catch{}}
 var pending=attendance.Pending;var lateMinutes=attendance.LateMinutes;var lateDeduction=attendance.LateDeduction;
 var verbalDeduction=verbal*rules.VerbalPoints;var writtenDeduction=written*rules.WrittenPoints;var deductions=(attendance.AbsenceDeduction??0)+leaveDeduction+verbalDeduction+writtenDeduction+(lateDeduction??0);var raw=baseScore+bonus-penalty-deductions;var total=rules.FloorAtZero?Math.Max(0,raw):raw;if(rules.MaximumScore!=null)total=Math.Min(total,rules.MaximumScore.Value);
 return new(memoItems,bonus,penalty,attendance,leaveDays,leaveDeduction,verbal,written,verbalDeduction,writtenDeduction,lateMinutes,lateDeduction,deductions,pending,raw,total);
 }
}
public record MemoScoreItem(Guid Id,string Date,string Kind,string topic,string Details,decimal points);
public record AssessmentScoreResult(List<MemoScoreItem> memoItems,decimal bonus,decimal penalty,AttendanceSnapshot attendance,decimal leaveDays,decimal leaveDeduction,int verbal,int written,decimal verbalDeduction,decimal writtenDeduction,decimal? lateMinutes,decimal? lateDeduction,decimal deductions,List<string> pending,decimal raw,decimal total);

using Microsoft.EntityFrameworkCore;

// Shared attendance input for assessments. Unknown data must never become a confirmed zero.
public static class AssessmentAttendance {
 public static async Task<AttendanceSnapshot> Calculate(string employeeId, DateOnly start, DateOnly end, AssessmentRules rules, DocflowDb db) {
  var days=await (from d in db.Set<LeaveDay>().AsNoTracking()
   join l in db.Set<LeaveRecord>().AsNoTracking() on d.LeaveRecordId equals l.Id
   where l.EmployeeId==employeeId && (l.LeaveType=="ลากิจ" || l.LeaveType=="ลาป่วย" || l.LeaveType=="ขาดงาน") && d.Date>=start && d.Date<=end
   orderby d.Date select new AttendanceLeaveDay(l.Id,d.Date,l.LeaveType,d.Kind,d.Kind=="holiday"?0:d.Units)).ToListAsync();
  var absenceItems=days.Where(d=>d.LeaveType=="ขาดงาน").ToList();
  var absenceDays=absenceItems.Sum(d=>d.Units);
  days=days.Where(d=>d.LeaveType!="ขาดงาน").ToList();
  var units=days.Sum(d=>d.Units);
  var months=new List<string>();
  for(var day=new DateOnly(start.Year,start.Month,1);day<=end;day=day.AddMonths(1))months.Add(day.ToString("yyyy-MM"));
  var rows=await (from r in db.Set<MonthlyLateness>().AsNoTracking()
   join i in db.Set<MonthlyLatenessImport>().AsNoTracking() on r.Month equals i.Month
   where r.EmployeeId==employeeId && months.Contains(r.Month)
   select new AttendanceMonth(r.Month,r.LateCount,r.LateMinutes,i.Version,i.FileName)).ToListAsync();
  var missing=months.Except(rows.Select(r=>r.Month)).ToList();
  var fullMonths=start.Day==1 && end.Day==DateTime.DaysInMonth(end.Year,end.Month);
  var status=!fullMonths?"partial_period":missing.Count>0?"missing_months":"ready";
  decimal? minutes=status=="ready"?rows.Sum(r=>r.Minutes):null;
  decimal? deduction=rules.LatePoints==0?0:minutes.HasValue?Math.Floor(minutes.Value/rules.LateMinutesPerPoint)*rules.LatePoints:null;
  var pending=new List<string>();
  if(rules.LatePoints>0 && !fullMonths)pending.Add("ข้อมูลมาสายเป็นยอดรายเดือน ต้องเลือกช่วงเต็มเดือนจึงคำนวณได้");
  else if(rules.LatePoints>0 && missing.Count>0)pending.Add("รอข้อมูลมาสายจาก HR: "+string.Join(", ",missing));
  return new(days,units,Math.Floor(units/rules.LeaveDaysPerPoint)*rules.LeavePoints,
   status,rows.OrderBy(r=>r.Month).ToList(),missing,minutes,deduction,absenceDays,absenceDays*rules.AbsencePoints,pending,absenceItems);
 }
}
public record AttendanceLeaveDay(Guid RecordId,DateOnly Date,string LeaveType,string Kind,decimal Units);
public record AttendanceMonth(string Month,int Count,int Minutes,int ImportVersion,string FileName);
public record AttendanceSnapshot(List<AttendanceLeaveDay> LeaveItems,decimal LeaveDays,decimal LeaveDeduction,
 string LatenessStatus,List<AttendanceMonth> LatenessMonths,List<string> MissingMonths,decimal? LateMinutes,decimal? LateDeduction,
 decimal? AbsenceDays,decimal? AbsenceDeduction,List<string> Pending,List<AttendanceLeaveDay> AbsenceItems);

using System.Text.Json;
using Microsoft.EntityFrameworkCore;
public static class TrainingScoreCalculation {
 public static async Task<object> Calculate(string employeeId,DateOnly start,DateOnly end,decimal baseScore,DocflowDb db) {
 var master=await db.Set<AssessmentMaster>().AsNoTracking().SingleAsync();
 if(!master.Configured)throw new ArgumentException("กรุณาให้ Admin ตั้งค่า Master คะแนนประเมินก่อน");
 var rules=JsonSerializer.Deserialize<AssessmentRules>(master.RulesJson,new JsonSerializerOptions(JsonSerializerDefaults.Web))!;
 var adjustment=await AssessmentScoreCalculation.Calculate(employeeId,start,end,baseScore,rules,db);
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

 return new{ruleVersion=master.Version,rules,startDate=start,endDate=end,baseScore,memoItems,memoBonus=bonus,memoPenalty=penalty,leaveDays,leaveDeduction,verbalCount=verbal,writtenCount=written,verbalDeduction,writtenDeduction,lateMinutes,lateDeduction,attendance,absenceDays=attendance.AbsenceDays,absenceDeduction=attendance.AbsenceDeduction,deductionTotal=deductions,pending,rawScore=raw,totalScore=total};
 }
}

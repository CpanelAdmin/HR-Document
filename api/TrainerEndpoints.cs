using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;
public class TrainerAssignment {
 [Key] public Guid Id {get;set;}
 public string TrainerId {get;set;}="";
 public string TraineeId {get;set;}="";
 public string StartDate {get;set;}="";
 public string EndDate {get;set;}="";
 public int Version {get;set;}
 public DateTime? CreatedAt {get;set;}
 public DateTime? UpdatedAt {get;set;}
}
public static class TrainerEndpoints {
 public static void MapTrainers(this WebApplication app){
 app.MapGet("/api/employees/{id}/training",async(string id,DocflowDb db)=>Results.Ok(await db.Set<TrainerAssignment>().AsNoTracking().Where(r=>r.TrainerId==id||r.TraineeId==id).OrderByDescending(r=>r.StartDate).ToListAsync())).RequireAuthorization("ManageEmployees");
 app.MapPut("/api/employees/{id}/training/{recordId:guid}",async(string id,Guid recordId,TrainerAssignment input,DocflowDb db)=>{
 if(recordId==Guid.Empty||input.TrainerId!=id||input.TraineeId==id||!DateOnly.TryParseExact(input.StartDate,"yyyy-MM-dd",out var start)||input.EndDate==null||(input.EndDate!=""&&(!DateOnly.TryParseExact(input.EndDate,"yyyy-MM-dd",out var end)||end<start)))return Results.BadRequest(new{message="กรุณาเลือกพนักงานและช่วงวันที่ให้ถูกต้อง"});
 await using var tx=await db.Database.BeginTransactionAsync();await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtext({id}))");
 var trainer=await db.Set<ForeignWorkerProfile>().FirstOrDefaultAsync(p=>p.EmployeeId==id);
 if(trainer==null||!trainer.IsTrainer||trainer.WorkerType=="thai")return Results.BadRequest(new{message="กรุณาบันทึกบทบาท Trainer ก่อนเพิ่มข้อมูลการสอน"});
 if(!await db.Users.AnyAsync(u=>u.Id==input.TraineeId))return Results.BadRequest(new{message="ไม่พบพนักงานที่เลือก"});
 var row=await db.Set<TrainerAssignment>().FirstOrDefaultAsync(r=>r.Id==recordId);
 if(row!=null&&row.TrainerId!=id)return Results.NotFound();
 if(row!=null&&await db.Set<TrainingAssessment>().AnyAsync(r=>r.AssignmentId==row.Id)&&(row.TraineeId!=input.TraineeId||row.StartDate!=input.StartDate||row.EndDate!=input.EndDate))return Results.Conflict(new{message="มีผลประเมินแล้ว กรุณาสร้างช่วงการสอนใหม่เพื่อเก็บประวัติเดิม"});
 if((row?.Version??0)!=input.Version)return Results.Conflict(new{message="ข้อมูลถูกแก้ไขแล้ว กรุณาโหลดใหม่"});
 if(await db.Set<TrainerAssignment>().AnyAsync(r=>r.Id!=recordId&&r.TrainerId==id&&r.TraineeId==input.TraineeId&&r.StartDate==input.StartDate))return Results.Conflict(new{message="มีพนักงานและวันที่เริ่มสอนนี้แล้ว"});
 if(row==null){row=new(){Id=recordId,TrainerId=id};db.Add(row);}
 row.TraineeId=input.TraineeId;row.StartDate=input.StartDate;row.EndDate=input.EndDate;row.Version++;
 await db.SaveChangesAsync();await tx.CommitAsync();return Results.Ok(row);
 }).RequireAuthorization("ManageEmployees");
 }
}

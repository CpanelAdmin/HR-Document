using Microsoft.EntityFrameworkCore;
public static class ReportEndpoints {
 public static void MapReportEndpoints(this WebApplication app){
  app.MapGet("/api/reports/employment",async(DocflowDb db)=>{
   var employees=await db.Users.AsNoTracking().OrderBy(u=>u.FullName).Select(u=>new{u.Id,code=u.EmployeeCode,name=u.FullName,department=u.Department,startDate=u.StartDate,resignationDate=u.ResignationDate,resignationCompliance=u.ResignationCompliance,socialSecurityStatus=u.SocialSecurityStatus}).ToListAsync();
   var changes=await db.EmploymentChanges.AsNoTracking().OrderByDescending(h=>h.EffectiveDate).ThenByDescending(h=>h.RecordedAt).Select(h=>new{h.Id,h.EmployeeId,date=h.EffectiveDate,h.Reason,h.RecordedAt,h.RecordedByName,h.OldDepartment,h.NewDepartment,h.OldPosition,h.NewPosition,h.OldSalary,h.NewSalary}).ToListAsync();
   var rows=changes.Select(h=>new{h.Id,h.EmployeeId,h.date,h.Reason,h.RecordedAt,h.RecordedByName,h.OldDepartment,h.NewDepartment,h.OldPosition,h.NewPosition,h.OldSalary,h.NewSalary,types=new[]{!string.IsNullOrWhiteSpace(h.OldDepartment)&&h.OldDepartment!=h.NewDepartment?"department":null,!string.IsNullOrWhiteSpace(h.OldPosition)&&h.OldPosition!=h.NewPosition?"position":null,h.OldSalary!=null&&h.OldSalary!=h.NewSalary?"salary":null}.Where(t=>t!=null).ToArray()}).Where(h=>h.types.Length>0);
   var memos=await db.Set<MemoRecord>().AsNoTracking().Select(m=>new {m.Id,m.EmployeeId,date=m.Date,reason=m.Details,types=new[]{m.Kind}}).ToListAsync();
   return Results.Ok(new{employees,rows=rows.Cast<object>().Concat(memos.Cast<object>()),availableMetrics=new[]{"positive","negative","department","position","salary"}});
  }).RequireAuthorization("ManageEmployees");
 }
}

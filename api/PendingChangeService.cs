using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;
public record ChangePayload(DraftInput Input,string[] ChangeTypes,string OldDepartment,string OldPosition,decimal? OldSalary);
public static class PendingChangeService {
 public static readonly JsonSerializerOptions Json=new(JsonSerializerDefaults.Web);
 public static void MapPendingChanges(this WebApplication app){
  app.MapGet("/api/document-changes",async(DocflowDb db,ClaimsPrincipal actor)=>{
   var rows=await db.Set<DocumentDraft>().AsNoTracking().Where(d=>d.IsChangeRequest&&d.CreatedBy==actor.FindFirstValue(ClaimTypes.NameIdentifier)).OrderByDescending(d=>d.CreatedAt).ToListAsync();
   var ids=rows.Select(r=>r.Id).ToArray();var docs=await db.Set<IssuedDocument>().Where(d=>d.ChangeRequestId!=null&&ids.Contains(d.ChangeRequestId.Value)).Select(d=>new{d.ChangeRequestId,d.TemplateId,d.StoredAt,d.ReceiptStatus}).ToListAsync();
   return Results.Ok(rows.Select(r=>{var p=JsonSerializer.Deserialize<ChangePayload>(r.Payload,Json)!;return new{r.Id,r.EmployeeId,r.Payload,r.CreatedAt,r.AppliedAt,status=r.ChangeStatus,printed=docs.Count(d=>d.ChangeRequestId==r.Id),attached=docs.Count(d=>d.ChangeRequestId==r.Id&&d.ReceiptStatus=="signed"),total=p.Input.TemplateIds.Length,pendingTemplateIds=p.Input.TemplateIds.Where(t=>!docs.Any(d=>d.ChangeRequestId==r.Id&&d.TemplateId==t&&d.ReceiptStatus=="signed")).ToArray()};}));
  }).RequireAuthorization("ManageEmployees");
 }
 public static async Task Apply(DocflowDb db,Guid id){
  await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtext({id.ToString()}))");
  var r=await db.Set<DocumentDraft>().FindAsync(id);if(r==null||!r.IsChangeRequest||r.AppliedAt!=null)return;
  var p=JsonSerializer.Deserialize<ChangePayload>(r.Payload,Json)!;
  var receipts=await db.Set<IssuedDocument>().Where(d=>d.ChangeRequestId==id).Select(d=>d.ReceiptStatus).ToListAsync();
  foreach(var status in new[]{"cancelled","refused","correction"})if(receipts.Contains(status)){r.ChangeStatus=status;await db.SaveChangesAsync();return;}
  var attached=await db.Set<IssuedDocument>().Where(d=>d.ChangeRequestId==id&&d.ReceiptStatus=="signed").Select(d=>d.TemplateId).ToListAsync();
  if(!p.Input.TemplateIds.All(attached.Contains)){r.ChangeStatus="waiting";await db.SaveChangesAsync();return;}
  var date=DateOnly.ParseExact(p.Input.EffectiveDate,"yyyy-MM-dd");
  if(date>DateOnly.FromDateTime(DateTime.UtcNow.AddHours(7))){r.ChangeStatus="scheduled";await db.SaveChangesAsync();return;}
  var e=await db.Users.FromSqlInterpolated($"SELECT * FROM \"AspNetUsers\" WHERE \"Id\" = {r.EmployeeId} FOR UPDATE").SingleAsync();
  var last=await db.EmploymentChanges.Where(h=>h.EmployeeId==e.Id).MaxAsync(h=>(DateOnly?)h.EffectiveDate);
  if(e.EmploymentVersion!=p.Input.ExpectedVersion||last>date){r.ChangeStatus="conflict";await db.SaveChangesAsync();return;}
  var actor=await db.Users.AsNoTracking().SingleAsync(u=>u.Id==r.CreatedBy);
  var department=p.ChangeTypes.Contains("department")?p.Input.NewDepartment!:e.Department;
  var position=p.ChangeTypes.Contains("position")?p.Input.NewPosition!:e.Position;
  var salary=p.ChangeTypes.Contains("salary")?p.Input.NewSalary:e.Salary;
  db.EmploymentChanges.Add(new(){EmployeeId=e.Id,EmployeeCode=e.EmployeeCode,EmployeeName=e.FullName,OldDepartment=e.Department,NewDepartment=department,OldPosition=e.Position,NewPosition=position,OldSalary=e.Salary,NewSalary=salary,EffectiveDate=date,Reason=p.Input.Reason,RecordedAt=DateTime.UtcNow,RecordedById=actor.Id,RecordedByCode=actor.EmployeeCode,RecordedByName=actor.FullName});
  e.Department=department;e.Position=position;e.Salary=salary;e.EmploymentVersion++;e.ConcurrencyStamp=Guid.NewGuid().ToString();r.AppliedAt=DateTime.UtcNow;r.ChangeStatus="applied";await db.SaveChangesAsync();
 }
}
public class PendingChangeWorker(IServiceScopeFactory scopes,ILogger<PendingChangeWorker> logger):BackgroundService {
 protected override async Task ExecuteAsync(CancellationToken stoppingToken){
  while(!stoppingToken.IsCancellationRequested){
   try{using var scope=scopes.CreateScope();var db=scope.ServiceProvider.GetRequiredService<DocflowDb>();var ids=await db.Set<DocumentDraft>().Where(r=>r.IsChangeRequest&&r.AppliedAt==null&&r.ChangeStatus=="scheduled").Select(r=>r.Id).ToListAsync(stoppingToken);
    foreach(var id in ids){await using var tx=await db.Database.BeginTransactionAsync(stoppingToken);await PendingChangeService.Apply(db,id);await tx.CommitAsync(stoppingToken);db.ChangeTracker.Clear();}
   }catch(Exception ex)when(!stoppingToken.IsCancellationRequested){logger.LogError(ex,"Applying scheduled document changes failed");}
   await Task.Delay(TimeSpan.FromSeconds(60),stoppingToken);
  }
 }
}

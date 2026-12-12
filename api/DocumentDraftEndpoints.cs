using System.Security.Claims;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
public class DocumentDraft {
 public bool IsChangeRequest {get;set;} public DateTime? AppliedAt {get;set;} public string ChangeStatus {get;set;}="waiting";
 public Guid Id {get;set;}=Guid.NewGuid(); public string EmployeeId {get;set;}=""; public string CreatedBy {get;set;}="";
 public string Payload {get;set;}="{}"; public DateTime? CreatedAt {get;set;} public DateTime? UpdatedAt {get;set;}
}
public record DraftInput(string EmployeeId, Guid[] TemplateIds, int ExpectedVersion, string? NewDepartment, string? NewPosition, decimal? NewSalary, string EffectiveDate, string Reason);
public static class DocumentDraftEndpoints {
 public static string? ValidateMappings(string type,string mappings) {
  if(!new[]{"general","department","position","salary"}.Contains(type))return "ประเภทเอกสารไม่ถูกต้อง";
  try { using var doc=JsonDocument.Parse(mappings); if(doc.RootElement.ValueKind!=JsonValueKind.Array)return "การจับคู่ข้อมูลไม่ถูกต้อง";
   foreach(var m in doc.RootElement.EnumerateArray()) {var source=m.GetProperty("source").GetString()??"";
    if(source.StartsWith("custom:")) {
     if(!m.TryGetProperty("custom",out var custom)||custom.ValueKind!=JsonValueKind.Object)return "ไม่พบรายละเอียดช่องข้อมูลกำหนดเอง";
     var label=custom.GetProperty("label").GetString();var kind=custom.GetProperty("kind").GetString();
     if(string.IsNullOrWhiteSpace(label)||label.Length>100||!new[]{"text","textarea","number","date"}.Contains(kind))return "ชื่อหรือชนิดช่องข้อมูลกำหนดเองไม่ถูกต้อง";
     if(!custom.TryGetProperty("required",out var required)||required.ValueKind is not (JsonValueKind.True or JsonValueKind.False))return "การตั้งค่าบังคับกรอกไม่ถูกต้อง";
    }
    if((source is "oldDepartment" or "newDepartment")&&type!="department" || (source is "oldPosition" or "newPosition")&&type!="position" || (source is "oldSalary" or "newSalary")&&type!="salary" || (source is "effectiveDate" or "changeReason")&&type=="general")return "ช่องข้อมูลการเปลี่ยนแปลงไม่ตรงกับประเภทเอกสาร";
   }
  }catch{return "การจับคู่ข้อมูลไม่ถูกต้อง";}return null;
 }
 public record TemplateSettings(string ChangeType,string Mappings);
 public static void MapDocumentDraftEndpoints(this WebApplication app) {
  app.MapPut("/api/templates/{id:guid}/settings",async(Guid id,TemplateSettings input,DocflowDb db)=>{var error=ValidateMappings(input.ChangeType,input.Mappings);if(error!=null)return Results.BadRequest(new{message=error});var template=await db.Templates.FindAsync(id);if(template==null)return Results.NotFound();template.ChangeType=input.ChangeType;template.Mappings=input.Mappings;await db.SaveChangesAsync();return Results.Ok();}).RequireAuthorization(p=>p.RequireRole("Admin"));
  app.MapGet("/api/document-drafts",async(DocflowDb db,ClaimsPrincipal user)=>await db.Set<DocumentDraft>().AsNoTracking().Where(d=>d.CreatedBy==user.FindFirstValue(ClaimTypes.NameIdentifier)).OrderByDescending(d=>d.UpdatedAt).ToListAsync()).RequireAuthorization("ManageEmployees");
  app.MapPut("/api/document-drafts/{id:guid}",async(Guid id,DraftInput input,DocflowDb db,ClaimsPrincipal user)=>{
   await using var tx=await db.Database.BeginTransactionAsync();
   await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtext({id.ToString()}))");
   var actor=user.FindFirstValue(ClaimTypes.NameIdentifier)!;
   var draft=await db.Set<DocumentDraft>().FindAsync(id); if(draft!=null&&draft.CreatedBy!=actor)return Results.Forbid();
   if(draft!=null&&await db.Set<IssuedDocument>().AnyAsync(d=>d.ChangeRequestId==id))return Results.Conflict(new{message="รายการนี้พิมพ์แล้ว กรุณาสร้างรายการใหม่หากต้องการเปลี่ยนข้อมูล"});
   var employee=await db.Users.AsNoTracking().FirstOrDefaultAsync(e=>e.Id==input.EmployeeId);if(employee==null)return Results.NotFound();
   if(employee.EmploymentVersion!=input.ExpectedVersion)return Results.Conflict(new{message="ข้อมูลการทำงานเปลี่ยนแล้ว กรุณาเลือกพนักงานใหม่"});
   if(input.TemplateIds==null||input.TemplateIds.Length==0||input.TemplateIds.Length>100)return Results.BadRequest(new{message="กรุณาเลือกเอกสาร"});
   var ids=input.TemplateIds.Distinct().ToArray();var templates=await db.Templates.Where(t=>ids.Contains(t.Id)&&(user.IsInRole("Admin")||t.AvailableToEmployees)).ToListAsync();
   if(templates.Count!=ids.Length)return Results.BadRequest(new{message="ไม่พบเอกสารหรือไม่มีสิทธิ์ใช้งาน"});
   var types=templates.Select(t=>t.ChangeType).ToHashSet();if(types.All(t=>t=="general"))return Results.BadRequest(new{message="กรุณาเลือกเอกสารการเปลี่ยนแปลง"});
   if(!DateOnly.TryParseExact(input.EffectiveDate,"yyyy-MM-dd",out _)||string.IsNullOrWhiteSpace(input.Reason)||input.Reason.Length>1000)return Results.BadRequest(new{message="กรุณาระบุวันที่มีผลและเหตุผล ไม่เกิน 1000 ตัวอักษร"});
   if(types.Contains("department")&&(string.IsNullOrWhiteSpace(input.NewDepartment)||!await db.Departments.AnyAsync(d=>d.Name==input.NewDepartment)))return Results.BadRequest(new{message="กรุณาเลือกแผนกใหม่"});
   if(types.Contains("position")&&(string.IsNullOrWhiteSpace(input.NewPosition)||input.NewPosition.Length>160))return Results.BadRequest(new{message="กรุณาระบุตำแหน่งใหม่"});
   if(types.Contains("salary")&&(input.NewSalary==null||input.NewSalary<0||input.NewSalary>999999999.99m||decimal.Round(input.NewSalary.Value,2)!=input.NewSalary))return Results.BadRequest(new{message="เงินเดือนใหม่ต้องไม่ติดลบและมีทศนิยมไม่เกิน 2 ตำแหน่ง"});
   if(draft==null){draft=new(){Id=id,EmployeeId=employee.Id,CreatedBy=actor};db.Add(draft);}
   draft.EmployeeId=employee.Id;
   draft.Payload=JsonSerializer.Serialize(new{input,changeTypes=types.ToArray(),oldDepartment=employee.Department,oldPosition=employee.Position,oldSalary=employee.Salary,employeeName=employee.FullName},new JsonSerializerOptions(JsonSerializerDefaults.Web));
   draft.IsChangeRequest=true;draft.ChangeStatus="waiting";await db.SaveChangesAsync();await tx.CommitAsync();return Results.Ok(draft);
  }).RequireAuthorization("ManageEmployees");
 }
}

using System.Security.Claims;
using System.Security.Cryptography;
using Microsoft.EntityFrameworkCore;
public class IssuedDocument {
 public string WarningJson {get;set;}="";
 public string Source {get;set;}="print"; public Guid? CatalogId {get;set;}
 public string ReceiptStatus {get;set;}="waiting"; public string ReceiptReason {get;set;}=""; public DateTime? ReceiptAt {get;set;}
 public Guid? ChangeRequestId {get;set;}
 public Guid Id {get;set;} public string Number {get;set;}="";public string EmployeeKey {get;set;}="";public string EmployeeCode {get;set;}="";public string EmployeeName {get;set;}="";public string Department {get;set;}="";
 public Guid TemplateId {get;set;} public string Title {get;set;}="";public string Category {get;set;}="";public string Kind {get;set;}="";public byte[] OriginalData {get;set;}=[];public string ContentHash {get;set;}="";
 public DateTime PrintedAt {get;set;} public DateTime LastPrintedAt {get;set;} public int PrintCount {get;set;} public string CreatedBy {get;set;}="";public DateTime? StoredAt {get;set;} public DateTime? CreatedAt {get;set;} public DateTime? UpdatedAt {get;set;}
 public List<DocumentReturnFile> Files {get;set;}=[];
}
public class DocumentReturnFile {
 public Guid Id {get;set;} public Guid DocumentId {get;set;} public string Name {get;set;}="";public byte[] Data {get;set;}=[];public string UploadedBy {get;set;}="";public string UploadedByName {get;set;}="";public DateTime AddedAt {get;set;} public DateTime? CreatedAt {get;set;} public DateTime? UpdatedAt {get;set;}
}
public class DocumentPrintEvent {
 public Guid? FileId {get;set;}
 public Guid Id {get;set;} public Guid DocumentId {get;set;} public string ActorId {get;set;}="";public DateTime PrintedAt {get;set;} public DateTime? CreatedAt {get;set;} public DateTime? UpdatedAt {get;set;}
}
public record PrintDocumentInput(Guid TemplateId,string EmployeeKey,string Data,Guid OperationId,Guid? ChangeRequestId=null,string? WarningJson=null,bool RegisterOnly=false);
public record ReprintInput(Guid OperationId, Guid? FileId);
public record ArchiveDocumentInput(string EmployeeKey,string Title,string Category,string Name,string Data);
public record ReturnDocumentInput(string Name,string Data);
public static class DocumentTrackingEndpoints {
 static bool Manager(ClaimsPrincipal user)=>user.IsInRole("Admin")||user.IsInRole("HR")||user.IsInRole("EmployeeManager");
 static async Task<bool> CanReadOriginal(ClaimsPrincipal actor,IssuedDocument d,DocflowDb db)=>Manager(actor)||(d.EmployeeKey==actor.FindFirstValue(ClaimTypes.NameIdentifier)&&await db.Templates.AnyAsync(t=>t.Id==d.TemplateId&&t.AvailableToEmployees&&t.ChangeType=="general"));
 static byte[]? Decode(string? value){try{if(value==null||value.Length>14*1024*1024)return null;var bytes=Convert.FromBase64String(value);return bytes.Length>0&&bytes.Length<=10*1024*1024?bytes:null;}catch{return null;}}
 public static void MapDocumentTrackingEndpoints(this WebApplication app){
 app.MapPut("/api/documents/{id:guid}/archive",async(Guid id,ArchiveDocumentInput input,ClaimsPrincipal actor,DocflowDb db)=>{
  if(id==Guid.Empty||string.IsNullOrWhiteSpace(input.Title)||input.Title.Trim().Length>200||string.IsNullOrWhiteSpace(input.Category)||input.Category.Length>200)
   return Results.BadRequest(new{message="กรุณาระบุชื่อเอกสารและหมวดหมู่"});
  if(string.IsNullOrWhiteSpace(input.Name)||input.Name.Length>200||!input.Name.EndsWith(".pdf",StringComparison.OrdinalIgnoreCase))
   return Results.BadRequest(new{message="กรุณาเลือกไฟล์ PDF"});
  var bytes=Decode(input.Data);if(bytes==null||!bytes.AsSpan().StartsWith("%PDF-"u8))return Results.BadRequest(new{message="ไฟล์ต้องเป็น PDF ขนาดไม่เกิน 10 MB"});
  var employee=await db.Users.AsNoTracking().FirstOrDefaultAsync(u=>u.Id==input.EmployeeKey);if(employee==null)return Results.NotFound();
  var category=input.Category.Trim();var title=input.Title.Trim();var actorId=actor.FindFirstValue(ClaimTypes.NameIdentifier)!;
  var hash=Convert.ToHexString(SHA256.HashData(bytes));
  await using var tx=await db.Database.BeginTransactionAsync();
  await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtext({id.ToString()}))");
  var existing=await db.Set<IssuedDocument>().FindAsync(id);
  if(existing!=null)return existing.ReceiptStatus=="stored"&&existing.CreatedBy==actorId&&existing.EmployeeKey==employee.Id&&existing.Title==title&&existing.Category==category&&existing.ContentHash==hash?Results.Ok(new{id,number=existing.Number}):Results.Conflict();
  if(!await db.Set<DocumentCatalog>().AnyAsync(c=>c.Active&&c.Category==category)&&!await db.Templates.AnyAsync(t=>t.Category==category)&&!await db.Set<IssuedDocument>().AnyAsync(d=>d.EmployeeKey==employee.Id&&d.Category==category&&d.ReceiptStatus!="cancelled"))
   return Results.BadRequest(new{message="ไม่พบหมวดหมู่เอกสาร"});
  var now=DateTime.UtcNow;var sequence=await db.Database.SqlQueryRaw<long>("SELECT nextval('document_number_seq') AS \"Value\"").SingleAsync();
  var document=new IssuedDocument{Id=id,Number=$"ARC-{now.AddHours(7):yyyyMMdd}-{sequence:D6}",EmployeeKey=employee.Id,EmployeeCode=employee.EmployeeCode,EmployeeName=employee.FullName,Department=employee.Department,TemplateId=Guid.Empty,Title=title,Category=category,Kind="pdf",OriginalData=bytes,ContentHash=hash,PrintedAt=now,LastPrintedAt=now,CreatedBy=actorId,StoredAt=now,ReceiptAt=now,ReceiptStatus="stored"};
  db.Add(document);await db.SaveChangesAsync();await tx.CommitAsync();return Results.Ok(new{id,number=document.Number});
 }).RequireAuthorization("ManageEmployees");
 app.MapPut("/api/documents/{id:guid}/print",async(Guid id,PrintDocumentInput input,ClaimsPrincipal actor,DocflowDb db)=>{
  if(id==Guid.Empty||input.OperationId==Guid.Empty)return Results.BadRequest(new{message="เลขรายการไม่ถูกต้อง"});
  var actorId=actor.FindFirstValue(ClaimTypes.NameIdentifier)!;
  if(!Manager(actor)&&input.EmployeeKey!=actorId)return Results.Forbid();
  var employee=await db.Users.AsNoTracking().FirstOrDefaultAsync(u=>u.Id==input.EmployeeKey);if(employee==null)return Results.NotFound();
  var template=await db.Templates.AsNoTracking().FirstOrDefaultAsync(t=>t.Id==input.TemplateId);if(template==null)return Results.NotFound();
  if(!actor.IsInRole("Admin")&&!template.AvailableToEmployees||template.ChangeType!="general"&&!Manager(actor))return Results.Forbid();
  if(input.RegisterOnly&&(!Manager(actor)||string.IsNullOrEmpty(input.WarningJson)||!template.Mappings.Contains("warning-memo-v1")))return Results.BadRequest(new{message="บันทึกได้เฉพาะใบเตือน"});
  if(template.Mappings.Contains("warning-memo-v1")&&(!Manager(actor)||string.IsNullOrEmpty(input.WarningJson)))return Results.BadRequest(new{message="กรุณากรอกใบเตือนให้ครบ"});
  if(!string.IsNullOrEmpty(input.WarningJson)) { if(!Manager(actor))return Results.Forbid();try { using var warning=System.Text.Json.JsonDocument.Parse(input.WarningJson);var w=warning.RootElement;if(input.RegisterOnly){if(!w.TryGetProperty("typeId",out var tid)||!Guid.TryParse(tid.GetString(),out var typeId)||!w.TryGetProperty("ruleId",out var rid)||!Guid.TryParse(rid.GetString(),out var ruleId))return Results.BadRequest(new{message="กรุณาเลือกประเภทและกฎจากรายการ"});var type=await db.Set<WarningOption>().FindAsync(typeId);var rule=await db.Set<WarningOption>().FindAsync(ruleId);if(type?.Kind!="type"||rule?.Kind!="rule"||!w.TryGetProperty("documentType",out var typeName)||typeName.GetString()!=type.Name||!w.TryGetProperty("ruleTitle",out var ruleName)||ruleName.GetString()!=rule.Name||!w.TryGetProperty("warningKind",out var scoreKind)||scoreKind.GetString()!=type.ScoreKind)return Results.BadRequest(new{message="ประเภทหรือกฎมีการเปลี่ยนแปลง กรุณาโหลดใหม่"});}if(input.RegisterOnly&&new[]{"documentType","date","rule","detail","penaltyClause","supervisor","manager","hr","director"}.Any(key=>!w.TryGetProperty(key,out var value)||value.ValueKind!=System.Text.Json.JsonValueKind.String||string.IsNullOrWhiteSpace(value.GetString())))return Results.BadRequest(new{message="กรุณากรอกข้อมูลใบเตือนและผู้ลงนามให้ครบ"});if(input.WarningJson.Length>100000||w.ValueKind!=System.Text.Json.JsonValueKind.Object||!w.TryGetProperty("date",out var date)||!DateOnly.TryParse(date.GetString(),out _)||!w.TryGetProperty("detail",out var detail)||string.IsNullOrWhiteSpace(detail.GetString()))return Results.BadRequest(new{message="ข้อมูลใบเตือนไม่ถูกต้อง"}); } catch {return Results.BadRequest(new{message="ข้อมูลใบเตือนไม่ถูกต้อง"});} }
  var bytes=Decode(input.Data);if(bytes==null)return Results.BadRequest(new{message="ไฟล์ต้องมีขนาดไม่เกิน 10 MB"});
  if(template.Kind=="pdf"&&!bytes.AsSpan().StartsWith("%PDF-"u8)||template.Kind=="docx"&&!bytes.AsSpan().StartsWith("PK"u8))return Results.BadRequest(new{message="ไฟล์เอกสารไม่ถูกต้อง"});
  var hash=Convert.ToHexString(SHA256.HashData(bytes));
  await using var tx=await db.Database.BeginTransactionAsync();
  await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtext({id.ToString()}))");
  var document=await db.Set<IssuedDocument>().FindAsync(id);
  if(document!=null&&(document.EmployeeKey!=input.EmployeeKey||document.TemplateId!=input.TemplateId||document.ContentHash!=hash||!Manager(actor)&&document.CreatedBy!=actorId))return Results.Conflict(new{message="เอกสารถูกเปลี่ยน กรุณาสร้างรายการใหม่"});
  if(input.ChangeRequestId is Guid requestId){
   if(!Manager(actor))return Results.Forbid();
   await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtext({requestId.ToString()}))");
   var request=await db.Set<DocumentDraft>().FindAsync(requestId);
   if(request==null||!request.IsChangeRequest||request.EmployeeId!=employee.Id||request.CreatedBy!=actorId)return Results.BadRequest(new{message="ไม่พบรายการเปลี่ยนแปลงที่บันทึก"});
   var payload=System.Text.Json.JsonSerializer.Deserialize<ChangePayload>(request.Payload,PendingChangeService.Json)!;
   if(!payload.Input.TemplateIds.Contains(template.Id)||request.AppliedAt!=null)return Results.Conflict(new{message="รายการเปลี่ยนแปลงนี้ใช้ไม่ได้แล้ว"});
   if(await db.Set<IssuedDocument>().AnyAsync(d=>d.ChangeRequestId==requestId&&d.TemplateId==template.Id&&d.Id!=id))return Results.Conflict(new{message="เอกสารนี้พิมพ์แล้ว กรุณาเลือกพิมพ์ฉบับเดิม"});
  }
  if(document!=null&&document.ChangeRequestId!=input.ChangeRequestId)return Results.Conflict();
  var existingEvent=await db.Set<DocumentPrintEvent>().FindAsync(input.OperationId);
  if(existingEvent!=null){if(existingEvent.DocumentId!=id)return Results.Conflict();return Results.Ok(new{id,number=document!.Number,printCount=document.PrintCount});}
  var now=DateTime.UtcNow;
  if(document==null){var sequence=await db.Database.SqlQueryRaw<long>("SELECT nextval('document_number_seq') AS \"Value\"").SingleAsync();document=new(){Id=id,WarningJson=input.WarningJson??"",ChangeRequestId=input.ChangeRequestId,Number=$"DOC-{now.AddHours(7):yyyyMMdd}-{sequence:D6}",EmployeeKey=employee.Id,EmployeeCode=employee.EmployeeCode,EmployeeName=employee.FullName,Department=employee.Department,TemplateId=template.Id,Title=template.Title,Category=template.Category,Kind=template.Kind,OriginalData=bytes,ContentHash=hash,PrintedAt=now,CreatedBy=actorId};db.Add(document);}
  if(input.RegisterOnly){await db.SaveChangesAsync();await tx.CommitAsync();return Results.Ok(new{id,number=document.Number,printCount=document.PrintCount});}
  document.PrintCount++;document.LastPrintedAt=now;db.Add(new DocumentPrintEvent{Id=input.OperationId,DocumentId=id,ActorId=actorId,PrintedAt=now});await db.SaveChangesAsync();await tx.CommitAsync();return Results.Ok(new{id,number=document.Number,printCount=document.PrintCount});
 }).RequireAuthorization();
 app.MapGet("/api/documents",async(DocflowDb db,HttpContext context)=>await db.Set<IssuedDocument>().AsNoTracking().Where(d=>!context.Items.ContainsKey("WarningsOnly")||d.WarningJson!="").OrderByDescending(d=>d.PrintedAt).Select(d=>new{d.Id,d.Number,d.Source,d.CatalogId,d.WarningJson,employeeKey=d.EmployeeKey,employeeId=d.EmployeeCode,name=d.EmployeeName,d.Department,d.Title,d.Category,d.Kind,d.PrintedAt,d.LastPrintedAt,d.PrintCount,d.StoredAt,d.ReceiptStatus,d.ReceiptReason,d.ReceiptAt,status=(d.ReceiptStatus=="signed"||d.ReceiptStatus=="stored")?"complete":d.ReceiptStatus=="cancelled"?"cancelled":"waiting",receiptHistory=db.Set<DocumentReceiptEvent>().Where(e=>e.DocumentId==d.Id).OrderByDescending(e=>e.RecordedAt).Select(e=>new{e.Status,e.Reason,e.RecordedAt,e.ActorName}).ToList(),files=d.Files.OrderBy(f=>f.AddedAt).Select(f=>new{f.Id,f.Name,f.AddedAt,f.UploadedByName,url="/documents/"+d.Id+"/files/"+f.Id})}).ToListAsync()).RequireAuthorization("ManageEmployees");
 app.MapGet("/api/documents/previous",async(string employeeKey,ClaimsPrincipal actor,DocflowDb db)=>{
  if(!Manager(actor)&&employeeKey!=actor.FindFirstValue(ClaimTypes.NameIdentifier))return Results.Forbid();
  var visible=db.Templates.Where(t=>(actor.IsInRole("Admin")||t.AvailableToEmployees)&&(t.ChangeType=="general"||actor.IsInRole("Admin")||actor.IsInRole("HR")||actor.IsInRole("EmployeeManager"))).Select(t=>t.Id);
  return Results.Ok(await db.Set<IssuedDocument>().AsNoTracking().Where(d=>d.EmployeeKey==employeeKey&&d.ReceiptStatus!="stored"&&visible.Contains(d.TemplateId)).OrderByDescending(d=>d.PrintedAt).Select(d=>new{d.Id,d.Number,d.TemplateId,d.Title,d.Kind,d.Category,d.PrintedAt,d.PrintCount,d.ChangeRequestId,d.ReceiptStatus,d.ReceiptReason,d.ReceiptAt,status=(d.ReceiptStatus=="signed"||d.ReceiptStatus=="stored")?"complete":d.ReceiptStatus=="cancelled"?"cancelled":"waiting"}).ToListAsync());
 }).RequireAuthorization();
 app.MapGet("/api/documents/{id:guid}/original",async(Guid id,ClaimsPrincipal actor,DocflowDb db)=>{var d=await db.Set<IssuedDocument>().AsNoTracking().FirstOrDefaultAsync(d=>d.Id==id);if(d==null)return Results.NotFound();if(!await CanReadOriginal(actor,d,db))return Results.Forbid();if(d.OriginalData.Length==0)return Results.NotFound();return Results.File(d.OriginalData,d.Kind=="pdf"?"application/pdf":"application/vnd.openxmlformats-officedocument.wordprocessingml.document",d.Number+"."+d.Kind,enableRangeProcessing:true);}).RequireAuthorization();
 app.MapPost("/api/documents/{id:guid}/reprint",async(Guid id,ReprintInput input,ClaimsPrincipal actor,DocflowDb db)=>{
  if(input.OperationId==Guid.Empty)return Results.BadRequest();
  await using var tx=await db.Database.BeginTransactionAsync();await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtext({id.ToString()}))");
  var d=await db.Set<IssuedDocument>().FindAsync(id);if(d==null)return Results.NotFound();
  if(!await CanReadOriginal(actor,d,db)||!Manager(actor)&&input.FileId!=null)return Results.Forbid();
  if(input.FileId==null&&d.OriginalData.Length==0)return Results.BadRequest(new{message="ยังไม่มีไฟล์ต้นฉบับสำหรับพิมพ์"});
  if(input.FileId!=null&&!await db.Set<DocumentReturnFile>().AnyAsync(f=>f.Id==input.FileId&&f.DocumentId==id))return Results.NotFound();
  var previous=await db.Set<DocumentPrintEvent>().FindAsync(input.OperationId);if(previous!=null)return previous.DocumentId==id&&previous.FileId==input.FileId?Results.Ok(new{d.Number,d.PrintCount}):Results.Conflict();
  var now=DateTime.UtcNow;db.Add(new DocumentPrintEvent{Id=input.OperationId,DocumentId=id,FileId=input.FileId,ActorId=actor.FindFirstValue(ClaimTypes.NameIdentifier)!,PrintedAt=now});d.PrintCount++;d.LastPrintedAt=now;await db.SaveChangesAsync();await tx.CommitAsync();return Results.Ok(new{d.Number,d.PrintCount});
 }).RequireAuthorization();
 app.MapPut("/api/documents/{id:guid}/files/{fileId:guid}",async(Guid id,Guid fileId,ReturnDocumentInput input,ClaimsPrincipal actor,DocflowDb db)=>{
  if(fileId==Guid.Empty||string.IsNullOrWhiteSpace(input.Name)||input.Name.Length>200||!input.Name.EndsWith(".pdf",StringComparison.OrdinalIgnoreCase))return Results.BadRequest(new{message="กรุณาเลือกไฟล์ PDF"});
  var bytes=Decode(input.Data);if(bytes==null||!bytes.AsSpan().StartsWith("%PDF-"u8))return Results.BadRequest(new{message="ไฟล์ต้องเป็น PDF ขนาดไม่เกิน 10 MB"});
  await using var tx=await db.Database.BeginTransactionAsync();await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtext({id.ToString()}))");
  var document=await db.Set<IssuedDocument>().FindAsync(id);if(document==null)return Results.NotFound();
  if(document.ReceiptStatus!="signed")return Results.BadRequest(new{message="กรุณาเลือกผลการลงนามและบันทึกการรับเอกสาร"});
  var existing=await db.Set<DocumentReturnFile>().FindAsync(fileId);if(existing!=null)return existing.DocumentId==id&&existing.Name==input.Name&&existing.Data.SequenceEqual(bytes)?Results.Ok(new{id=fileId}):Results.Conflict();
  var actorId=actor.FindFirstValue(ClaimTypes.NameIdentifier)!;var name=await db.Users.Where(u=>u.Id==actorId).Select(u=>u.FullName+" · "+u.EmployeeCode).SingleAsync();var now=DateTime.UtcNow;
  db.Add(new DocumentReturnFile{Id=fileId,DocumentId=id,Name=input.Name,Data=bytes,UploadedBy=actorId,UploadedByName=name,AddedAt=now});document.StoredAt=now;await db.SaveChangesAsync();if(document.ChangeRequestId is Guid changeId)await PendingChangeService.Apply(db,changeId);await tx.CommitAsync();return Results.Ok(new{id=fileId});
 }).RequireAuthorization("ManageEmployees");
 app.MapGet("/api/documents/{id:guid}/files/{fileId:guid}",async(Guid id,Guid fileId,DocflowDb db)=>{var file=await db.Set<DocumentReturnFile>().AsNoTracking().FirstOrDefaultAsync(f=>f.DocumentId==id&&f.Id==fileId);return file==null?Results.NotFound():Results.File(file.Data,"application/pdf",file.Name,enableRangeProcessing:true);}).RequireAuthorization("ManageEmployees");
 }
}

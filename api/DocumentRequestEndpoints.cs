using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
public record RequestedDocument(Guid Id,Guid CatalogId);
public record DocumentRequestInput(string EmployeeKey,RequestedDocument[] Items);
public static class DocumentRequestEndpoints {
 public static void MapDocumentRequests(this WebApplication app){
 app.MapPost("/api/document-requests",async(DocumentRequestInput input,DocflowDb db,ClaimsPrincipal actor)=>{
 if(input.Items==null||input.Items.Length==0||input.Items.Length>100||input.Items.Any(i=>i.Id==Guid.Empty||i.CatalogId==Guid.Empty)||input.Items.Select(i=>i.Id).Distinct().Count()!=input.Items.Length||input.Items.Select(i=>i.CatalogId).Distinct().Count()!=input.Items.Length)return Results.BadRequest(new{message="กรุณาเลือกเอกสารให้ถูกต้อง"});
 await using var tx=await db.Database.BeginTransactionAsync();await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtext({"document-requests:"+input.EmployeeKey}))");
 var employee=await db.Users.AsNoTracking().FirstOrDefaultAsync(e=>e.Id==input.EmployeeKey);if(employee==null)return Results.NotFound();
 var ids=input.Items.Select(i=>i.CatalogId).ToArray();var catalog=await db.Set<DocumentCatalog>().Where(c=>ids.Contains(c.Id)&&c.Active&&c.Workflow=="upload").ToListAsync();if(catalog.Count!=ids.Length)return Results.BadRequest(new{message="ไม่พบเอกสารที่รับจากพนักงาน หรือเอกสารถูกปิดใช้งาน"});
 var result=new List<object>();var now=DateTime.UtcNow;
 foreach(var item in input.Items){var prior=await db.Set<IssuedDocument>().FindAsync(item.Id);if(prior!=null&&(prior.EmployeeKey!=employee.Id||prior.CatalogId!=item.CatalogId||prior.Source!="upload"))return Results.Conflict();
 prior??=await db.Set<IssuedDocument>().FirstOrDefaultAsync(d=>d.EmployeeKey==employee.Id&&d.CatalogId==item.CatalogId&&d.Source=="upload"&&d.ReceiptStatus=="waiting");
 if(prior!=null){result.Add(new{id=prior.Id,number=prior.Number,reused=true});continue;}
 var c=catalog.Single(c=>c.Id==item.CatalogId);var seq=await db.Database.SqlQueryRaw<long>("SELECT nextval('document_number_seq') AS \"Value\"").SingleAsync();
 var row=new IssuedDocument{Id=item.Id,CatalogId=c.Id,Source="upload",EmployeeKey=employee.Id,EmployeeCode=employee.EmployeeCode,EmployeeName=employee.FullName,Department=employee.Department,Title=c.Title,Category=c.Category,Kind="pdf",Number=$"REQ-{now.AddHours(7):yyyyMMdd}-{seq:D6}",PrintedAt=now,LastPrintedAt=now,CreatedBy=actor.FindFirstValue(ClaimTypes.NameIdentifier)!};db.Add(row);result.Add(new{id=row.Id,number=row.Number,reused=false});}
 await db.SaveChangesAsync();await tx.CommitAsync();return Results.Ok(result);
 }).RequireAuthorization("ManageEmployees");
 }
}

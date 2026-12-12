using Microsoft.EntityFrameworkCore;
public class DocumentCatalog {
 public Guid Id{get;set;} public string Code{get;set;}="";public string Title{get;set;}="";public string Category{get;set;}="";public string Source{get;set;}="hr";public string Audience{get;set;}="thai";public string Workflow{get;set;}="print";public bool Required{get;set;}=true;public bool Active{get;set;}=true;public Guid? TemplateId{get;set;} public int Version{get;set;} public DateTime? CreatedAt{get;set;}public DateTime? UpdatedAt{get;set;}
}
public static class DocumentCatalogEndpoints {
 public static void MapDocumentCatalog(this WebApplication app){
 app.MapGet("/api/document-catalog",async(DocflowDb db,System.Security.Claims.ClaimsPrincipal user)=>await db.Set<DocumentCatalog>().AsNoTracking().Where(r=>r.Active||user.IsInRole("Admin")).OrderBy(r=>r.Category).ThenBy(r=>r.Title).ToListAsync()).RequireAuthorization();
 app.MapPut("/api/document-catalog/{id:guid}",async(Guid id,DocumentCatalog input,DocflowDb db)=>{
 if(id==Guid.Empty||string.IsNullOrWhiteSpace(input.Title)||input.Title.Length>180||string.IsNullOrWhiteSpace(input.Category)||input.Category.Length>120||input.Code==null||input.Code.Length>50||!new[]{"hr","applicant","government"}.Contains(input.Source)||!new[]{"thai","foreign","all"}.Contains(input.Audience)||!new[]{"print","upload","leave","tracking"}.Contains(input.Workflow))return Results.BadRequest(new{message="ตรวจสอบชื่อ หมวดหมู่ ที่มา และขั้นตอนเอกสาร"});
 if(input.Source!="hr"&&input.Workflow!="upload")return Results.BadRequest(new{message="เอกสารจากผู้สมัครและราชการต้องแนบเข้าคลังโดยตรง"});
 if(input.TemplateId!=null&&(input.Workflow!="print"||!await db.Templates.AnyAsync(t=>t.Id==input.TemplateId)))return Results.BadRequest(new{message="เลือกแม่แบบสำหรับเอกสารที่ต้องพิมพ์ให้ถูกต้อง"});
 await using var tx=await db.Database.BeginTransactionAsync();await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtext({id.ToString()}))");var row=await db.Set<DocumentCatalog>().FindAsync(id);if((row?.Version??0)!=input.Version)return Results.Conflict(new{message="รายการถูกแก้ไขแล้ว กรุณาโหลดใหม่"});
 if(row==null){row=new(){Id=id};db.Add(row);}row.Code=input.Code.Trim();row.Title=input.Title.Trim();row.Category=input.Category.Trim();row.Source=input.Source;row.Audience=input.Audience;row.Workflow=input.Workflow;row.Required=input.Required;row.Active=input.Active;row.TemplateId=input.TemplateId;row.Version++;await db.SaveChangesAsync();await tx.CommitAsync();return Results.Ok(row);
 }).RequireAuthorization(p=>p.RequireRole("Admin"));
 }
}

using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;
public class WarningOption{public DateTime? CreatedAt{get;set;}public DateTime? UpdatedAt{get;set;}[Key]public Guid Id{get;set;}public string Kind{get;set;}="";public string Code{get;set;}="";public string Name{get;set;}="";public string Description{get;set;}="";public string ScoreKind{get;set;}="none";public int Version{get;set;}}
public record WarningOptionInput(string Kind,string Code,string Name,string Description,string ScoreKind,int Version);
public static class WarningOptionEndpoints{
 public static void MapWarningOptions(this WebApplication app){
 app.MapGet("/api/warning-options",async(DocflowDb db)=>Results.Ok(await db.Set<WarningOption>().AsNoTracking().OrderBy(x=>x.Code).ToListAsync())).RequireAuthorization("ManageEmployees");
 app.MapPut("/api/admin/warning-options/{id:guid}",async(Guid id,WarningOptionInput input,DocflowDb db)=>{
 if(input.Kind is not ("rule" or "type")||string.IsNullOrWhiteSpace(input.Code)||input.Code.Length>30||string.IsNullOrWhiteSpace(input.Name)||input.Name.Length>500||(input.Description?.Length??0)>700||input.ScoreKind is not ("none" or "verbal" or "written")||input.Version<0)return Results.BadRequest(new{message="กรุณากรอกรหัส ชื่อ และรายละเอียดให้ถูกต้อง"});
 await using var tx=await db.Database.BeginTransactionAsync();await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(934018)");var row=await db.Set<WarningOption>().FindAsync(id);if(row!=null&&(row.Kind!=input.Kind||row.Version!=input.Version))return Results.Conflict(new{message="ข้อมูลเปลี่ยนแล้ว กรุณาโหลดใหม่"});if(row==null&&input.Version!=0)return Results.NotFound();
 if(await db.Set<WarningOption>().AnyAsync(x=>x.Id!=id&&x.Kind==input.Kind&&(x.Code==input.Code.Trim()||x.Name==input.Name.Trim())))return Results.Conflict(new{message="มีรหัสหรือชื่อนี้แล้ว"});
 if(row==null){row=new(){Id=id,Kind=input.Kind};db.Add(row);}row.Code=input.Code.Trim();row.Name=input.Name.Trim();row.Description=(input.Description??"").Trim();row.ScoreKind=input.Kind=="type"?input.ScoreKind:"none";row.Version++;await db.SaveChangesAsync();await tx.CommitAsync();return Results.Ok(row);
 }).RequireAuthorization(p=>p.RequireRole("Admin"));
 }
}

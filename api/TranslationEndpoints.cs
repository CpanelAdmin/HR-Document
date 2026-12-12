using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;
public class TranslationEntry{[Key]public int Id{get;set;}public string Scope{get;set;}="ui";public string Source{get;set;}="";public string Myanmar{get;set;}="";public int Version{get;set;}public DateTime? UpdatedAt{get;set;}public DateTime? CreatedAt{get;set;}}
public record TranslationEntryInput(string Scope,string Source,string Myanmar,int Version);
public static class TranslationEndpoints{
 public static void MapTranslations(this WebApplication app){
 app.MapGet("/api/translations",async(DocflowDb db)=>Results.Ok(await db.Set<TranslationEntry>().AsNoTracking().OrderBy(x=>x.Scope).ThenBy(x=>x.Source).ToListAsync())).RequireAuthorization();
 app.MapGet("/api/admin/translation-status",(IConfiguration config)=>Results.Ok(new{geminiConfigured=!string.IsNullOrWhiteSpace(config["GeminiTranslation:ApiKey"] ?? config["GEMINI_API_KEY"])})).RequireAuthorization(p=>p.RequireRole("Admin"));
 app.MapPut("/api/admin/translations/{id:int}",async(int id,TranslationEntryInput input,DocflowDb db)=>{
 if(id<0||!new[]{"ui","department","position"}.Contains(input.Scope)||string.IsNullOrWhiteSpace(input.Source)||input.Source.Length>2000||(input.Myanmar==null||input.Myanmar.Length>4000)||input.Version<0)return Results.BadRequest(new{message="กรุณาตรวจข้อความและหมวดหมู่"});
 await using var tx=await db.Database.BeginTransactionAsync();await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(934043)");
 var row=id==0?null:await db.Set<TranslationEntry>().FindAsync(id);if(id!=0&&row==null)return Results.NotFound();if((row?.Version??0)!=input.Version)return Results.Conflict(new{message="ข้อมูลเปลี่ยนแล้ว กรุณาโหลดใหม่"});
 if(await db.Set<TranslationEntry>().AnyAsync(x=>x.Id!=id&&x.Scope==input.Scope&&x.Source==input.Source.Trim()))return Results.Conflict(new{message="มีข้อความนี้ในหมวดแล้ว"});
 if(row==null){row=new();db.Add(row);}row.Scope=input.Scope;row.Source=input.Source.Trim();row.Myanmar=input.Myanmar.Trim();row.Version++;await db.SaveChangesAsync();await tx.CommitAsync();return Results.Ok(row);
 }).RequireAuthorization(p=>p.RequireRole("Admin"));
 }
}

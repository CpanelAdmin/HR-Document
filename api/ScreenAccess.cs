using System.Security.Claims;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
public class UserScreenAccess {public string Id{get;set;}="";public string GrantsJson{get;set;}="{}";public int Version{get;set;}public DateTime? CreatedAt{get;set;}public DateTime? UpdatedAt{get;set;}}
public record ScreenAccessInput(int Version,Dictionary<string,string> Grants);
public static class ScreenAccess {
 public static readonly Dictionary<string,string> Screens=new(){["employees"]="ข้อมูลพนักงาน",["leaves"]="การลาและขาดงาน",["create"]="สร้างเอกสาร",["tracking"]="ติดตามเอกสารรับกลับ",["archive"]="คลังเอกสารพนักงาน",["memos"]="บันทึก MEMO",["warnings"]="ใบเตือน",["annual"]="ประเมินพนักงาน",["probation"]="ประเมินผ่านโปร",["training"]="ประเมินหลังสอน",["grade"]="ให้เกรด",["lateness"]="มาสายรายเดือน",["reports"]="รายงานสรุปพนักงาน",["employment-report"]="รายงานวันเข้า–ออกงาน",["foreign-report"]="รายงานแรงงานต่างด้าว",["topics"]="จัดการหัวข้อประเมินและ MEMO",["master"]="Master คะแนนประเมิน",["catalog"]="จัดการรายการเอกสาร",["templates"]="จัดการแม่แบบ"};
 public static Dictionary<string,string> Parse(string? json)=>JsonSerializer.Deserialize<Dictionary<string,string>>(json??"{}")??new();
 public static void MapScreenAccess(this WebApplication app){
 app.MapGet("/api/auth/screen-access",async(ClaimsPrincipal u,DocflowDb db)=>{var r=await db.Set<UserScreenAccess>().FindAsync(u.FindFirstValue(ClaimTypes.NameIdentifier));return Results.Ok(Parse(r?.GrantsJson));}).RequireAuthorization();
 app.MapGet("/api/admin/access-users/{id}/screens",async(string id,DocflowDb db)=>{if(!await db.Users.AnyAsync(u=>u.Id==id))return Results.NotFound();var r=await db.Set<UserScreenAccess>().FindAsync(id);return Results.Ok(new{version=r?.Version??0,grants=Parse(r?.GrantsJson),screens=Screens.Select(x=>new{key=x.Key,name=x.Value})});}).RequireAuthorization(p=>p.RequireRole("Admin"));
 app.MapPut("/api/admin/access-users/{id}/screens",async(string id,ScreenAccessInput input,ClaimsPrincipal actor,DocflowDb db)=>{
 if(id==actor.FindFirstValue(ClaimTypes.NameIdentifier))return Results.BadRequest(new{message="ไม่สามารถเปลี่ยนสิทธิ์ของตัวเอง"});
 if(input.Grants==null||input.Version<0||input.Grants.Any(x=>!Screens.ContainsKey(x.Key)||x.Value is not ("read" or "write")))return Results.BadRequest();
 await using var tx=await db.Database.BeginTransactionAsync();await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(78491502)");if(!await db.Users.AnyAsync(u=>u.Id==id))return Results.NotFound();var row=await db.Set<UserScreenAccess>().FindAsync(id);if((row?.Version??0)!=input.Version)return Results.Conflict(new{message="สิทธิ์เปลี่ยนแล้ว กรุณาโหลดใหม่"});if(row==null){row=new(){Id=id};db.Add(row);}row.GrantsJson=JsonSerializer.Serialize(input.Grants);row.Version++;await db.SaveChangesAsync();await tx.CommitAsync();return Results.Ok(new{row.Version});}).RequireAuthorization(p=>p.RequireRole("Admin"));
 }
 public static async Task Apply(HttpContext c,RequestDelegate next){
 if(!c.Request.Path.StartsWithSegments("/api")||c.User.Identity?.IsAuthenticated!=true||c.User.IsInRole("Admin")){await next(c);return;}
 var path=c.Request.Path.Value!.TrimEnd('/');var uid=c.User.FindFirstValue(ClaimTypes.NameIdentifier)!;var read=HttpMethods.IsGet(c.Request.Method)||HttpMethods.IsHead(c.Request.Method);
 if(path=="/api/auth/me"||path=="/api/auth/logout"||path=="/api/auth/screen-access"||path=="/api/personal-history"||read&&(path=="/api/departments"||path=="/api/probation-statuses"||path=="/api/leave-types")||c.Request.Method=="PUT"&&path=="/api/employees/"+uid){await next(c);return;}
 var db=c.RequestServices.GetRequiredService<DocflowDb>();var row=await db.Set<UserScreenAccess>().AsNoTracking().FirstOrDefaultAsync(x=>x.Id==uid);var grants=Parse(row?.GrantsJson);
 bool Can(params string[] keys)=>keys.Any(k=>grants.TryGetValue(k,out var mode)&&(read||mode=="write"));
 JsonElement body=default;if(!read&&c.Request.ContentType?.Contains("application/json")==true){c.Request.EnableBuffering();try{using var doc=await JsonDocument.ParseAsync(c.Request.Body);body=doc.RootElement.Clone();}catch(JsonException){c.Response.StatusCode=400;return;}finally{c.Request.Body.Position=0;}}
 string Value(string key)=>body.ValueKind==JsonValueKind.Object&&body.TryGetProperty(key,out var v)&&v.ValueKind==JsonValueKind.String?v.GetString()??"":"";
 var allowed=false;var admin=false;
 if(path.StartsWith("/api/admin/access-users")||path.StartsWith("/api/admin/recovery")||path.StartsWith("/api/admin/translation")){await next(c);return;}
 if(path.StartsWith("/api/admin/assessment-topics")||path.StartsWith("/api/admin/warning-options")){allowed=Can("topics");admin=true;}
 else if(path=="/api/employee-assessments/master"){allowed=Can("master");admin=true;}
 else if(path=="/api/supervisor-grade-scale"){allowed=Can("topics")||read&&Can("grade","training");admin=!read;}
 else if(path.StartsWith("/api/employee-assessments")){
 var type=read?c.Request.Query["type"].ToString():Value("assessmentType");var tail=path.Split('/').Last();if(Guid.TryParse(tail,out var aid))type=await db.Set<EmployeeAssessment>().Where(x=>x.Id==aid).Select(x=>x.AssessmentType).FirstOrDefaultAsync()??type;
 allowed=path.EndsWith("/configuration")?Can("annual","probation","training"):Can(type=="probation"?"probation":"annual");}
 else if(path.StartsWith("/api/training-assessments"))allowed=read?Can("training","grade"):Can(Value("section")=="grade"?"grade":"training");
 else if(path.StartsWith("/api/memos"))allowed=Can("memos");
 else if(path.StartsWith("/api/lateness"))allowed=Can("lateness");
 else if(path.StartsWith("/api/leaves"))allowed=Can("leaves");
 else if(path=="/api/reports/foreign-workers")allowed=Can("foreign-report");
 else if(path.StartsWith("/api/reports"))allowed=Can("reports","employment-report");
 else if(path=="/api/employees")allowed=read&&grants.Count>0;
 else if(path.StartsWith("/api/employees/"))allowed=Can("employees");
 else if(path.StartsWith("/api/documents")){
 if(read){allowed=Can("create","tracking","archive","warnings");if(allowed&&!c.User.IsInRole("HR")&&!Can("create","tracking","archive")){c.Items["WarningsOnly"]=true;var parts=path.Split('/');if(parts.Length>3&&Guid.TryParse(parts[3],out var did)&&!await db.Set<IssuedDocument>().AnyAsync(d=>d.Id==did&&d.WarningJson!=""))allowed=false;}}
 else if(path.EndsWith("/print")){allowed=Can("create");if(!allowed&&Can("warnings")){allowed=body.ValueKind==JsonValueKind.Object&&body.TryGetProperty("registerOnly",out var register)&&register.ValueKind==JsonValueKind.True&&Guid.TryParse(Value("templateId"),out var tid)&&await db.Templates.AnyAsync(t=>t.Id==tid&&t.Mappings.Contains("warning-memo-v1"));}}
 else if(path.EndsWith("/archive"))allowed=Can("archive");
 else if(path.EndsWith("/reprint")){allowed=Can("create","tracking","archive");if(!allowed&&Can("warnings")){var parts=path.Split('/');allowed=parts.Length>3&&Guid.TryParse(parts[3],out var did)&&await db.Set<IssuedDocument>().AnyAsync(d=>d.Id==did&&d.WarningJson!="");}}
 else allowed=Can("tracking","archive");}
 else if(path.StartsWith("/api/document-drafts")||path=="/api/document-requests"||path=="/api/document-changes")allowed=Can("create");
 else if(path.StartsWith("/api/templates")){allowed=Can("templates")||read&&Can("create","warnings");admin=Can("templates");}
 else if(path.StartsWith("/api/document-catalog")){allowed=Can("catalog")||read&&Can("create","tracking","archive","templates");admin=Can("catalog");}
 else if(path=="/api/warning-options")allowed=Can("warnings","topics");
 else if(read&&(path.StartsWith("/api/lookups/")||path=="/api/probation-statuses"||path=="/api/translations"))allowed=grants.Count>0;
 else if(path=="/api/assessment-criteria")allowed=Can(c.Request.Query["type"]=="probation"?"probation":c.Request.Query["type"]=="training"?"training":"annual","grade","training","topics");
 if(allowed){if(path=="/api/employees"&&!c.User.IsInRole("HR")&&!grants.ContainsKey("employees"))c.Items["ScreenLookupOnly"]=true;var identity=new ClaimsIdentity();identity.AddClaim(new Claim(ClaimTypes.Role,admin?"Admin":"HR"));c.User.AddIdentity(identity);await next(c);return;}
 if(c.User.IsInRole("HR")){await next(c);return;}
 c.Response.StatusCode=403;
 }
}

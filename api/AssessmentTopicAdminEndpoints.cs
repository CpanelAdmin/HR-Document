using System.Text.Json;
using Microsoft.EntityFrameworkCore;
public record TopicAdminInput(string Type,string Name,string? Description,int MaxScore,int Version=0,decimal Positive=0,decimal Negative=0,int? MasterVersion=null,string? NameMy=null,string? DescriptionMy=null,string? Kind=null);
public static class AssessmentTopicAdminEndpoints {
 public static void MapAssessmentTopicAdmin(this WebApplication app){
 var g=app.MapGroup("/api/admin/assessment-topics").RequireAuthorization(p=>p.RequireRole("Admin"));
 g.MapGet("",async(DocflowDb db)=>{var master=await db.Set<AssessmentMaster>().AsNoTracking().SingleAsync();var rules=JsonSerializer.Deserialize<AssessmentRules>(master.RulesJson,new JsonSerializerOptions(JsonSerializerDefaults.Web))!;var topics=await db.Set<MemoTopic>().AsNoTracking().OrderBy(t=>t.Id).ToListAsync();return Results.Ok(new{masterVersion=master.Version,criteria=await db.Set<AssessmentCriterion>().AsNoTracking().OrderBy(c=>c.Id).ToListAsync(),memos=topics.Select(t=>new{t.Id,t.Kind,t.Name,t.NameMy,t.DescriptionMy,t.Version,positive=rules.Memo.FirstOrDefault(w=>w.TopicId==t.Id)?.Positive??0,negative=rules.Memo.FirstOrDefault(w=>w.TopicId==t.Id)?.Negative??0})});});
 g.MapPut("/{id:int}",async(int id,TopicAdminInput input,DocflowDb db)=>{
 if(input.Type=="memo"&&(input.Kind is not ("positive" or "negative")||(input.Kind=="positive"&&input.Negative!=0)||(input.Kind=="negative"&&input.Positive!=0)))return Results.BadRequest(new{message="กรุณาเลือกประเภท MEMO และคะแนนให้ถูกต้อง"});
 var name=input.Name?.Trim();if(input.Positive<0||input.Positive>100||input.Negative<0||input.Negative>100||string.IsNullOrWhiteSpace(name)||name.Length>200||(input.Description?.Length??0)>2000||(input.NameMy?.Length??0)>200||(input.DescriptionMy?.Length??0)>2000||!new[]{"annual","probation","training","supervisor-grade","memo"}.Contains(input.Type)||(input.Type!="memo"&&(input.MaxScore<1||input.MaxScore>100))||input.Version<0)return Results.BadRequest(new{message="กรุณากรอกชื่อหัวข้อและคะแนนเต็มให้ถูกต้อง"});
 await using var tx=await db.Database.BeginTransactionAsync();await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(934017)");
 int version;
 if(input.Type=="memo"){
 var row=await db.Set<MemoTopic>().FindAsync(id);if(row==null)return Results.NotFound();
 if(row.Kind!=input.Kind)return Results.BadRequest(new{message="ไม่สามารถเปลี่ยนประเภทหัวข้อเดิมได้"});
 if(row.Version!=input.Version)return Results.Conflict(new{message="หัวข้อนี้ถูกแก้ไขแล้ว กรุณาโหลดหน้าใหม่"});
 if(await db.Set<MemoTopic>().AnyAsync(t=>t.Id!=id&&t.Kind==input.Kind&&t.Name.ToLower()==name.ToLower()))return Results.Conflict(new{message="มีหัวข้อ MEMO นี้แล้ว"});
 var scoreMaster=await db.Set<AssessmentMaster>().SingleAsync();if(input.MasterVersion!=scoreMaster.Version)return Results.Conflict(new{message="คะแนนถูกแก้ไขแล้ว กรุณาโหลดหน้าใหม่"});
 var json=new JsonSerializerOptions(JsonSerializerDefaults.Web);var rules=JsonSerializer.Deserialize<AssessmentRules>(scoreMaster.RulesJson,json)!;rules.Memo.RemoveAll(w=>w.TopicId==id);rules.Memo.Add(new MemoWeight(id,input.Positive,input.Negative));scoreMaster.RulesJson=JsonSerializer.Serialize(rules,json);
 row.Name=name;row.NameMy=input.NameMy?.Trim()??"";row.DescriptionMy=input.DescriptionMy?.Trim()??"";row.Version++;version=row.Version;
 }else{
 var row=await db.Set<AssessmentCriterion>().FindAsync(id);if(row==null||row.AssessmentType!=input.Type)return Results.NotFound();
 if(row.Version!=input.Version)return Results.Conflict(new{message="หัวข้อนี้ถูกแก้ไขแล้ว กรุณาโหลดหน้าใหม่"});
 if(await db.Set<AssessmentCriterion>().AnyAsync(t=>t.Id!=id&&t.AssessmentType==input.Type&&t.Name.ToLower()==name.ToLower()))return Results.Conflict(new{message="มีหัวข้อนี้ในประเภทการประเมินแล้ว"});
 row.Name=name;row.NameMy=input.NameMy?.Trim()??"";row.DescriptionMy=input.DescriptionMy?.Trim()??"";row.Description=input.Description?.Trim()??"";row.MaxScore=input.MaxScore;row.Version++;version=row.Version;
 }
 var master=await db.Set<AssessmentMaster>().SingleAsync();master.Version++;
 await db.SaveChangesAsync();await tx.CommitAsync();return Results.Ok(new{id,version});
 });
 g.MapPost("",async(TopicAdminInput input,DocflowDb db)=>{
 if(input.Type=="memo"&&(input.Kind is not ("positive" or "negative")||(input.Kind=="positive"&&input.Negative!=0)||(input.Kind=="negative"&&input.Positive!=0)))return Results.BadRequest(new{message="กรุณาเลือกประเภท MEMO และคะแนนให้ถูกต้อง"});
 var name=input.Name?.Trim();if(input.Positive<0||input.Positive>100||input.Negative<0||input.Negative>100||string.IsNullOrWhiteSpace(name)||name.Length>200||(input.Description?.Length??0)>2000||(input.NameMy?.Length??0)>200||(input.DescriptionMy?.Length??0)>2000||!new[]{"annual","probation","training","supervisor-grade","memo"}.Contains(input.Type)||(input.Type!="memo"&&(input.MaxScore<1||input.MaxScore>100)))return Results.BadRequest(new{message="กรุณากรอกชื่อหัวข้อและคะแนนเต็มให้ถูกต้อง"});
 await using var tx=await db.Database.BeginTransactionAsync();await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(934017)");
 int id;
 if(input.Type=="memo"){
 if(await db.Set<MemoTopic>().AnyAsync(t=>t.Kind==input.Kind&&t.Name.ToLower()==name.ToLower()))return Results.Conflict(new{message="มีหัวข้อ MEMO นี้แล้ว"});
 id=(await db.Set<MemoTopic>().MaxAsync(t=>(int?)t.Id)??0)+1;db.Add(new MemoTopic{Id=id,Kind=input.Kind!,Name=name,NameMy=input.NameMy?.Trim()??"",DescriptionMy=input.DescriptionMy?.Trim()??""});
 var master=await db.Set<AssessmentMaster>().SingleAsync();var json=new JsonSerializerOptions(JsonSerializerDefaults.Web);var rules=JsonSerializer.Deserialize<AssessmentRules>(master.RulesJson,json)!;rules.Memo.Add(new MemoWeight(id,input.Positive,input.Negative));master.RulesJson=JsonSerializer.Serialize(rules,json);master.Version++;
 }else{
 if(await db.Set<AssessmentCriterion>().AnyAsync(t=>t.AssessmentType==input.Type&&t.Name.ToLower()==name.ToLower()))return Results.Conflict(new{message="มีหัวข้อนี้ในประเภทการประเมินแล้ว"});
 id=(await db.Set<AssessmentCriterion>().MaxAsync(t=>(int?)t.Id)??0)+1;db.Add(new AssessmentCriterion{Id=id,AssessmentType=input.Type,Name=name,NameMy=input.NameMy?.Trim()??"",DescriptionMy=input.DescriptionMy?.Trim()??"",Description=input.Description?.Trim()??"",MaxScore=input.MaxScore});
 }
 await db.SaveChangesAsync();await tx.CommitAsync();return Results.Ok(new{id});
 });
 }
}

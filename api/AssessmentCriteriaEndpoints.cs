using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;
public class AssessmentCriterion {
 [Key] public int Id {get;set;} public int Version {get;set;} public DateTime? CreatedAt {get;set;} public DateTime? UpdatedAt {get;set;} public string Name {get;set;}="";public string NameMy {get;set;}="";public string DescriptionMy {get;set;}="";
 public string AssessmentType {get;set;}="annual";public string Description {get;set;}=""; public int MaxScore {get;set;}=10;
}
public static class AssessmentCriteriaEndpoints {
 public static void MapAssessmentCriteria(this WebApplication app){
 app.MapGet("/api/assessment-criteria",async(string? type,DocflowDb db)=>Results.Ok(await db.Set<AssessmentCriterion>().AsNoTracking().Where(c=>c.AssessmentType==(type??"annual")).OrderBy(c=>c.Id).ToListAsync())).RequireAuthorization();
 }
}

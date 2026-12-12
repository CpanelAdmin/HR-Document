using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;
public class SupervisorGradeScale {
 [Key] public int Id{get;set;}=1;public int Version{get;set;}=1;
 public decimal A{get;set;}=80;public decimal B{get;set;}=70;public decimal C{get;set;}=60;public decimal D{get;set;}=50;
 public DateTime? CreatedAt{get;set;}public DateTime? UpdatedAt{get;set;}
 public string Letter(decimal percent)=>percent>=A?"A":percent>=B?"B":percent>=C?"C":percent>=D?"D":"F";
}
public record GradeScaleInput(int Version,decimal A,decimal B,decimal C,decimal D);
public static class SupervisorGradeScaleEndpoints{
 public static void MapSupervisorGradeScale(this WebApplication app){
 app.MapGet("/api/supervisor-grade-scale",async(DocflowDb db)=>Results.Ok(await db.Set<SupervisorGradeScale>().AsNoTracking().SingleAsync())).RequireAuthorization("ManageEmployees");
 app.MapPut("/api/supervisor-grade-scale",async(GradeScaleInput input,DocflowDb db)=>{
 if(!(input.A<=100&&input.A>input.B&&input.B>input.C&&input.C>input.D&&input.D>0))return Results.BadRequest(new{message="เกณฑ์ต้องเรียง A > B > C > D และอยู่ระหว่าง 0–100"});
 await using var tx=await db.Database.BeginTransactionAsync();await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(934017)");var row=await db.Set<SupervisorGradeScale>().SingleAsync();if(row.Version!=input.Version)return Results.Conflict(new{message="เกณฑ์เปลี่ยนแล้ว กรุณาโหลดหน้าใหม่"});row.A=input.A;row.B=input.B;row.C=input.C;row.D=input.D;row.Version++;await db.SaveChangesAsync();await tx.CommitAsync();return Results.Ok(row);
 }).RequireAuthorization(p=>p.RequireRole("Admin"));
 }
}

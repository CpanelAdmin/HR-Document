using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

public static class EmploymentEndpoints
{
    public static void MapEmploymentEndpoints(this WebApplication app)
    {
        app.MapGet("/api/employees/{id}/employment-history", async (string id, DocflowDb db) =>
        {
            if (!await db.Users.AnyAsync(u => u.Id == id)) return Results.NotFound();
            return Results.Ok(await db.EmploymentChanges.AsNoTracking().Where(h => h.EmployeeId == id)
                .OrderByDescending(h => h.EffectiveDate).ThenByDescending(h => h.RecordedAt).ToListAsync());
        }).RequireAuthorization("ManageEmployees");

        app.MapPost("/api/employees/{id}/employment-changes", async (string id, EmploymentChangeInput input, ClaimsPrincipal principal, DocflowDb db, UserManager<AppUser> users) =>
        {
            var errors = new List<ValidationResult>();
            if (!Validator.TryValidateObject(input, new ValidationContext(input), errors, true))
                return Results.BadRequest(new { message = string.Join(" · ", errors.Select(e => e.ErrorMessage)) });
            var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(7));
            if (!DateOnly.TryParseExact(input.EffectiveDate, "yyyy-MM-dd", out var effective) || effective > today)
                return Results.BadRequest(new { message = "กรุณาระบุวันที่มีผลไม่เกินวันนี้" });
            if (input.Salary is decimal amount && (amount < 0 || amount > 999999999.99m || decimal.Round(amount, 2) != amount))
                return Results.BadRequest(new { message = "เงินเดือนต้องเป็นจำนวนตั้งแต่ 0 และทศนิยมไม่เกิน 2 ตำแหน่ง" });
            var actor = await users.GetUserAsync(principal);
            if (actor == null) return Results.Unauthorized();
            db.Entry(actor).State = EntityState.Detached;
            await using var transaction = await db.Database.BeginTransactionAsync();
            // Serialize changes for the employee; stale forms cannot overwrite a newer change.
            var employee = await db.Users.FromSqlInterpolated($"SELECT * FROM \"AspNetUsers\" WHERE \"Id\" = {id} FOR UPDATE").SingleOrDefaultAsync();
            if (employee == null) return Results.NotFound();
            if (employee.EmploymentVersion != input.ExpectedVersion)
                return Results.Conflict(new { message = "ข้อมูลพนักงานมีการเปลี่ยนแปลงแล้ว กรุณาเปิดฟอร์มใหม่" });
            var department = input.Department.Trim(); var position = input.Position.Trim();
            if (department != employee.Department && department != "" && !await db.Departments.AnyAsync(d => d.Name == department))
                return Results.BadRequest(new { message = "กรุณาเลือกแผนกจากฐานข้อมูล" });
            if ((employee.Department != department && department == "") || (employee.Position != position && position == ""))
                return Results.BadRequest(new { message = "กรุณาระบุแผนกหรือตำแหน่งใหม่ให้ครบ" });
            if (employee.Salary != null && input.Salary == null)
                return Results.BadRequest(new { message = "กรุณาระบุเงินเดือนใหม่" });
            if (employee.Department == department && employee.Position == position && employee.Salary == input.Salary)
                return Results.BadRequest(new { message = "ยังไม่มีข้อมูลที่เปลี่ยนแปลง" });
            var lastDate = await db.EmploymentChanges.Where(h => h.EmployeeId == id).MaxAsync(h => (DateOnly?)h.EffectiveDate);
            if (lastDate != null && effective < lastDate)
                return Results.BadRequest(new { message = "วันที่มีผลต้องไม่ก่อนรายการล่าสุดในประวัติ" });
            var change = new EmploymentChange {
                EmployeeId = employee.Id, EmployeeCode = employee.EmployeeCode, EmployeeName = employee.FullName,
                OldDepartment = employee.Department, NewDepartment = department,
                OldPosition = employee.Position, NewPosition = position,
                OldSalary = employee.Salary, NewSalary = input.Salary,
                EffectiveDate = effective, Reason = input.Reason.Trim(), RecordedAt = DateTime.UtcNow,
                RecordedById = actor.Id, RecordedByCode = actor.EmployeeCode, RecordedByName = actor.FullName
            };
            employee.Department = department; employee.Position = position; employee.Salary = input.Salary;
            employee.EmploymentVersion++; employee.ConcurrencyStamp = Guid.NewGuid().ToString();
            db.EmploymentChanges.Add(change);
            await db.SaveChangesAsync(); await transaction.CommitAsync();
            return Results.Created($"/api/employees/{id}/employment-history", new { change.Id });
        }).RequireAuthorization("ManageEmployees");
    }
}
public class EmploymentChangeInput
{
    [Required] public int? ExpectedVersion { get; set; }
    [Required(AllowEmptyStrings = true), StringLength(100)] public string Department { get; set; } = "";
    [Required(AllowEmptyStrings = true), StringLength(160)] public string Position { get; set; } = "";
    public decimal? Salary { get; set; }
    [Required] public string EffectiveDate { get; set; } = "";
    [Required(ErrorMessage = "กรุณาระบุเหตุผล"), StringLength(1000)] public string Reason { get; set; } = "";
}
public class EmploymentChange
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string EmployeeId { get; set; } = "";
    public string EmployeeCode { get; set; } = "";
    public string EmployeeName { get; set; } = "";
    public string OldDepartment { get; set; } = "";
    public string NewDepartment { get; set; } = "";
    public string OldPosition { get; set; } = "";
    public string NewPosition { get; set; } = "";
    public decimal? OldSalary { get; set; }
    public decimal? NewSalary { get; set; }
    public DateOnly EffectiveDate { get; set; }
    public string Reason { get; set; } = "";
    public DateTime RecordedAt { get; set; }
    public string RecordedById { get; set; } = "";
    public string RecordedByCode { get; set; } = "";
    public string RecordedByName { get; set; } = "";
}

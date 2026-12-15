using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);
// Visual Studio can use the same gitignored development settings as the CLI.
// Explicit environment/user-secret settings always take precedence.
if (builder.Environment.IsDevelopment())
{
    var localPath = Path.GetFullPath(Path.Combine(builder.Environment.ContentRootPath, "..", ".local", "development.json"));
    if (File.Exists(localPath))
    {
        var local = new ConfigurationBuilder().AddJsonFile(localPath).Build();
        if (string.IsNullOrWhiteSpace(builder.Configuration.GetConnectionString("Docflow")))
        {
            var connection = new Npgsql.NpgsqlConnectionStringBuilder
            {
                Host = "127.0.0.1", Port = 55439, Database = "docflow",
                Username = "docflow", Password = local["DatabasePassword"]
            };
            builder.Configuration["ConnectionStrings:Docflow"] = connection.ConnectionString;
        }
        if (string.IsNullOrWhiteSpace(builder.Configuration["GeminiTranslation:ApiKey"]) && string.IsNullOrWhiteSpace(builder.Configuration["GEMINI_API_KEY"]))
            builder.Configuration["GeminiTranslation:ApiKey"] = local["GeminiApiKey"];
        builder.Configuration["BootstrapAdmin:Email"] ??= local["AdminEmail"];
        builder.Configuration["BootstrapAdmin:Password"] ??= local["AdminPassword"];
    }
}
builder.Services.AddHttpContextAccessor();
builder.Services.AddHostedService<PendingChangeWorker>();
builder.Services.Configure<SecurityStampValidatorOptions>(o => o.ValidationInterval = TimeSpan.Zero);
builder.Services.AddDbContext<DocflowDb>(o => o.UseNpgsql(builder.Configuration.GetConnectionString("Docflow") ?? throw new InvalidOperationException("Configure ConnectionStrings:Docflow or run scripts/start-database.ps1 for local development")));
builder.Services.AddIdentity<AppUser, IdentityRole>(o => { o.User.RequireUniqueEmail = true; o.User.AllowedUserNameCharacters = string.Empty; o.Password.RequiredLength = 1; o.Password.RequireNonAlphanumeric = false; o.Password.RequireDigit = false; o.Password.RequireLowercase = false; o.Password.RequireUppercase = false; o.Password.RequiredUniqueChars = 1; o.Lockout.MaxFailedAccessAttempts = 5; o.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(10); }).AddEntityFrameworkStores<DocflowDb>().AddDefaultTokenProviders();
builder.Services.ConfigureApplicationCookie(o => {
    o.Cookie.Name = "docflow.session"; o.Cookie.HttpOnly = true; o.Cookie.SameSite = SameSiteMode.Strict;
    o.Cookie.SecurePolicy = builder.Environment.IsDevelopment() ? CookieSecurePolicy.SameAsRequest : CookieSecurePolicy.Always;
    o.ExpireTimeSpan = TimeSpan.FromHours(8); o.SlidingExpiration = true;
    o.Events.OnRedirectToLogin = c => { c.Response.StatusCode = 401; return Task.CompletedTask; };
    o.Events.OnRedirectToAccessDenied = c => { c.Response.StatusCode = 403; return Task.CompletedTask; };
});
builder.Services.AddAuthorization(o => o.AddPolicy("ManageEmployees", p => p.RequireRole("Admin", "HR", "EmployeeManager")));
builder.Services.AddRateLimiter(o => { o.RejectionStatusCode = 429; o.AddPolicy("auth", c => RateLimitPartition.GetFixedWindowLimiter(c.Connection.RemoteIpAddress?.ToString() ?? "local", _ => new FixedWindowRateLimiterOptions { PermitLimit = 20, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 })); });
var app = builder.Build();
app.Use(async (c, next) => { c.Response.Headers.CacheControl = "no-store"; c.Response.Headers.XContentTypeOptions = "nosniff";
    // Reject simple cross-origin mutations; no CORS policy is enabled.
    if (c.Request.Method is not ("GET" or "HEAD" or "OPTIONS") && c.Request.Headers["X-Docflow-Request"] != "1") { c.Response.StatusCode = 403; return; } await next(); });
app.MapPendingChanges();
app.MapDocumentReceipts();
app.MapAccessEndpoints();
app.MapReportEndpoints();
app.MapMemos();
app.MapLateness();
app.MapWarningOptions();app.MapPersonalHistory();
app.MapEmployeeAssessments();app.MapProbationStatus();app.MapTranslations();
app.MapAssessmentCriteria();
app.MapScreenAccess();
app.UseRateLimiter(); app.UseAuthentication(); app.Use(ScreenAccess.Apply); app.UseAuthorization();
using (var scope = app.Services.CreateScope()) {
    var db = scope.ServiceProvider.GetRequiredService<DocflowDb>(); await db.Database.EnsureCreatedAsync();
    var roles = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole>>();
    foreach (var role in new[] { "Employee", "Admin", "HR", "EmployeeManager", "CEO" }) if (!await roles.RoleExistsAsync(role)) await roles.CreateAsync(new(role));
    if (!await db.Departments.AnyAsync()) { foreach (var name in new[] { "งานบุคคล", "เทคโนโลยีสารสนเทศ", "งานการเงิน", "งานธุรการ" }) db.Departments.Add(new() { Name = name }); await db.SaveChangesAsync(); }
    var users = scope.ServiceProvider.GetRequiredService<UserManager<AppUser>>(); var email = builder.Configuration["BootstrapAdmin:Email"]; var password = builder.Configuration["BootstrapAdmin:Password"];
    if (!string.IsNullOrWhiteSpace(email) && !string.IsNullOrWhiteSpace(password) && await users.FindByEmailAsync(email) == null) { var admin = new AppUser { UserName = "ADMIN-001", Email = email, FullName = "ผู้ดูแลระบบ", EmployeeCode = "ADMIN-001" }; var result = await users.CreateAsync(admin, password); if (!result.Succeeded) throw new InvalidOperationException("Administrator password validation failed"); await users.AddToRoleAsync(admin, "Admin"); }
    if (args.Contains("--reset-development-admin")) {
        if (!app.Environment.IsDevelopment()) throw new InvalidOperationException("Development only");
        var admin = await users.FindByEmailAsync(email ?? "") ?? throw new InvalidOperationException("Configured administrator not found");
        if (!await users.IsInRoleAsync(admin, "Admin")) throw new InvalidOperationException("Account is not an administrator");
        var resetPassword = builder.Configuration["AdminResetPassword"] ?? throw new InvalidOperationException("Set AdminResetPassword");
        await using var transaction = await db.Database.BeginTransactionAsync();
        admin.EmployeeCode = "ADMIN";
        var rename = await users.SetUserNameAsync(admin, "ADMIN");
        if (!rename.Succeeded) throw new InvalidOperationException("Administrator code is unavailable");
        var reset = await users.ResetPasswordAsync(admin, await users.GeneratePasswordResetTokenAsync(admin), resetPassword);
        if (!reset.Succeeded) throw new InvalidOperationException("Administrator reset failed");
        await users.SetLockoutEndDateAsync(admin, null); await users.ResetAccessFailedCountAsync(admin);
        await transaction.CommitAsync();
        Console.WriteLine("Administrator login updated successfully.");
        return;
    }
}
app.MapGet("/api/health", () => Results.Ok(new { status = "ok" }));
app.MapGet("/api/departments", async (DocflowDb db) => await db.Departments.OrderBy(d => d.Name).ToListAsync());
app.MapGet("/api/lookups/managers", async (string? q, DocflowDb db) => {
    var term = (q ?? "").Trim();
    if (term.Length > 160) return Results.BadRequest(new { message = "คำค้นยาวเกินไป" });
    var names = db.Users.AsNoTracking().Where(u => u.FullName != "").Select(u => u.FullName)
        .Union(db.Users.AsNoTracking().Where(u => u.Manager != "").Select(u => u.Manager));
    if (term.Length > 0) names = names.Where(name => name.Contains(term));
    return Results.Ok(await names.OrderBy(name => name).Take(30).Select(name => new { name }).ToListAsync());
}).RequireAuthorization();
app.MapPost("/api/auth/check-email", async (EmailCheck input, UserManager<AppUser> users) => {
    var email = (input.Email ?? "").Trim();
    if (email.Length > 254 || !new EmailAddressAttribute().IsValid(email)) return Results.BadRequest(new { message = "กรุณากรอกอีเมลให้ถูกต้อง" });
    return Results.Ok(new { available = await users.FindByEmailAsync(email) == null });
}).RequireRateLimiting("auth");
app.MapPost("/api/auth/register", async (Registration input, UserManager<AppUser> users, DocflowDb db) => {
    var errors = Validate(input); if (errors.Count > 0) return Results.BadRequest(new { message = string.Join(" · ", errors) });
    if (input.Department != "" && !await db.Departments.AnyAsync(d => d.Name == input.Department)) return Results.BadRequest(new { message = "กรุณาเลือกแผนกจากรายการ" });
    if (await users.FindByEmailAsync(input.Email.Trim()) != null) return Results.Conflict(new { code = "email_taken", message = "อีเมลนี้ถูกใช้แล้ว กรุณาเข้าสู่ระบบ" });
    var employeeCode = input.EmployeeId.Trim().ToUpperInvariant();
    if (await db.Users.AnyAsync(u => u.EmployeeCode == employeeCode)) return Results.Conflict(new { message = "รหัสพนักงานนี้ถูกใช้แล้ว" });
    input.ResignationDate = null; input.ResignationCompliance = null; input.SocialSecurityStatus = null;
    var user = new AppUser { UserName = employeeCode, Email = input.Email.Trim(), EmployeeCode = employeeCode }; Apply(user, input);
    IdentityResult result;
    try { result = await users.CreateAsync(user, input.Password); }
    catch (DbUpdateException ex) when (ex.InnerException is Npgsql.PostgresException { SqlState: "23505", ConstraintName: "IX_AspNetUsers_EmployeeCode" or "UserNameIndex" }) { return Results.Conflict(new { message = "รหัสพนักงานนี้ถูกใช้แล้ว" }); }
    catch (DbUpdateException ex) when (ex.InnerException is Npgsql.PostgresException { SqlState: "23505", ConstraintName: "EmailIndex" }) { return Results.Conflict(new { code = "email_taken", message = "อีเมลนี้ถูกใช้แล้ว กรุณาเข้าสู่ระบบ" }); } if (!result.Succeeded) {
        if (result.Errors.Any(e => e.Code == "DuplicateUserName")) return Results.Conflict(new { message = "รหัสพนักงานนี้ถูกใช้แล้ว" });
        if (result.Errors.Any(e => e.Code == "DuplicateEmail")) return Results.Conflict(new { code = "email_taken", message = "อีเมลนี้ถูกใช้แล้ว กรุณาเข้าสู่ระบบ" });
        return Results.BadRequest(new { message = "สมัครไม่สำเร็จ กรุณาตรวจอีเมลและรหัสผ่าน" });
    }
    await users.AddToRoleAsync(user, "Employee"); return Results.Created("/api/auth/me", new { message = "สมัครสมาชิกสำเร็จ" });
}).RequireRateLimiting("auth");
app.MapPost("/api/auth/login", async (Login input, UserManager<AppUser> users, SignInManager<AppUser> signIn) => {
    if (string.IsNullOrWhiteSpace(input.EmployeeId) || string.IsNullOrEmpty(input.Password)) return Results.BadRequest(new { message = "กรุณากรอกรหัสพนักงานและรหัสผ่าน" });
    var user = await users.FindByNameAsync(input.EmployeeId.Trim()); if (user == null) return Results.Json(new { message = "รหัสพนักงานหรือรหัสผ่านไม่ถูกต้อง" }, statusCode: 401);
    var result = await signIn.PasswordSignInAsync(user, input.Password, false, true); if (!result.Succeeded) return Results.Json(new { message = result.IsLockedOut ? "เข้าสู่ระบบผิดหลายครั้ง กรุณาลองใหม่ใน 10 นาที" : "รหัสพนักงานหรือรหัสผ่านไม่ถูกต้อง" }, statusCode: 401);
    return Results.Ok(Profile(user, await users.GetRolesAsync(user)));
}).RequireRateLimiting("auth");
app.MapPost("/api/auth/logout", async (SignInManager<AppUser> signIn) => { await signIn.SignOutAsync(); return Results.NoContent(); }).RequireAuthorization();
app.MapGet("/api/auth/me", async (ClaimsPrincipal principal, UserManager<AppUser> users) => { var user = await users.GetUserAsync(principal); return user == null ? Results.Unauthorized() : Results.Ok(Profile(user, await users.GetRolesAsync(user))); }).RequireAuthorization();
app.MapLeaveEndpoints();
app.MapForeignWorkers();
app.MapTrainers();
app.MapTrainingAssessments();
app.MapAssessmentTopicAdmin();app.MapSupervisorGradeScale();
app.MapDocumentCatalog();
app.MapGet("/api/employees", async (DocflowDb db,HttpContext context) => (await db.Users.OrderBy(u => u.FullName).ToListAsync()).Select(u => context.Items.ContainsKey("ScreenLookupOnly") ? (object)new {id=u.Id,employeeId=u.EmployeeCode,name=u.FullName,department=u.Department,position=u.Position,fullNameMy=u.FullNameMy,fullNameEnglish=u.FullNameEnglish,nationality=u.Nationality,probationStatusId=u.ProbationStatusId,roles=Array.Empty<string>()} : Profile(u, []))).RequireAuthorization("ManageEmployees");
app.MapPut("/api/employees/{id}", async (string id, EmployeeInput input, ClaimsPrincipal principal, UserManager<AppUser> users, DocflowDb db) => {
    if (!CanManageEmployees(principal) && principal.FindFirstValue(ClaimTypes.NameIdentifier) != id) return Results.Forbid();
    var errors = Validate(input); if (errors.Count > 0) return Results.BadRequest(new { message = string.Join(" · ", errors) });
    await using var employeeTransaction=await db.Database.BeginTransactionAsync();
    await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtext({id}))");
    var user = await db.Users.FromSqlInterpolated($"SELECT * FROM \"AspNetUsers\" WHERE \"Id\" = {id} FOR UPDATE").SingleOrDefaultAsync(); if (user == null) return Results.NotFound();
    if (input.Department != user.Department && input.Department != "" && !await db.Departments.AnyAsync(d => d.Name == input.Department)) return Results.BadRequest(new { message = "ไม่พบแผนก" });
    var newSalary=input.UpdateSalary?input.Salary:user.Salary;
    if(input.UpdateSalary){
      if(!CanManageEmployees(principal))return Results.Forbid();
      if(newSalary is decimal amount&&(amount<0||amount>999999999.99m||decimal.Round(amount,2)!=amount))return Results.BadRequest(new{message="เงินเดือนต้องเป็นจำนวนตั้งแต่ 0 และทศนิยมไม่เกิน 2 ตำแหน่ง"});
      if(user.Salary!=null&&newSalary==null)return Results.BadRequest(new{message="กรุณาระบุเงินเดือน"});
    }
    input.Department=input.Department.Trim();input.Position=input.Position.Trim();
    if(user.Department!=input.Department||user.Position!=input.Position||user.Salary!=newSalary){
      if(!CanManageEmployees(principal))return Results.Forbid();
      if(input.ExpectedEmploymentVersion!=user.EmploymentVersion)return Results.Conflict(new{message="ข้อมูลการทำงานเปลี่ยนแล้ว กรุณาโหลดใหม่"});
      if(user.Department!=input.Department&&string.IsNullOrWhiteSpace(input.Department))return Results.BadRequest(new{message="กรุณาเลือกแผนก"});
      if(user.Position!=input.Position&&string.IsNullOrWhiteSpace(input.Position))return Results.BadRequest(new{message="กรุณาระบุตำแหน่ง"});
      if(user.Position!=input.Position&&await db.Set<ForeignWorkerProfile>().AnyAsync(p=>p.EmployeeId==id&&p.WorkerType!="thai")){
        var positions=ForeignWorkerEndpoints.ParsePositions(input.Position);if(positions.Length==0||positions.Length>10)return Results.BadRequest(new{message="กรุณาเลือกตำแหน่ง 1–10 รายการ"});input.Position=string.Join(" · ",positions);
      }
      var recorder=await db.Users.FirstAsync(u=>u.Id==principal.FindFirstValue(ClaimTypes.NameIdentifier));
      db.EmploymentChanges.Add(new(){EmployeeId=user.Id,EmployeeCode=user.EmployeeCode,EmployeeName=user.FullName,OldDepartment=user.Department,NewDepartment=input.Department,OldPosition=user.Position,NewPosition=input.Position,OldSalary=user.Salary,NewSalary=newSalary,EffectiveDate=DateOnly.FromDateTime(DateTime.UtcNow.AddHours(7)),Reason="เปลี่ยนข้อมูลการทำงานจากข้อมูลพนักงาน",RecordedAt=DateTime.UtcNow,RecordedById=recorder.Id,RecordedByCode=recorder.EmployeeCode,RecordedByName=recorder.FullName});user.EmploymentVersion++;
    }
    if(input.SocialSecurityStatus != null && input.SocialSecurityStatus != user.SocialSecurityStatus && !CanManageEmployees(principal)) return Results.Forbid();
    if(input.ResignationCompliance != null && input.ResignationCompliance != user.ResignationCompliance && !CanManageEmployees(principal)) return Results.Forbid();
    if(input.ResignationDate != null && input.ResignationDate != user.ResignationDate && !CanManageEmployees(principal)) return Results.Forbid();
    user.Salary=newSalary;
    Apply(user, input); var updated = await users.UpdateAsync(user); if (!updated.Succeeded) return Results.Conflict(new { message = "บันทึกไม่สำเร็จ กรุณาโหลดข้อมูลใหม่" }); await employeeTransaction.CommitAsync(); return Results.Ok(Profile(user, await users.GetRolesAsync(user)));
}).RequireAuthorization();
app.MapGet("/api/templates", async (DocflowDb db, ClaimsPrincipal principal) => await db.Templates.Where(t => (principal.IsInRole("Admin") || t.AvailableToEmployees) && (t.ChangeType == "general" || principal.IsInRole("Admin") || principal.IsInRole("HR") || principal.IsInRole("EmployeeManager"))).Select(t => new { t.Id, t.Title, t.Department, t.Category, t.Kind, t.Mappings, t.ChangeType, t.AvailableToEmployees }).ToListAsync()).RequireAuthorization();
app.MapGet("/api/templates/{id}/file", async (Guid id, DocflowDb db, ClaimsPrincipal principal) => { var t = await db.Templates.FindAsync(id); if (t == null) return Results.NotFound(); if (!principal.IsInRole("Admin") && !t.AvailableToEmployees) return Results.Forbid(); if (t.ChangeType != "general" && !CanManageEmployees(principal)) return Results.Forbid(); return Results.File(t.Data, t.Kind == "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document", t.Title + "." + t.Kind); }).RequireAuthorization();
app.MapPost("/api/templates", async (TemplateInput input, DocflowDb db) => {
    if (string.IsNullOrWhiteSpace(input.Title) || input.Title.Length > 180 || input.Kind is not ("docx" or "pdf") || string.IsNullOrWhiteSpace(input.Department) || string.IsNullOrWhiteSpace(input.Category)) return Results.BadRequest(new { message = "กรุณาระบุชื่อ แผนก หมวดหมู่ และไฟล์ Word/PDF" });
    var mappingError = DocumentDraftEndpoints.ValidateMappings(input.ChangeType, input.Mappings); if (mappingError != null) return Results.BadRequest(new { message = mappingError });
    byte[] data; try { data = Convert.FromBase64String(input.Data); } catch { return Results.BadRequest(new { message = "ไฟล์ไม่ถูกต้อง" }); } if (data.Length == 0 || data.Length > 10 * 1024 * 1024) return Results.BadRequest(new { message = "ไฟล์ต้องไม่เกิน 10 MB" });
    var t = new DocumentTemplate { Title = input.Title.Trim(), Department = input.Department, Category = input.Category.Trim(), Kind = input.Kind, Mappings = input.Mappings, ChangeType = input.ChangeType, AvailableToEmployees = input.AvailableToEmployees, Data = data }; db.Templates.Add(t); await db.SaveChangesAsync(); return Results.Created($"/api/templates/{t.Id}", new { t.Id });
}).RequireAuthorization(p => p.RequireRole("Admin"));
app.MapEmploymentEndpoints();
app.MapDocumentDraftEndpoints();
app.MapDocumentTrackingEndpoints();
app.MapDocumentRequests();
app.MapAccountRecoveryEndpoints();
app.MapGet("/api/employees/{id}/activity", async (string id, DocflowDb db) => {
    if (!await db.Users.AnyAsync(u => u.Id == id)) return Results.NotFound();
    return Results.Ok(await db.Set<AuditRecord>().AsNoTracking().Where(a => (a.EntityType == "AppUser" || a.EntityType == "ForeignWorkerProfile") && a.EntityId == id).OrderByDescending(a => a.RecordedAt).ToListAsync());
}).RequireAuthorization("ManageEmployees");
if(args.Contains("--seed-foreign-workers")){if(!app.Environment.IsDevelopment())throw new InvalidOperationException("Development only");using var seedScope=app.Services.CreateScope();await ForeignWorkerDemo.Seed(seedScope.ServiceProvider);return;}
app.Run();
static bool CanManageEmployees(ClaimsPrincipal principal) => principal.IsInRole("Admin") || principal.IsInRole("HR") || principal.IsInRole("EmployeeManager");
static List<string> Validate(object value) { var errors = new List<ValidationResult>(); Validator.TryValidateObject(value, new ValidationContext(value), errors, true); return errors.Select(e => e.ErrorMessage ?? "ข้อมูลไม่ถูกต้อง").ToList(); }
static void Apply(AppUser u, EmployeeInput i) { u.FullName = i.Name.Trim(); u.Nick = i.Nick.Trim(); u.Department = i.Department; u.Position = i.Position.Trim(); u.PhoneNumber = i.Phone.Trim(); u.Address = i.Address.Trim(); u.StartDate = i.Start; u.BirthDate = i.Birth; u.Manager = i.Manager.Trim(); u.Education = i.Education.Trim(); u.Emergency = i.Emergency.Trim(); PersonalProfile.Apply(u, i); }
static object Profile(AppUser u, IList<string> roles) => new { id = u.Id, employeeId = u.EmployeeCode, name = u.FullName,fullNameMy=u.FullNameMy, nick = u.Nick, email = u.Email, department = u.Department, position = u.Position, probationStatusId=u.ProbationStatusId,probationVersion=u.ProbationVersion,positionDisplay=u.Position+(u.ProbationStatusId==ProbationStatusEndpoints.Pending?" (ยังไม่ผ่านโปร)":""), phone = u.PhoneNumber ?? "", address = u.Address, start = u.StartDate, resignationDate = u.ResignationDate, resignationCompliance = u.ResignationCompliance, socialSecurityStatus = u.SocialSecurityStatus, birth = u.BirthDate, manager = u.Manager, education = u.Education, emergency = u.Emergency, salary = u.Salary, employmentVersion = u.EmploymentVersion, title = u.Title, fullNameEnglish = u.FullNameEnglish, gender = u.Gender, nationality = u.Nationality, ethnicity = u.Ethnicity, religion = u.Religion, nationalId = u.NationalId, taxId = u.TaxId, maritalStatus = u.MaritalStatus, domicile = u.Domicile, motorcycleLicenseNumber = u.MotorcycleLicenseNumber, motorcycleLicenseExpiry = u.MotorcycleLicenseExpiry, carLicenseNumber = u.CarLicenseNumber, carLicenseExpiry = u.CarLicenseExpiry, medicalConditions = u.MedicalConditions, childrenCount = u.ChildrenCount, age = PersonalProfile.Age(u.BirthDate), createdAt = u.CreatedAt, updatedAt = u.UpdatedAt, roles };
public partial class AppUser : IdentityUser { public DateTime? CreatedAt { get; set; } public DateTime? UpdatedAt { get; set; } public decimal? Salary { get; set; } public int EmploymentVersion { get; set; } public string EmployeeCode { get; set; } = ""; public string FullName { get; set; } = ""; public string Nick { get; set; } = ""; public string Department { get; set; } = ""; public string Position { get; set; } = ""; public string Address { get; set; } = ""; public string StartDate { get; set; } = ""; public string BirthDate { get; set; } = ""; public string Manager { get; set; } = ""; public string Education { get; set; } = ""; public string Emergency { get; set; } = ""; }
public class Department { public int Id { get; set; } public string Name { get; set; } = ""; }
public class DocumentTemplate { public string ChangeType { get; set; } = "general"; public Guid Id { get; set; } = Guid.NewGuid(); public string Title { get; set; } = ""; public string Department { get; set; } = ""; public string Category { get; set; } = ""; public string Kind { get; set; } = ""; public string Mappings { get; set; } = "[]"; public bool AvailableToEmployees { get; set; } public byte[] Data { get; set; } = []; }
public partial class DocflowDb(DbContextOptions<DocflowDb> options, IHttpContextAccessor http) : IdentityDbContext<AppUser>(options) { public DbSet<Department> Departments => Set<Department>(); public DbSet<DocumentTemplate> Templates => Set<DocumentTemplate>();
    public DbSet<EmploymentChange> EmploymentChanges => Set<EmploymentChange>();
    protected override void OnModelCreating(ModelBuilder model) {
        base.OnModelCreating(model);
        model.Entity<MemoRecord>().HasOne<AppUser>().WithMany().HasForeignKey(m=>m.EmployeeId).OnDelete(DeleteBehavior.Restrict);
        model.Entity<MemoRecord>().HasOne<MemoTopic>().WithMany().HasForeignKey(m=>m.TopicId).OnDelete(DeleteBehavior.Restrict);
        model.Entity<MemoRecord>().HasIndex(m=>new{m.EmployeeId,m.Date});
        model.Entity<TrainerAssignment>().HasOne<AppUser>().WithMany().HasForeignKey(p=>p.TrainerId).OnDelete(DeleteBehavior.Restrict);
        model.Entity<TrainerAssignment>().HasOne<AppUser>().WithMany().HasForeignKey(p=>p.TraineeId).OnDelete(DeleteBehavior.Restrict);
        model.Entity<AssessmentCriterion>();
        model.Entity<AssessmentMaster>();model.Entity<SupervisorGradeScale>();
        model.Entity<EmployeeAssessment>().HasOne<AppUser>().WithMany().HasForeignKey(x=>x.EmployeeId).OnDelete(DeleteBehavior.Restrict);
        model.Entity<TranslationEntry>().HasIndex(x=>new{x.Scope,x.Source}).IsUnique();
        model.Entity<ProbationStatus>();
        model.Entity<AppUser>().HasOne<ProbationStatus>().WithMany().HasForeignKey(x=>x.ProbationStatusId).OnDelete(DeleteBehavior.Restrict);
        model.Entity<EmployeeAssessment>().HasIndex(x=>new{x.EmployeeId,x.AssessmentType,x.StartDate,x.EndDate}).IsUnique();
        model.Entity<WarningOption>();model.Entity<UserScreenAccess>();
        model.Entity<MonthlyLatenessImport>();
        model.Entity<MonthlyLateness>().HasOne<AppUser>().WithMany().HasForeignKey(x=>x.EmployeeId).OnDelete(DeleteBehavior.Restrict);
        model.Entity<MonthlyLateness>().HasOne<MonthlyLatenessImport>().WithMany().HasForeignKey(x=>x.Month).OnDelete(DeleteBehavior.Restrict);
        model.Entity<MonthlyLateness>().HasIndex(x=>new{x.Month,x.EmployeeId}).IsUnique();
        model.Entity<TrainingAssessment>().HasOne<TrainerAssignment>().WithMany().HasForeignKey(p=>p.AssignmentId).OnDelete(DeleteBehavior.Restrict);
        model.Entity<TrainingAssessment>().HasOne<AppUser>().WithMany().HasForeignKey(p=>p.EmployeeId).OnDelete(DeleteBehavior.Restrict);
        model.Entity<TrainingAssessment>().HasIndex(p=>new{p.AssignmentId,p.Period}).IsUnique();
        model.Entity<TrainerAssignment>().HasIndex(p=>new{p.TrainerId,p.TraineeId,p.StartDate}).IsUnique();
        model.Entity<DocumentCatalog>().HasOne<DocumentTemplate>().WithMany().HasForeignKey(c=>c.TemplateId).OnDelete(DeleteBehavior.Restrict);
        model.Entity<ForeignWorkerProfile>().HasOne<AppUser>().WithMany().HasForeignKey(p=>p.EmployeeId).OnDelete(DeleteBehavior.Restrict);
        model.Entity<LeaveAttachment>().HasOne<LeaveRecord>().WithMany().HasForeignKey(f=>f.LeaveRecordId).OnDelete(DeleteBehavior.Restrict);
        model.Entity<LeaveRecord>().HasOne<AppUser>().WithMany().HasForeignKey(r=>r.EmployeeId).OnDelete(DeleteBehavior.Restrict);
        model.Entity<LeaveRecord>().HasMany(r=>r.Days).WithOne().HasForeignKey(d=>d.LeaveRecordId).OnDelete(DeleteBehavior.Restrict);
        model.Entity<LeaveDay>().HasIndex(d=>new{d.LeaveRecordId,d.Date}).IsUnique();
        model.Entity<AuditRecord>();
        model.Entity<DocumentReceiptEvent>().HasOne<IssuedDocument>().WithMany().HasForeignKey(e=>e.DocumentId).OnDelete(DeleteBehavior.Restrict);
        model.Entity<IssuedDocument>().HasOne<DocumentDraft>().WithMany().HasForeignKey(d=>d.ChangeRequestId).OnDelete(DeleteBehavior.Restrict);
        model.Entity<IssuedDocument>().HasIndex(d=>new{d.ChangeRequestId,d.TemplateId}).IsUnique();
        model.Entity<IssuedDocument>().HasOne<DocumentCatalog>().WithMany().HasForeignKey(d=>d.CatalogId).OnDelete(DeleteBehavior.Restrict);
        model.Entity<IssuedDocument>().HasIndex(d=>d.Number).IsUnique();
        model.Entity<IssuedDocument>().HasIndex(d=>d.EmployeeKey);
        model.Entity<IssuedDocument>().HasOne<AppUser>().WithMany().HasForeignKey(d=>d.EmployeeKey).OnDelete(DeleteBehavior.Restrict);
        model.Entity<IssuedDocument>().HasMany(d=>d.Files).WithOne().HasForeignKey(f=>f.DocumentId).OnDelete(DeleteBehavior.Restrict);
        model.Entity<DocumentPrintEvent>().HasOne<IssuedDocument>().WithMany().HasForeignKey(e=>e.DocumentId).OnDelete(DeleteBehavior.Restrict);

        model.Entity<DocumentDraft>().HasOne<AppUser>().WithMany().HasForeignKey(d => d.EmployeeId).OnDelete(DeleteBehavior.Restrict);
        model.Entity<DocumentDraft>().HasIndex(d => d.CreatedBy);
        model.Entity<AccountRecoveryRequest>().HasIndex(x => new { x.UserId, x.CreatedAt });
        model.Entity<AccountRecoveryRequest>().HasOne<AppUser>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
        foreach (var entity in model.Model.GetEntityTypes().ToList()) {
            if (!new[] { "AspNetUsers", "AspNetRoles", "AspNetRoleClaims", "AspNetUserClaims", "AspNetUserLogins", "AspNetUserRoles", "AspNetUserTokens", "Departments", "Templates", "EmploymentChanges" }.Contains(entity.GetTableName())) continue;
            model.Entity(entity.ClrType).Property<DateTime?>("CreatedAt");
            model.Entity(entity.ClrType).Property<DateTime?>("UpdatedAt");
        }
        model.Entity<AuditRecord>().HasIndex(a => new { a.EntityType, a.EntityId, a.RecordedAt });
        model.Entity<AppUser>().HasIndex(u => u.EmployeeCode).IsUnique();
        model.Entity<AppUser>().HasIndex(u => u.NormalizedEmail).HasDatabaseName("EmailIndex").IsUnique();
        model.Entity<AppUser>().Property(u => u.Salary).HasPrecision(18, 2);
        model.Entity<EmploymentChange>().Property(h => h.OldSalary).HasPrecision(18, 2);
        model.Entity<EmploymentChange>().Property(h => h.NewSalary).HasPrecision(18, 2);
        model.Entity<EmploymentChange>().HasOne<AppUser>().WithMany().HasForeignKey(h => h.EmployeeId).OnDelete(DeleteBehavior.Restrict);
        model.Entity<EmploymentChange>().HasIndex(h => new { h.EmployeeId, h.EffectiveDate });
    }
}
public partial class EmployeeInput : IValidatableObject {
    public int? ExpectedEmploymentVersion { get; set; }
    public decimal? Salary { get; set; }
    public bool UpdateSalary { get; set; }
    [StringLength(160)] public string Name { get; set; } = "";
    [StringLength(80)] public string Nick { get; set; } = "";
    [StringLength(100)] public string Department { get; set; } = "";
    [StringLength(160)] public string Position { get; set; } = "";
    [StringLength(30)] public string Phone { get; set; } = "";
    [StringLength(1000)] public string Address { get; set; } = "";
    [RegularExpression(@"^$|^\d{4}-\d{2}-\d{2}$")] public string Start { get; set; } = "";
    [RegularExpression(@"^$|^\d{4}-\d{2}-\d{2}$")] public string Birth { get; set; } = "";
    [StringLength(160)] public string Manager { get; set; } = "";
    [StringLength(200)] public string Education { get; set; } = "";
    [StringLength(300)] public string Emergency { get; set; } = "";
}
public class Registration : EmployeeInput { [Required(ErrorMessage = "กรุณากรอกรหัสพนักงาน"), StringLength(50)] public string EmployeeId { get; set; } = ""; [Required, EmailAddress, StringLength(254)] public string Email { get; set; } = ""; [Required, StringLength(128)] public string Password { get; set; } = ""; }
public record Login(string? EmployeeId, string? Password);
public record TemplateInput(string Title, string Department, string Category, string Kind, string Mappings, bool AvailableToEmployees, string Data, string ChangeType = "general");


public record EmailCheck(string? Email);


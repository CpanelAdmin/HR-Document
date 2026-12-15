using System.Security.Claims;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;

public class AuditRecord {
    public Guid Id { get; set; } = Guid.NewGuid();
    public string EntityType { get; set; } = "";
    public string EntityId { get; set; } = "";
    public string Action { get; set; } = "";
    public DateTime RecordedAt { get; set; }
    public string? ActorId { get; set; }
    public string ActorName { get; set; } = "";
    public string Changes { get; set; } = "[]";
}
public partial class DocflowDb {
    // Never copy passwords, tokens, security stamps or binary files to history.
    private static readonly Dictionary<Type, string[]> AuditFields = new() {
        [typeof(UserScreenAccess)] = ["GrantsJson","Version"],
        [typeof(WarningOption)] = ["Kind","Code","Name","Description","ScoreKind","Version"],
        [typeof(SupervisorGradeScale)] = ["A","B","C","D","Version"],
        [typeof(TrainingAssessment)] = ["NotesThai","NotesTranslatedSource","NotesTranslatedAt","NotesTranslatedBy","GradeSummaryJson","GradeCriteriaJson","GradeItemsJson","CriteriaJson","TopicScoresJson","AssignmentId","Period","Scores","ExamPercent","Notes","RecordedBy","Grade","GradeEmployeeId","GradeDate","GradeNotes","GradeRecordedBy","TrainerSavedAt","GradeSavedAt"],
        [typeof(AssessmentMaster)] = ["RulesJson","Version","Configured"],
        [typeof(EmployeeAssessment)] = ["AssessmentType","EmployeeId","StartDate","EndDate","RuleVersion","SnapshotJson"],
        [typeof(AssessmentCriterion)] = ["NameMy","DescriptionMy","Name","Description","MaxScore","AssessmentType"],
        [typeof(MemoTopic)] = ["NameMy","DescriptionMy","Name"],
        [typeof(MemoRecord)] = ["EmployeeId","Date","Kind","TopicId","Details","Department"],
        [typeof(TranslationEntry)] = ["Scope","Source","Myanmar","Version"],
        [typeof(AppUser)] = ["FullNameMy","ProbationStatusId","EmployeeCode","FullName","Nick","Email","PhoneNumber","Department","Position","Salary","Address","StartDate","ResignationDate","ResignationCompliance","SocialSecurityStatus","BirthDate","Manager","Education","Emergency","Title","FullNameEnglish","Gender","Nationality","Ethnicity","Religion","NationalId","TaxId","MaritalStatus","Domicile","MotorcycleLicenseNumber","MotorcycleLicenseExpiry","CarLicenseNumber","CarLicenseExpiry","MedicalConditions","ChildrenCount"],
        [typeof(TrainerAssignment)] = ["TrainerId","TraineeId","StartDate","EndDate"],
        [typeof(ForeignWorkerProfile)] = ["WorkerType","IsTrainer","Positions", .. ForeignWorkerEndpoints.FieldNames],
        [typeof(DocumentCatalog)] = ["Code","Title","Category","Source","Audience","Workflow","Required","Active","TemplateId"],
        [typeof(Department)] = ["Name"],
        [typeof(DocumentTemplate)] = ["Title","Department","Category","Kind","Mappings","ChangeType","AvailableToEmployees"],
        [typeof(EmploymentChange)] = ["EmployeeId","EmployeeCode","OldDepartment","NewDepartment","OldPosition","NewPosition","OldSalary","NewSalary","EffectiveDate","Reason"]
    };
    public override async Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken cancellationToken = default) {
        ChangeTracker.DetectChanges();
        // Keep multi-position profiles consistent when a position changes through employment documents too.
        foreach(var changedUser in ChangeTracker.Entries<AppUser>().Where(e=>e.State==EntityState.Modified&&e.Property(u=>u.Position).IsModified).ToList()){
            var profile=await Set<ForeignWorkerProfile>().FirstOrDefaultAsync(p=>p.EmployeeId==changedUser.Entity.Id,cancellationToken);
            if(profile!=null&&profile.WorkerType!="thai"){
                var positions=ForeignWorkerEndpoints.ParsePositions(changedUser.Entity.Position);
                if(!profile.Positions.SequenceEqual(positions)){profile.Positions=positions;profile.IsTrainer=ForeignWorkerEndpoints.HasTrainer(positions);profile.Version++;}
            }
        }
        ChangeTracker.DetectChanges();
        var now = DateTime.UtcNow;
        var entries = ChangeTracker.Entries().Where(e => e.Entity is not AuditRecord && e.State is EntityState.Added or EntityState.Modified or EntityState.Deleted).ToList();
        var pending = new List<(Microsoft.EntityFrameworkCore.ChangeTracking.EntityEntry Entry, AuditRecord Record)>();
        var actorId = http.HttpContext?.User.FindFirstValue(ClaimTypes.NameIdentifier);
        var actorName = actorId == null ? (http.HttpContext == null ? "ระบบ" : "ผู้สมัครสมาชิก") : await Users.AsNoTracking().Where(u => u.Id == actorId).Select(u => u.FullName + " · " + u.EmployeeCode).FirstOrDefaultAsync(cancellationToken) ?? actorId;
        foreach (var entry in entries) {
            var state = entry.State;
            if (state == EntityState.Added) entry.Property("CreatedAt").CurrentValue = now;
            if (state is EntityState.Added or EntityState.Modified) entry.Property("UpdatedAt").CurrentValue = now;
            if (state == EntityState.Modified) entry.Property("CreatedAt").IsModified = false;
            if (!AuditFields.TryGetValue(entry.Entity.GetType(), out var fields)) continue;
            var changes = fields.Select(name => entry.Property(name)).Where(p => state != EntityState.Modified || !Equals(p.OriginalValue, p.CurrentValue)).Select(p => new {
                field = p.Metadata.Name, oldValue = state == EntityState.Added ? null : p.OriginalValue, newValue = state == EntityState.Deleted ? null : p.CurrentValue
            }).ToList();
            if (changes.Count == 0) continue;
            pending.Add((entry, new AuditRecord { EntityType = entry.Entity.GetType().Name, Action = state == EntityState.Added ? "create" : state == EntityState.Deleted ? "delete" : "update", RecordedAt = now, ActorId = actorId, ActorName = actorName, Changes = JsonSerializer.Serialize(changes) }));
        }
        await using var transaction = Database.CurrentTransaction == null ? await Database.BeginTransactionAsync(cancellationToken) : null;
        try {
            var count = await base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken);
            // Save audit entries separately only after obtaining generated database keys.
            if (!acceptAllChangesOnSuccess && pending.Count > 0) ChangeTracker.AcceptAllChanges();
            foreach (var (entry, record) in pending) {
                record.EntityId = string.Join("/", entry.Metadata.FindPrimaryKey()!.Properties.Select(p => entry.Property(p.Name).CurrentValue));
                Set<AuditRecord>().Add(record);
            }
            if (pending.Count > 0) await base.SaveChangesAsync(true, cancellationToken);
            if (transaction != null) await transaction.CommitAsync(cancellationToken);
            return count;
        } catch { if (transaction != null) await transaction.RollbackAsync(cancellationToken); throw; }
    }
}

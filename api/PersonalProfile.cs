using System.ComponentModel.DataAnnotations;
public partial class AppUser {
 public string FullNameMy {get;set;}="";
 public string SocialSecurityStatus { get; set; } = "";
 public string ResignationCompliance { get; set; } = "";
 public string ResignationDate { get; set; } = "";
 public string Title { get; set; } = "";
 public string FullNameEnglish { get; set; } = "";
 public string Gender { get; set; } = "";
 public string Nationality { get; set; } = "";
 public string Ethnicity { get; set; } = "";
 public string Religion { get; set; } = "";
 public string NationalId { get; set; } = "";
 public string TaxId { get; set; } = "";
 public string MaritalStatus { get; set; } = "";
 public string Domicile { get; set; } = "";
 public string MotorcycleLicenseNumber { get; set; } = "";
 public string MotorcycleLicenseExpiry { get; set; } = "";
 public string CarLicenseNumber { get; set; } = "";
 public string CarLicenseExpiry { get; set; } = "";
 public string MedicalConditions { get; set; } = "";
 public int? ChildrenCount { get; set; }
}
public partial class EmployeeInput {
 [StringLength(160)] public string? FullNameMy {get;set;}
 [RegularExpression("^$|^(insured|uninsured)$")] public string? SocialSecurityStatus { get; set; }
 [RegularExpression("^$|^(compliant|noncompliant)$")] public string? ResignationCompliance { get; set; }
 [StringLength(10)] public string? ResignationDate { get; set; }
 [StringLength(60)] public string? Title { get; set; }
 [StringLength(160)] public string? FullNameEnglish { get; set; }
 [StringLength(30)] public string? Gender { get; set; }
 [StringLength(100)] public string? Nationality { get; set; }
 [StringLength(100)] public string? Ethnicity { get; set; }
 [StringLength(100)] public string? Religion { get; set; }
 [StringLength(13)] public string? NationalId { get; set; }
 [StringLength(13)] public string? TaxId { get; set; }
 [StringLength(40)] public string? MaritalStatus { get; set; }
 [StringLength(1000)] public string? Domicile { get; set; }
 [StringLength(50)] public string? MotorcycleLicenseNumber { get; set; }
 [StringLength(10)] public string? MotorcycleLicenseExpiry { get; set; }
 [StringLength(50)] public string? CarLicenseNumber { get; set; }
 [StringLength(10)] public string? CarLicenseExpiry { get; set; }
 [StringLength(2000)] public string? MedicalConditions { get; set; }
 [Range(0,100,ErrorMessage="จำนวนบุตรต้องเป็นจำนวนเต็มตั้งแต่ 0 ถึง 100")] public int? ChildrenCount { get; set; }
 public IEnumerable<ValidationResult> Validate(ValidationContext context) {
  var today=DateOnly.FromDateTime(DateTime.UtcNow.AddHours(7));
  foreach(var field in new[]{(nameof(ResignationDate),ResignationDate),(nameof(Birth),Birth),(nameof(MotorcycleLicenseExpiry),MotorcycleLicenseExpiry),(nameof(CarLicenseExpiry),CarLicenseExpiry)}) {
   if(!string.IsNullOrEmpty(field.Item2)&&(!DateOnly.TryParseExact(field.Item2,"yyyy-MM-dd",out var date)||(field.Item1==nameof(Birth)&&date>today)))yield return new ValidationResult("กรุณาระบุวันที่ให้ถูกต้อง และวันเกิดต้องไม่อยู่ในอนาคต",new[]{field.Item1});
  }
  if(DateOnly.TryParseExact(ResignationDate,"yyyy-MM-dd",out var resignation)&&DateOnly.TryParseExact(Start,"yyyy-MM-dd",out var start)&&resignation<start)yield return new ValidationResult("วันที่ลาออกต้องไม่ก่อนวันเริ่มงาน",new[]{nameof(ResignationDate)});
  foreach(var field in new[]{(nameof(NationalId),NationalId),(nameof(TaxId),TaxId)})if(!string.IsNullOrEmpty(field.Item2)&&(field.Item2.Length!=13||!field.Item2.All(char.IsAsciiDigit)))yield return new ValidationResult("เลขบัตรประชาชนและเลขผู้เสียภาษีต้องเป็นตัวเลข 13 หลัก",new[]{field.Item1});
 }
}
public static class PersonalProfile {
 public static int? Age(string birth) {
  if(!DateOnly.TryParseExact(birth,"yyyy-MM-dd",out var date))return null;
  var today=DateOnly.FromDateTime(DateTime.UtcNow.AddHours(7));if(date>today)return null;
  var age=today.Year-date.Year;if(date>today.AddYears(-age))age--;return age;
 }
 public static void Apply(AppUser u,EmployeeInput i) {
  if(i.SocialSecurityStatus!=null)u.SocialSecurityStatus=i.SocialSecurityStatus;
  if(i.ResignationCompliance!=null)u.ResignationCompliance=i.ResignationCompliance;
  if(i.ResignationDate!=null)u.ResignationDate=i.ResignationDate;
  if(i.Title!=null)u.Title=i.Title.Trim();
  if(i.FullNameMy!=null)u.FullNameMy=i.FullNameMy.Trim();
  if(i.FullNameEnglish!=null)u.FullNameEnglish=i.FullNameEnglish.Trim();
  if(i.Gender!=null)u.Gender=i.Gender.Trim();
  if(i.Nationality!=null)u.Nationality=i.Nationality.Trim();
  if(i.Ethnicity!=null)u.Ethnicity=i.Ethnicity.Trim();
  if(i.Religion!=null)u.Religion=i.Religion.Trim();
  if(i.NationalId!=null)u.NationalId=i.NationalId.Trim();
  if(i.TaxId!=null)u.TaxId=i.TaxId.Trim();
  if(i.MaritalStatus!=null)u.MaritalStatus=i.MaritalStatus.Trim();
  if(i.Domicile!=null)u.Domicile=i.Domicile.Trim();
  if(i.MotorcycleLicenseNumber!=null)u.MotorcycleLicenseNumber=i.MotorcycleLicenseNumber.Trim();
  if(i.MotorcycleLicenseExpiry!=null)u.MotorcycleLicenseExpiry=i.MotorcycleLicenseExpiry.Trim();
  if(i.CarLicenseNumber!=null)u.CarLicenseNumber=i.CarLicenseNumber.Trim();
  if(i.CarLicenseExpiry!=null)u.CarLicenseExpiry=i.CarLicenseExpiry.Trim();
  if(i.MedicalConditions!=null)u.MedicalConditions=i.MedicalConditions.Trim();
  u.ChildrenCount=i.ChildrenCount;
 }
}

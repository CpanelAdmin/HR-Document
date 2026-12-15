// Canonical leave categories. Legacy values remain accepted for existing records.
public static class LeaveDefinitions {
 public static readonly string[] Current=["ขาดงาน","ลาป่วย","ลากิจ","พักร้อน","ลาบวช","หยุดไม่จ่ายค่าจ้าง"];
 public static readonly string[] Legacy=["ลาพักร้อน","ลาอื่น ๆ"];
 public static readonly string[] All=[..Current,..Legacy];
 public static bool IsValid(string value)=>All.Contains(value);
}

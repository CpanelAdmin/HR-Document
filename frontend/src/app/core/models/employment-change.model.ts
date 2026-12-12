export interface EmploymentChange {
 id:string;employeeId:string;employeeCode:string;employeeName:string;
 oldDepartment:string;newDepartment:string;oldPosition:string;newPosition:string;
 oldSalary:number|null;newSalary:number|null;effectiveDate:string;reason:string;
 recordedAt:string;recordedById:string;recordedByCode:string;recordedByName:string;
}

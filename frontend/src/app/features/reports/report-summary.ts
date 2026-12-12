export interface ReportEmployee{id:string;code:string;name:string;department:string;startDate?:string;resignationDate?:string;resignationCompliance?:string;socialSecurityStatus?:string}
export interface ReportRow{id:string;employeeId:string;date:string;reason:string;types:string[];leaveDays?:number}
export const reportColumns=[{key:'positive',label:'Memo Positive',tone:'positive'},{key:'negative',label:'Memo Negative',tone:'negative'},{key:'warning',label:'ใบเตือน',tone:'warning'},{key:'leave',label:'ลา (ครั้ง)',tone:''},{key:'leaveDays',label:'ลา (วัน)',tone:''},{key:'department',label:'ย้ายแผนก',tone:''},{key:'position',label:'ปรับตำแหน่ง',tone:''},{key:'salary',label:'ปรับเงินเดือน',tone:''}] as const;
export type Metric=typeof reportColumns[number]['key'];
export function summarize(employee:ReportEmployee,records:ReportRow[],fullData:boolean,availableMetrics:string[]=[]){
 const unique=[...new Map(records.filter(r=>r.employeeId===employee.id).map(r=>[r.id,r])).values()];
 const values={} as Record<Metric,number|null>;
 for(const c of reportColumns){values[c.key]=!fullData&&!availableMetrics.includes(c.key)&&['positive','negative','warning','leave','leaveDays'].includes(c.key)?null:c.key==='leaveDays'?unique.filter(r=>r.types.includes('leave')).reduce((sum,r)=>sum+(r.leaveDays||0),0):unique.filter(r=>r.types.includes(c.key)).length;}
 return {...employee,values};
}

import { TRACKING_SAMPLE_FILES } from './tracking-sample-files';
import { Injectable, OnDestroy } from '@angular/core';
export interface ReturnedFile {name:string;url:string;addedAt:string}
export interface TrackedDocument {id:string;employeeId:string;name:string;department:string;title:string;category:string;printedAt:string;status:'waiting'|'complete';files:ReturnedFile[];storedAt?:string}
@Injectable({providedIn:'root'})
export class TrackingDemoService implements OnDestroy {
 rows:TrackedDocument[]=[
 ['001','DEMO-001','กิตติ ใจดี','งานบุคคล','ใบลาออก',12],
 ['002','DEMO-001','กิตติ ใจดี','งานบุคคล','แบบส่งมอบงาน',12],
 ['003','DEMO-002','มาลี สุขใจ','งานการเงิน','หนังสือปรับเงินเดือน',8],
 ['004','DEMO-002','มาลี สุขใจ','งานการเงิน','หนังสือปรับตำแหน่ง',8],
 ['005','DEMO-003','ธนา รุ่งเรือง','เทคโนโลยีสารสนเทศ','แบบขอใช้คอมพิวเตอร์',3],
 ['006','DEMO-004','อรทัย มีสุข','งานบุคคล','สัญญาจ้าง',1]
 ].map(([id,employeeId,name,department,title,days])=>({id:'DEMO-DOC-'+id,employeeId:String(employeeId),name:String(name),department:String(department),title:String(title),category:({'001':'ลาออกและส่งมอบงาน','002':'ลาออกและส่งมอบงาน','003':'ปรับข้อมูลการทำงาน','004':'ปรับข้อมูลการทำงาน','005':'อุปกรณ์ IT','006':'เริ่มงานและสัญญาจ้าง'} as Record<string,string>)[String(id)],printedAt:new Date(Date.now()-Number(days)*86400000).toISOString(),status:'waiting',files:[]}));
 constructor(){
 const examples=[['007','DEMO-001','กิตติ ใจดี','งานบุคคล','ใบลาออก (ฉบับแก้ไข)','complete'],['008','DEMO-002','มาลี สุขใจ','งานการเงิน','หนังสือปรับเงินเดือน (ฉบับก่อน)','complete'],['009','DEMO-003','ธนา รุ่งเรือง','เทคโนโลยีสารสนเทศ','แบบขอใช้คอมพิวเตอร์ (ฉบับก่อน)','complete'],['010','DEMO-004','อรทัย มีสุข','งานบุคคล','สัญญาจ้าง (ฉบับก่อน)','complete']];
 for(const [id,employeeId,name,department,title,status] of examples){const bytes=Uint8Array.from(atob(TRACKING_SAMPLE_FILES[id]),c=>c.charCodeAt(0));this.rows.push({id:'DEMO-DOC-'+id,employeeId,name,department,title,category:({'007':'ลาออกและส่งมอบงาน','008':'ปรับข้อมูลการทำงาน','009':'อุปกรณ์ IT','010':'เริ่มงานและสัญญาจ้าง'} as Record<string,string>)[id],status:status as 'complete',printedAt:new Date(Date.now()-10*86400000).toISOString(),files:[{name:'ตัวอย่าง-'+id+'.pdf',url:URL.createObjectURL(new Blob([bytes],{type:'application/pdf'})),addedAt:new Date(Date.now()-2*86400000).toISOString()}],storedAt:new Date(Date.now()-2*86400000).toISOString()});}
 }
 days(row:TrackedDocument){return Math.max(0,Math.floor((Date.now()-Date.parse(row.printedAt))/86400000));}
 label(status:string){return status==='waiting'?'รอรับกลับ':'จัดเก็บแล้ว';}
 ngOnDestroy(){for(const row of this.rows)for(const file of row.files)URL.revokeObjectURL(file.url);}
}

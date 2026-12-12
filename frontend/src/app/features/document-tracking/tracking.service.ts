import {Injectable,inject,signal} from '@angular/core';import {Api} from '../../core/services/api.service';
export interface ReturnedFile {id:string;name:string;url:string;addedAt:string;uploadedByName:string;contentType?:string}
export interface TrackedDocument {source?:string;id:string;number:string;employeeKey:string;employeeId:string;name:string;department:string;title:string;kind:'pdf'|'docx';category:string;printedAt:string;lastPrintedAt:string;printCount:number;status:'waiting'|'complete'|'cancelled';receiptStatus:string;receiptReason:string;receiptAt?:string;receiptHistory:{status:string;reason:string;recordedAt:string;actorName:string}[];files:ReturnedFile[];storedAt?:string}
@Injectable({providedIn:'root'})
export class TrackingService {
 api=inject(Api);private data=signal<TrackedDocument[]>([]);loading=signal(false);error=signal('');private epoch=0;
 private owner='';
 get rows(){return this.owner===this.api.user()?.id?this.data().filter(r=>r.status!=='cancelled'&&r.receiptStatus!=='cancelled'):[];}
 async refresh(){const epoch=++this.epoch;const owner=this.api.user()?.id||'';this.data.set([]);this.loading.set(true);this.error.set('');try{const [documents,leaves]=await Promise.all([this.api.get<TrackedDocument[]>('/documents'),this.api.canManageEmployees?this.api.get<any[]>('/leaves'):Promise.resolve([])]);
 const rows:TrackedDocument[]=[...documents,...leaves.filter(r=>r.leaveType!=='ขาดงาน').map(r=>({source:'leave',id:r.id,number:'LV-'+r.id.toUpperCase(),employeeKey:r.employeeId,employeeId:r.employeeCode,name:r.employeeName,department:r.department||'',title:'ใบลา · '+r.leaveType+' · '+r.startDate+' – '+r.endDate,kind:'pdf' as const,category:'การลา',printedAt:r.createdAt,lastPrintedAt:r.createdAt,printCount:0,status:(r.files.length?'complete':'waiting') as 'complete'|'waiting',receiptStatus:r.files.length?'received':'waiting',receiptReason:'',receiptHistory:[],storedAt:r.files.at(-1)?.createdAt,files:r.files.map((f:any)=>({id:f.id,name:f.name,url:'/leaves/'+r.id+'/files/'+f.id,contentType:f.contentType,addedAt:f.createdAt,uploadedByName:f.uploadedBy}))}))];if(epoch===this.epoch&&owner===this.api.user()?.id){this.owner=owner;this.data.set(rows);}}catch(e){if(epoch===this.epoch)this.error.set(this.api.error(e));}finally{if(epoch===this.epoch)this.loading.set(false);}}
 async attach(row:TrackedDocument,file:File){await this.api.put('/documents/'+row.id+'/files/'+crypto.randomUUID(),{name:file.name,data:await this.encode(file)});}
 async encode(blob:Blob){const bytes=new Uint8Array(await blob.arrayBuffer());let text='';for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(text);}
 isArchived(row:TrackedDocument){return row.status!=='cancelled'&&row.receiptStatus!=='cancelled'&&!this.isPendingReceipt(row);}
 isPendingReceipt(row:TrackedDocument){return row.status==='waiting'&&row.receiptStatus==='waiting'&&row.files.length===0;}
 receiptFilters=[{key:'received',name:'แนบใบลาแล้ว'},{key:'stored',name:'เอกสารเพิ่มเติม'},{key:'signed',name:'ลงนามครบแล้ว'},{key:'refused',name:'ปฏิเสธลงนาม'}];
 get archiveReceiptFilters(){return this.receiptFilters.filter(s=>s.key!=='cancelled');}
 matchesReceipt(row:TrackedDocument,status:string){return status==='all'||!status?true:status==='waiting'?this.isPendingReceipt(row):status==='complete'?row.receiptStatus==='signed':row.receiptStatus===status;}
 receiptTone(row:TrackedDocument){return row.receiptStatus;}
 receiptLabel(row:TrackedDocument){return this.label(row.receiptStatus);}
 days(row:TrackedDocument){return Math.max(0,Math.floor((Date.now()-Date.parse(row.printedAt))/86400000));}
 label(status:string){return ({received:'แนบใบลาแล้ว',stored:'จัดเก็บแล้ว',waiting:'รอรับกลับ',complete:'จัดเก็บแล้ว',signed:'ลงนามครบแล้ว',refused:'พนักงานปฏิเสธลงนาม',correction:'ต้องแก้ไขเอกสาร',cancelled:'ยกเลิกรายการ'} as Record<string,string>)[status]||status;}
}

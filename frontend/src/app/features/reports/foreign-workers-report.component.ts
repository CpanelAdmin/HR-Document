import {SearchAutocompleteDirective} from '../../shared/autocomplete/search-autocomplete.directive';
import {nextTableSort} from '../../shared/table-sort';
import {RouterLink} from '@angular/router';
import {Api} from '../../core/services/api.service';
import { Component, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
type Worker={id:string;code:string;name:string;department:string;dates:Record<string,string>};
@Component({selector:'app-foreign-workers-report',standalone:true,imports:[SearchAutocompleteDirective,CommonModule,FormsModule,RouterLink],templateUrl:'./foreign-workers-report.component.html',styleUrls:['./reports.component.css','./employment-dates-report.component.css','./foreign-workers-report.component.css']})
export class ForeignWorkersReportComponent {
 cd=inject(ChangeDetectorRef);
 today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 groups=[{name:'Passport',fields:[['passportRenew','ต่ออายุล่าสุด'],['passportEnd','หมดอายุ']]},{name:'Work Permit',fields:[['wpRenew','ต่ออายุล่าสุด'],['wpStart','เริ่มดำเนินการต่อ'],['wpEnd','หมดอายุ']]},{name:'Visa',fields:[['visaRenew','ต่ออายุล่าสุด'],['visaStart','เริ่มดำเนินการต่อ'],['visaEnd','หมดอายุ']]},{name:'รายงานตัว 90 วัน',fields:[['reportLast','รายงานตัวล่าสุด'],['reportNext','ครบกำหนดครั้งถัดไป']]},{name:'ตม.30',fields:[['tm30','แจ้งล่าสุด']]}];
 dueKeys=['passportEnd','wpEnd','visaEnd','reportNext'];
 states=[{key:'expired',label:'หมดอายุ / เกินกำหนด',hint:'เลยวันที่กำหนด'},{key:'urgent',label:'เร่งด่วน',hint:'ภายใน 15 วัน'},{key:'soon',label:'ใกล้ครบกำหนด',hint:'16–45 วัน'},{key:'normal',label:'ปกติ',hint:'มากกว่า 45 วัน'},{key:'missing',label:'ข้อมูลไม่ครบ',hint:'ยังไม่ระบุวันที่'}];
 workers:Worker[]=[];api=inject(Api);loading=true;
 constructor(){void this.load();}
 async load(){this.loading=true;this.error='';try{const rows=await this.api.get<any[]>('/reports/foreign-workers');this.workers=rows.map(r=>({id:r.id,code:r.code,name:r.name,department:r.department,dates:r.profile}));}catch(e){this.error=this.api.error(e);}finally{this.loading=false;this.cd.markForCheck();}}

 filters={query:'',department:'',status:'',document:'',from:'',to:''}; applied={...this.filters};sortKey='';direction=1;exporting=false;error='';
 shift(days:number){const d=new Date(this.today+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);}
 days(value:string){return Math.round((Date.parse(value+'T00:00:00Z')-Date.parse(this.today+'T00:00:00Z'))/86400000);}
 state(w:Worker){const remaining=this.dueKeys.map(k=>w.dates[k]).filter(Boolean).map(d=>this.days(d));const min=remaining.length?Math.min(...remaining):Infinity;if(min<0)return 'expired';if(min<=15)return 'urgent';if(min<=45)return 'soon';if(this.groups.some(g=>g.fields.some(f=>!w.dates[f[0]])))return 'missing';return 'normal';}
 label(w:Worker){return this.states.find(s=>s.key===this.state(w))!.label;}
 count(key:string){return this.workers.filter(w=>this.state(w)===key).length;}
 get departments(){return [...new Set(this.workers.map(w=>w.department))];}
 get invalidDates(){return !!this.filters.from&&!!this.filters.to&&this.filters.from>this.filters.to;}
 get rows(){const f=this.applied;const rows=this.workers.filter(w=>(!f.query||(w.code+' '+w.name).toLowerCase().includes(f.query.trim().toLowerCase()))&&(!f.department||w.department===f.department)&&(!f.status||this.state(w)===f.status)&&(!(f.from||f.to)||(f.document?[f.document]:this.dueKeys).some(k=>!!w.dates[k]&&(!f.from||w.dates[k]>=f.from)&&(!f.to||w.dates[k]<=f.to))));if(this.sortKey){const value=(w:Worker)=>this.sortKey==='status'?this.label(w):(['code','name','department'].includes(this.sortKey)?w[this.sortKey as 'code'|'name'|'department']:w.dates[this.sortKey])||'';rows.sort((a,b)=>value(a).localeCompare(value(b),'th',{numeric:true})*this.direction);}return rows;}
 apply(){if(!this.invalidDates)this.applied={...this.filters};}
 choose(key:string){this.filters.status=this.filters.status===key?'':key;this.apply();}
 clear(){this.filters={query:'',department:'',status:'',document:'',from:'',to:''};this.applied={...this.filters};this.sortKey='';}
 sort(key:string){const next=nextTableSort(key,this.sortKey||null,this.direction===1);this.sortKey=next.key||'';this.direction=next.ascending?1:-1;}
 arrow(key:string){return this.sortKey===key?(this.direction===1?'ascending':'descending'):'none';}
 aria(key:string){return this.sortKey===key?(this.direction===1?'ascending':'descending'):'none';}
 format(value:string){return value?value.split('-').reverse().join('/'):'ยังไม่ระบุ';}
 dueText(value:string){const d=this.days(value);return d<0?'เกิน '+(-d)+' วัน':d===0?'ครบกำหนดวันนี้':'อีก '+d+' วัน';}
 async exportExcel(){this.exporting=true;this.error='';try{const {buildReportWorkbook}=await import('./report-excel');const fields=this.groups.flatMap(g=>g.fields.map(f=>({key:f[0],label:g.name+' · '+f[1]})));const rows=this.rows;const bytes=await buildReportWorkbook({headers:['ลำดับ','รหัสพนักงาน','ชื่อ–นามสกุล','แผนก',...fields.map(f=>f.label),'สถานะ'],rows:rows.map((w,i)=>[i+1,w.code,w.name,w.department,...fields.map(f=>this.format(w.dates[f.key])),this.label(w)]),totals:['รวม '+rows.length+' คน','','',''],metadata:[['รายงาน','แรงงานต่างด้าว'],['อ้างอิงวันที่',this.today],['ตัวกรอง',JSON.stringify(this.applied)]]});const url=URL.createObjectURL(new Blob([Uint8Array.from(bytes).buffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));const a=document.createElement('a');a.href=url;a.download='รายงานแรงงานต่างด้าว-ตัวอย่าง.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);}catch{this.error='ส่งออกไม่สำเร็จ กรุณาลองใหม่';}finally{this.exporting=false;this.cd.markForCheck();}}
}

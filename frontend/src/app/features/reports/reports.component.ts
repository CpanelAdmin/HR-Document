import {SearchAutocompleteDirective} from '../../shared/autocomplete/search-autocomplete.directive';
import {nextTableSort} from '../../shared/table-sort';
import {Component,inject,ChangeDetectorRef} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {Api} from '../../core/services/api.service';
import {ReportEmployee,ReportRow,Metric,reportColumns,summarize} from './report-summary';
@Component({standalone:true,imports:[SearchAutocompleteDirective,CommonModule,FormsModule,RouterLink],templateUrl:'./reports.component.html',styleUrl:'./reports.component.css'})
export class ReportsComponent {
 api=inject(Api);cd=inject(ChangeDetectorRef);loading=true;error='';example=false;availableMetrics:string[]=[];employees:ReportEmployee[]=[];records:ReportRow[]=[];columns=reportColumns;
 filters={query:'',department:'',from:'',to:'',onlyWithRecords:false};applied={...this.filters};sortKey='';direction:'asc'|'desc'='asc';detail:{employee:ReportEmployee;key:Metric}|null=null;
 exampleEmployees:ReportEmployee[]=[{id:'example-1',code:'DEMO-001',name:'สมชาย ใจดี',department:'งานบุคคล'},{id:'example-2',code:'DEMO-002',name:'มาลี สุขใจ',department:'งานการเงิน'},{id:'example-3',code:'DEMO-003',name:'ธนา รุ่งเรือง',department:'เทคโนโลยีสารสนเทศ'}];
 exampleRecords:ReportRow[]=[];
 exporting=false;exportError='';
 async exportExcel(){
  if(this.exporting||this.loading&&!this.example||!this.rows.length)return;
  this.exporting=true;this.exportError='';
  const example=this.example,rows=this.rows,filters={...this.applied};
  const headers=['ลำดับ','รหัสพนักงาน','ชื่อ–นามสกุล','แผนก',...this.columns.map(c=>c.label)];
  const values=rows.map((r,i)=>[i+1,r.code,r.name,r.department,...this.columns.map(c=>r.values[c.key])]);
  const totals=[`รวม ${rows.length} คน`,'','','',...this.columns.map(c=>this.total(c.key))];
  const metadata:[string,string][]=[['รายงาน','สรุปพนักงาน'],['ข้อมูล',example?'ข้อมูลตัวอย่าง':'ข้อมูลจริง'],['ส่งออกเมื่อ',new Date().toLocaleString('th-TH',{timeZone:'Asia/Bangkok'})],['ค้นหา',filters.query||'ทั้งหมด'],['แผนกปัจจุบัน',filters.department||'ทุกแผนก'],['ตั้งแต่วันที่',filters.from||'ไม่จำกัด'],['ถึงวันที่',filters.to||'ไม่จำกัด'],['เฉพาะคนที่มีรายการ',filters.onlyWithRecords?'ใช่':'ไม่ใช่'],['เรียงตาม',this.sortKey?(this.sortKey==='code'?'รหัสพนักงาน':this.sortKey==='name'?'ชื่อ–นามสกุล':this.sortKey==='departmentName'?'แผนก':this.title(this.sortKey as Metric))+(this.direction==='asc'?' น้อยไปมาก':' มากไปน้อย'):'ลำดับเดิม'],['หมายเหตุ',example?'ข้อมูลตัวอย่างสำหรับดูรูปแบบตาราง':'— หมายถึงยังไม่มีข้อมูลต้นทาง ไม่ใช่ 0; ประวัติการทำงานนับตามวันที่มีผล']];
  try{const {buildReportWorkbook}=await import('./report-excel');const bytes=await buildReportWorkbook({headers,rows:values,totals,metadata});const blob=new Blob([Uint8Array.from(bytes).buffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=(example?'ตัวอย่าง-':'')+'รายงานสรุปพนักงาน-'+new Date(Date.now()+7*3600000).toISOString().slice(0,10)+'.xlsx';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}catch{this.exportError='ส่งออก Excel ไม่สำเร็จ กรุณาลองใหม่';}finally{this.exporting=false;this.cd.markForCheck();}
 }
 constructor(){const counts=[[3,1,4,2,1,0,1],[1,0,1,1,0,1,1],[2,2,0,0,1,0,0]];const types=['positive','negative','warning','leave','department','position','salary'];for(let e=0;e<counts.length;e++)for(let t=0;t<types.length;t++)for(let n=0;n<counts[e][t];n++)this.exampleRecords.push({id:`sample-${e}-${t}-${n}`,employeeId:`example-${e+1}`,date:`2026-12-0${n+1}`,types:[types[t]],reason:'รายการตัวอย่างสำหรับดูรูปแบบรายงาน',leaveDays:types[t]==='leave'?n+1:undefined});void this.load();}
 async load(){this.loading=true;this.error='';try{const data=await this.api.get<{employees:ReportEmployee[];rows:ReportRow[];availableMetrics?:string[]}>('/reports/employment');this.employees=data.employees;this.records=data.rows;this.availableMetrics=data.availableMetrics||[];}catch(e){this.error=this.api.error(e);}finally{this.loading=false;this.cd.markForCheck();}}
 get invalidDates(){return !!this.filters.from&&!!this.filters.to&&this.filters.from>this.filters.to;}
 get sourceEmployees(){return this.example?this.exampleEmployees:this.employees;}
 get sourceRecords(){return this.example?this.exampleRecords:this.records;}
 get departments(){return [...new Set(this.sourceEmployees.map(e=>e.department).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'th'));}
 get periodRecords(){return this.sourceRecords.filter(r=>(!this.applied.from||r.date>=this.applied.from)&&(!this.applied.to||r.date<=this.applied.to));}
 get rows(){const q=this.applied.query.trim().toLowerCase();const result=this.sourceEmployees.filter(e=>(!this.applied.department||e.department===this.applied.department)&&[e.code,e.name].join(' ').toLowerCase().includes(q)).map(e=>summarize(e,this.periodRecords,this.example,this.availableMetrics)).filter(e=>!this.applied.onlyWithRecords||Object.values(e.values).some(n=>n!==null&&n>0));
 if(this.sortKey)result.sort((a,b)=>{const key=this.sortKey;const av=key==='code'?a.code:key==='name'?a.name:key==='departmentName'?a.department:a.values[key as Metric];const bv=key==='code'?b.code:key==='name'?b.name:key==='departmentName'?b.department:b.values[key as Metric];if(av===null||bv===null)return av===bv?0:av===null?1:-1;const n=typeof av==='number'&&typeof bv==='number'?av-bv:String(av).localeCompare(String(bv),'th',{numeric:true});return this.direction==='asc'?n:-n;});return result;}
 total(key:Metric){const values=this.rows.map(r=>r.values[key]);if(!this.example&&!this.availableMetrics.includes(key)&&['positive','negative','warning','leave','leaveDays'].includes(key))return null;return values.reduce<number>((sum,n)=>sum+(n||0),0);}
 scrollTable(element:HTMLElement,direction:number){element.scrollBy({left:direction*Math.max(240,element.clientWidth*0.65),behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});}
 sort(key:string){const next=nextTableSort(key,this.sortKey||null,this.direction==='asc');this.sortKey=next.key||'';this.direction=next.ascending?'asc':'desc';}
 arrow(key:string){return this.sortKey===key?(this.direction==='asc'?'ascending':'descending'):'none';}
 ariaSort(key:string){return this.sortKey!==key?'none':this.direction==='asc'?'ascending':'descending';}
 apply(){if(this.invalidDates)return;this.applied={...this.filters};this.detail=null;}
 clear(){this.filters={query:'',department:'',from:'',to:'',onlyWithRecords:false};this.applied={...this.filters};this.detail=null;this.sortKey='';}
 setExample(value:boolean){this.example=value;this.clear();}
 showDetail(employee:ReportEmployee,key:Metric){this.detail={employee,key};setTimeout(()=>document.getElementById('report-details')?.scrollIntoView({behavior:'smooth',block:'start'}));}
 title(key:Metric){return this.columns.find(c=>c.key===key)?.label||key;}
 get detailRows(){if(!this.detail)return [];const key=this.detail.key==='leaveDays'?'leave':this.detail.key;return this.periodRecords.filter(r=>r.employeeId===this.detail!.employee.id&&r.types.includes(key));}
}

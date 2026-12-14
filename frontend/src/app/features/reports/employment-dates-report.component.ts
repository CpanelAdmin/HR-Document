import {SearchAutocompleteDirective} from '../../shared/autocomplete/search-autocomplete.directive';
import {nextTableSort} from '../../shared/table-sort';
import {Component,inject,ChangeDetectorRef} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {Api} from '../../core/services/api.service';
import {ReportEmployee} from './report-summary';
import {DateFilters,filterEmploymentDates} from './employment-date-filters';
@Component({selector:'app-employment-dates-report',standalone:true,imports:[SearchAutocompleteDirective,CommonModule,FormsModule,RouterLink],templateUrl:'./employment-dates-report.component.html',styleUrls:['./reports.component.css','./employment-dates-report.component.css']})
export class EmploymentDatesReportComponent {
 api=inject(Api);employees:ReportEmployee[]=[];loading=true;error='';
 constructor(){void this.load();}
 async load(){this.loading=true;this.error='';try{const data=await this.api.get<{employees:ReportEmployee[]}>('/reports/employment');this.employees=data.employees;}catch(e){this.error=this.api.error(e);}finally{this.loading=false;this.cd.markForCheck();}}
 cd=inject(ChangeDetectorRef);exporting=false;exportError='';
 filters:DateFilters={query:'',department:'',dateField:'startDate',from:'',to:''};applied={...this.filters};sortKey='';direction=1;
 columns=[{key:'code',label:'รหัสพนักงาน'},{key:'name',label:'ชื่อ–นามสกุล'},{key:'department',label:'แผนกปัจจุบัน'},{key:'startDate',label:'วันที่เริ่มงาน'},{key:'resignationDate',label:'วันที่ลาออก'},{key:'resignationCompliance',label:'สถานะการลาออก'},{key:'socialSecurityStatus',label:'ประกันสังคม'}];
 compliance(value?:string){return value==='compliant'?'ถูกระเบียบ':value==='noncompliant'?'ผิดระเบียบ':'ยังไม่ระบุ';}
 complianceCount(value:string){return this.rows.filter(r=>value==='unspecified'?!['compliant','noncompliant'].includes(r.resignationCompliance||''):r.resignationCompliance===value).length;}
 insurance(value?:string){return value==='insured'?'มี':value==='uninsured'?'ไม่มี':'ยังไม่ระบุ';}
 get departments(){return [...new Set(this.employees.map(e=>e.department).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'th'));}
 get invalidDates(){return !!this.filters.from&&!!this.filters.to&&this.filters.from>this.filters.to;}
 get rows(){const rows=filterEmploymentDates(this.employees,this.applied);if(this.sortKey){const key=this.sortKey as keyof ReportEmployee;rows.sort((a,b)=>String(a[key]||'').localeCompare(String(b[key]||''),'th',{numeric:true})*this.direction);}return rows;}
 apply(){if(!this.invalidDates)this.applied={...this.filters};}
 clear(){this.filters={query:'',department:'',dateField:'startDate',from:'',to:''};this.applied={...this.filters};this.sortKey='';}
 sort(key:string){const next=nextTableSort(key,this.sortKey||null,this.direction===1);this.sortKey=next.key||'';this.direction=next.ascending?1:-1;}
 arrow(key:string){return this.sortKey===key?(this.direction===1?'ascending':'descending'):'none';}
 ariaSort(key:string){return this.sortKey!==key?'none':this.direction===1?'ascending':'descending';}
 async exportExcel(){if(this.loading||this.error||this.exporting||!this.rows.length)return;this.exporting=true;this.exportError='';const rows=this.rows,filters={...this.applied};try{const {buildReportWorkbook}=await import('./report-excel');const bytes=await buildReportWorkbook({headers:['ลำดับ',...this.columns.map(c=>c.label)],rows:rows.map((r,i)=>[i+1,r.code,r.name,r.department,r.startDate||null,r.resignationDate||null,this.compliance(r.resignationCompliance),this.insurance(r.socialSecurityStatus)]),totals:[`รวม ${rows.length} คน`,'','','','',''],metadata:[['รายงาน','วันเข้า–ออกงาน'],['ค้นหาตาม',filters.dateField==='startDate'?'วันที่เริ่มงาน':'วันที่ลาออก'],['ตั้งแต่',filters.from||'ไม่จำกัด'],['ถึง',filters.to||'ไม่จำกัด'],['ค้นหา',filters.query||'ทั้งหมด'],['แผนกปัจจุบัน',filters.department||'ทุกแผนก'],['ส่งออกเมื่อ',new Date().toLocaleString('th-TH',{timeZone:'Asia/Bangkok'})]]});const url=URL.createObjectURL(new Blob([Uint8Array.from(bytes).buffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));const a=document.createElement('a');a.href=url;a.download='รายงานวันเข้า-ออกงาน.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);}catch{this.exportError='ส่งออก Excel ไม่สำเร็จ กรุณาลองใหม่';}finally{this.exporting=false;this.cd.markForCheck();}}
}

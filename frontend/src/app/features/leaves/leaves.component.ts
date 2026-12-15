import {LeaveTypesService} from '../../core/services/leave-types.service';
import {SearchAutocompleteDirective} from '../../shared/autocomplete/search-autocomplete.directive';
import {nextTableSort} from '../../shared/table-sort';
import {Router} from '@angular/router';
import {Component,inject,ChangeDetectorRef,Input,Output,EventEmitter,OnChanges,OnDestroy,ViewChild,ElementRef} from '@angular/core';
import {DomSanitizer,SafeResourceUrl} from '@angular/platform-browser';
import {CommonModule} from '@angular/common';import {FormsModule} from '@angular/forms';import {Api} from '../../core/services/api.service';import {Employee} from '../../core/models/employee.model';
type LeaveSortKey='employeeName'|'leaveType'|'startDate'|'totalDays'|'files';
interface Day{date:string;kind:string;selected?:boolean;units?:number}
interface Attachment{id:string;name:string;contentType:string;createdAt:string;uploadedBy:string}
interface Leave{files:Attachment[];id:string;employeeId:string;employeeCode:string;employeeName:string;leaveType:string;startDate:string;endDate:string;note:string;totalDays:number;createdAt:string;createdByName:string;days:Day[]}
@Component({selector:'app-employee-leaves',standalone:true,imports:[SearchAutocompleteDirective,CommonModule,FormsModule],templateUrl:'./leaves.component.html',styleUrl:'./leaves.component.css'})
export class LeavesComponent implements OnChanges,OnDestroy{
 @Input() employee:Employee|null=null;
 @Input() initialType='ลากิจ'; @Input() detailOnly=false; @Input() standaloneForm=false; @Output() filesChanged=new EventEmitter<void>(); @Input() composer=false; @Output() created=new EventEmitter<string>(); @Output() absenceCreated=new EventEmitter<string>(); @Output() cancelled=new EventEmitter<void>();
 showErrors=false;
 previewValidation(){
  this.showErrors=true;
  if(!this.leaveType||!this.start||!this.end)return 'กรอกข้อมูลที่ * ให้ครบ';
  if(this.end<this.start)return 'กรุณาเลือกช่วงวันที่ให้ถูกต้อง';
  if(!this.days.length||this.stale)return 'กรุณาสร้างรายการรายวันตามช่วงวันที่';
  if(!this.total)return 'กรุณาระบุวันลาอย่างน้อยครึ่งวัน';
  return '';
 }
 cancel(){this.editing=false;if(this.composer)this.cancelled.emit();}
 sanitizer=inject(DomSanitizer);pending:{id:string;name:string;data:string}[]=[];previewUrl='';preview:SafeResourceUrl|null=null;previewType='';previewName='';
 ngOnChanges(){this.closeDetail(true);this.editing=false;this.detail=null;this.employeeId=this.employee?.id||'';this.pending=[];this.closePreview();if(this.composer){this.leaveType=this.initialType;this.newLeave();}else void this.load();}
 ngOnDestroy(){this.closeDetail(true);this.closePreview();}
 closePreview(){if(this.previewUrl)URL.revokeObjectURL(this.previewUrl);this.previewUrl='';this.preview=null;}

 api=inject(Api);cd=inject(ChangeDetectorRef);employees:Employee[]=[];records:Leave[]=[];busy=false;error='';message='';query='';editing=false;detail:Leave|null=null;
 employeeId='';leaveType='ลากิจ';start='';end='';note='';days:Day[]=[];generatedRange='';bulk='full';operation='';fingerprint='';
 kinds=[{key:'full',label:'เต็มวัน',units:1},{key:'morning',label:'ครึ่งวันเช้า',units:.5},{key:'afternoon',label:'ครึ่งวันบ่าย',units:.5},{key:'holiday',label:'วันหยุด / ไม่นับวัน',units:0}];types:string[]=[];leaveTypes=inject(LeaveTypesService);
 constructor(){void this.leaveTypes.load().then(types=>this.types=types.current).catch(e=>this.error=this.api.error(e)).finally(()=>this.cd.markForCheck());}
 get isAbsence(){return this.leaveType==='ขาดงาน';}
 router=inject(Router);
 newAbsence(){void this.router.navigate(['/app/leaves/new'],{queryParams:{employeeId:this.employee?.id,type:'ขาดงาน'}});}

 async load(){this.busy=true;try{if(!this.employee&&!this.detailOnly)return;this.records=await this.api.get<Leave[]>('/leaves'+(this.employee?'?employeeId='+encodeURIComponent(this.employee.id):''));}catch(e){this.error=this.api.error(e);}finally{this.busy=false;this.cd.markForCheck();}}
 sortKey:LeaveSortKey|null=null;sortDirection:'asc'|'desc'='asc';
 columns:{key:LeaveSortKey;label:string}[]=[{key:'employeeName',label:'พนักงาน'},{key:'leaveType',label:'ประเภท'},{key:'startDate',label:'ช่วงวันที่'},{key:'totalDays',label:'จำนวนวัน'},{key:'files',label:'ใบลา'}];
 sort(key:LeaveSortKey){const next=nextTableSort(key,this.sortKey,this.sortDirection==='asc');this.sortKey=next.key;this.sortDirection=next.ascending?'asc':'desc';}
 get filtered(){const q=this.query.toLowerCase();const rows=this.records.filter(r=>(r.employeeCode+' '+r.employeeName+' '+r.leaveType).toLowerCase().includes(q));const key=this.sortKey;if(!key)return rows;return rows.sort((a,b)=>{let n=0;if(key==='totalDays')n=a.totalDays-b.totalDays;else if(key==='files')n=Number(a.files.length>0)-Number(b.files.length>0);else if(key==='startDate')n=a.startDate.localeCompare(b.startDate)||a.endDate.localeCompare(b.endDate);else n=a[key].localeCompare(b[key],'th',{numeric:true,sensitivity:'base'});return this.sortDirection==='asc'?n:-n;});}
 get total(){return this.days.reduce((sum,d)=>sum+this.units(d.kind),0);}units(kind:string){return this.kinds.find(k=>k.key===kind)?.units??0;}label(kind:string){return this.kinds.find(k=>k.key===kind)?.label||kind;}
 get selected(){return this.days.filter(d=>d.selected).length;}get holidays(){return this.days.filter(d=>d.kind==='holiday').length;}
 get currentRange(){return this.start+'|'+this.end;}get stale(){return this.generatedRange!==this.currentRange;}
 newLeave(){this.showErrors=false;this.editing=true;this.detail=null;this.employeeId=this.employee?.id||'';this.pending=[];this.start='';this.end='';this.note='';this.days=[];this.generatedRange='';this.error='';this.message='';}
 generate(){this.error='';if(!this.start||!this.end||this.end<this.start){this.error='กรุณาเลือกช่วงวันที่ให้ถูกต้อง';return;}const a=Date.parse(this.start+'T00:00:00Z'),b=Date.parse(this.end+'T00:00:00Z');const count=(b-a)/86400000+1;if(!Number.isInteger(count)||count<1||count>366){this.error='เลือกช่วงวันที่ได้ไม่เกิน 366 วัน';return;}const old=new Map(this.days.map(d=>[d.date,d.kind]));this.days=Array.from({length:count},(_,i)=>{const date=new Date(a+i*86400000).toISOString().slice(0,10);return {date,kind:old.get(date)||'full',selected:false};});this.generatedRange=this.currentRange;}
 selectAll(event:Event){const value=(event.target as HTMLInputElement).checked;this.days.forEach(d=>d.selected=value);}applyBulk(){this.days.forEach(d=>{if(d.selected)d.kind=this.bulk;});}
 async selectFiles(event:Event){const input=event.target as HTMLInputElement;const files=Array.from(input.files||[]);this.error='';if(files.length+this.pending.length>10){this.error='แนบได้สูงสุด 10 ไฟล์ต่อครั้ง';input.value='';return;}this.busy=true;try{const added=[];for(const file of files){if(!/\.(pdf|jpe?g|png)$/i.test(file.name)||file.size>10*1024*1024||file.size===0)throw Error('เลือก PDF/JPG/PNG ขนาดไม่เกิน 10 MB');const bytes=new Uint8Array(await file.arrayBuffer());let text='';for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));added.push({id:crypto.randomUUID(),name:file.name,data:btoa(text)});}this.pending.push(...added);}catch(e){this.error=(e as Error).message;}finally{input.value='';this.busy=false;this.cd.markForCheck();}}
 async addFiles(){if(!this.detail||this.busy||!this.pending.length)return;this.busy=true;this.error='';const id=this.detail.id;try{await this.api.post('/leaves/'+id+'/files',this.pending);this.pending=[];await this.load();this.detail=this.records.find(r=>r.id===id)||null;this.message='แนบใบลาแล้ว';this.filesChanged.emit();}catch(e){this.error=this.api.error(e);}finally{this.busy=false;this.cd.markForCheck();}}
 async showFile(file:Attachment,download=false){if(!this.detail||this.busy)return;this.busy=true;try{const bytes=await this.api.file('/leaves/'+this.detail.id+'/files/'+file.id);const blob=new Blob([bytes],{type:file.contentType});if(download){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}else{this.closePreview();this.previewUrl=URL.createObjectURL(blob);this.previewType=file.contentType;this.previewName=file.name;this.preview=this.sanitizer.bypassSecurityTrustResourceUrl(this.previewUrl);if(file.contentType==='application/pdf'){this.cd.detectChanges();const host=this.leavePdfPreview!.nativeElement;host.innerHTML='';const modulePath='/vendor/pdf.mjs';const pdfjs=await import(/* @vite-ignore */ modulePath);pdfjs.GlobalWorkerOptions.workerSrc='/vendor/pdf.worker.mjs';const pdf=await pdfjs.getDocument({data:bytes}).promise;try{for(let i=1;i<=pdf.numPages;i++){const page=await pdf.getPage(i),viewport=page.getViewport({scale:1.4}),canvas=document.createElement('canvas');canvas.width=viewport.width;canvas.height=viewport.height;canvas.style.cssText='display:block;max-width:100%;height:auto;margin:0 auto 12px';canvas.setAttribute('aria-label','หน้า '+i);host.append(canvas);await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;}}finally{await pdf.destroy();}}}}catch(e){this.error=this.api.error(e);}finally{this.busy=false;this.cd.markForCheck();}}
 @ViewChild('leavePdfPreview') leavePdfPreview?:ElementRef<HTMLElement>;
 @ViewChild('detailDialog') detailDialog?:ElementRef<HTMLDialogElement>;
 private pageOverflow:string|null=null;
 openDetail(row:Leave){this.detail=row;this.pending=[];this.error='';this.message='';this.closePreview();this.cd.detectChanges();const dialog=this.detailDialog?.nativeElement;if(dialog&&!dialog.open){this.pageOverflow=document.body.style.overflow;document.body.style.overflow='hidden';dialog.showModal();}}
 closeDetail(force=false){if(this.busy&&!force)return;this.detailDialog?.nativeElement.close();if(this.pageOverflow!==null){document.body.style.overflow=this.pageOverflow;this.pageOverflow=null;}this.detail=null;this.pending=[];this.closePreview();}
 onBackdrop(event:MouseEvent){const dialog=this.detailDialog?.nativeElement;if(event.target!==dialog||!dialog)return;const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)this.closeDetail();}
 async save(){if(this.busy)return;this.error='';if(!this.employeeId||!this.days.length||this.stale||!this.total){this.error='เลือกพนักงาน สร้างรายการตามช่วงวันที่ และระบุวันลาอย่างน้อยครึ่งวัน';return;}this.busy=true;try{const body={employeeId:this.employeeId,leaveType:this.leaveType,startDate:this.start,endDate:this.end,note:this.note,files:this.pending,days:this.days.map(d=>({date:d.date,kind:d.kind}))};const fp=JSON.stringify(body);if(fp!==this.fingerprint){this.operation=crypto.randomUUID();this.fingerprint=fp;}await this.api.put('/leaves/'+this.operation,body);this.editing=false;this.pending=[];this.message='บันทึก'+(this.isAbsence?'ขาดงาน':'การลา')+' '+this.total+' วันแล้ว';await this.load();const saved=this.records.find(r=>r.id===this.operation);if(this.composer){if(this.isAbsence)this.absenceCreated.emit(this.employeeId);else this.created.emit(this.employeeId);}else if(saved)this.openDetail(saved);}catch(e){this.error=this.api.error(e);}finally{this.busy=false;this.cd.markForCheck();}}
}

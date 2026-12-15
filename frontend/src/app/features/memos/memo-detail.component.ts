
import {Component,inject,ChangeDetectorRef,ViewChild,ElementRef} from '@angular/core';
import {CommonModule} from '@angular/common';import {FormsModule} from '@angular/forms';import {ActivatedRoute,Router} from '@angular/router';
import {Api} from '../../core/services/api.service';import {Employee} from '../../core/models/employee.model';import {AdaptiveSelectComponent} from '../../shared/autocomplete/adaptive-select.component';
interface Topic{kind:string;id:number;name:string;positiveExample:string;negativeExample:string;evaluationTopics:string}
interface Memo{id:string;employeeId:string;employeeCode:string;employeeName:string;department:string;date:string;kind:string;topicId:number;topic:string;evaluationTopics:string;details:string;recordedByName:string;version:number}

@Component({standalone:true,imports:[CommonModule,FormsModule,AdaptiveSelectComponent],templateUrl:'./memo-detail.component.html',styleUrl:'./memos.component.css'})
export class MemoDetailComponent {
 @ViewChild('savedDialog') savedDialog!:ElementRef<HTMLDialogElement>;
 cancelSave(){if(!this.busy)this.savedDialog.nativeElement.close();}
 api=inject(Api);cd=inject(ChangeDetectorRef);router=inject(Router);route=inject(ActivatedRoute);
 employees:Employee[]=[];topics:Topic[]=[];loading=true;busy=false;ready=false;error='';showErrors=false;isNew=!this.route.snapshot.paramMap.get('id');
 form={id:crypto.randomUUID() as string,employeeId:'',date:new Date(Date.now()+7*3600000).toISOString().slice(0,10),kind:'positive',topicId:0,details:'',version:0};
 constructor(){void this.load();}
 async load(){try{const [employees,topics]=await Promise.all([this.api.get<Employee[]>('/employees'),this.api.get<Topic[]>('/memos/topics')]);this.employees=employees;this.topics=topics;
 if(!this.isNew){const row=(await this.api.get<Memo[]>('/memos')).find(r=>r.id===this.route.snapshot.paramMap.get('id'));if(!row){this.error='ไม่พบรายการ MEMO นี้';return;}this.form={id:row.id,employeeId:row.employeeId,date:row.date,kind:row.kind,topicId:row.topicId,details:row.details,version:row.version};}this.originalTopicId=this.form.topicId;this.originalKind=this.form.kind;this.ready=true;
 }catch(e){this.error=this.api.error(e);}finally{this.loading=false;this.cd.markForCheck();}}
 get employeeOptions(){return this.employees.map(e=>({value:e.id,label:e.employeeId+' · '+e.name}));}
 get selectedEmployee(){return this.employees.find(e=>e.id===this.form.employeeId);}
 originalTopicId=0;originalKind='';get availableTopics(){return this.topics.filter(t=>t.kind===this.form.kind||(t.kind==='legacy'&&t.id===this.originalTopicId&&this.form.kind===this.originalKind));}
 get selectedTopic(){return this.availableTopics.find(t=>t.id===Number(this.form.topicId));}
 back(){void this.router.navigate(['/app/memos']);}
 save(){if(this.busy||!this.ready)return;this.showErrors=true;this.error='';if(!this.selectedEmployee||!this.form.date||!this.selectedTopic){this.error='MEMO: กรอกข้อมูลที่ * ให้ครบ';return;}this.savedDialog.nativeElement.showModal();}
 async confirmSave(){if(this.busy||!this.ready||!this.savedDialog.nativeElement.open)return;this.busy=true;try{const saved=await this.api.put<{version:number}>('/memos/'+this.form.id,{...this.form,topicId:Number(this.form.topicId)});this.form.version=saved.version;this.isNew=false;this.showErrors=false;this.savedDialog.nativeElement.close();await this.router.navigate(['/app/memos']);}catch(e){this.savedDialog.nativeElement.close();this.error=this.api.error(e);}finally{this.busy=false;this.cd.markForCheck();}}
}

import {AdaptiveSelectComponent} from '../../../shared/autocomplete/adaptive-select.component';
import {Component,Input,OnChanges,inject,ChangeDetectorRef} from '@angular/core';
import {CommonModule} from '@angular/common';import {FormsModule} from '@angular/forms';import {RouterLink} from '@angular/router';import {Api} from '../../../core/services/api.service';import {Employee} from '../../../core/models/employee.model';
interface Assignment{id:string;trainerId:string;traineeId:string;startDate:string;endDate:string;version:number;createdAt?:string;updatedAt?:string}
@Component({selector:'app-trainer',standalone:true,imports:[CommonModule,FormsModule,RouterLink,AdaptiveSelectComponent],templateUrl:'./trainer.component.html',styleUrl:'./trainer.component.css'})
export class TrainerComponent implements OnChanges{
 @Input() employeeId='';@Input() enabled=false;api=inject(Api);cd=inject(ChangeDetectorRef);rows:Assignment[]=[];employees:Employee[]=[];error='';loading=false;busy=false;draft:Assignment|null=null;showErrors=false;epoch=0;
 async ngOnChanges(){const epoch=++this.epoch;this.draft=null;this.loading=true;this.error='';try{const [rows,employees]=await Promise.all([this.api.get<Assignment[]>('/employees/'+this.employeeId+'/training'),this.api.get<Employee[]>('/employees')]);if(epoch!==this.epoch)return;this.rows=rows;this.employees=employees;}catch(e){if(epoch===this.epoch)this.error=this.api.error(e);}finally{if(epoch===this.epoch){this.loading=false;this.cd.markForCheck();}}}
 get taught(){return this.rows.filter(r=>r.trainerId===this.employeeId);}
 get learned(){return this.rows.filter(r=>r.traineeId===this.employeeId);}
 get employeeOptions(){return this.employees.filter(e=>e.id!==this.employeeId).map(e=>({value:e.id,label:e.employeeId+' · '+e.name}));}
 person(id:string){const e=this.employees.find(e=>e.id===id);return e?e.employeeId+' · '+e.name:'ไม่พบข้อมูลพนักงาน';}
 start(row?:Assignment){this.showErrors=false;this.error='';this.draft=row?{...row}:{id:crypto.randomUUID(),trainerId:this.employeeId,traineeId:'',startDate:'',endDate:'',version:0};}
 async save(){if(this.busy||!this.draft)return;this.showErrors=true;if(!this.employeeOptions.some(e=>e.value===this.draft!.traineeId)){this.error='กรุณาเลือกพนักงานที่สอนจากรายการ';return;}this.busy=true;this.error='';try{const row=await this.api.put<Assignment>('/employees/'+this.employeeId+'/training/'+this.draft.id,this.draft);this.rows=[row,...this.rows.filter(r=>r.id!==row.id)];this.draft=null;}catch(e){this.error=this.api.error(e);}finally{this.busy=false;this.cd.markForCheck();}}
}

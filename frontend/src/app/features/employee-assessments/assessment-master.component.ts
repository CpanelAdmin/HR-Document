import {Component,inject,ChangeDetectorRef} from '@angular/core';
import {CommonModule} from '@angular/common';import {FormsModule} from '@angular/forms';import {RouterLink} from '@angular/router';import {Api} from '../../core/services/api.service';
@Component({standalone:true,imports:[CommonModule,FormsModule,RouterLink],templateUrl:'./assessment-master.component.html',styleUrl:'./assessments.css'})
export class AssessmentMasterComponent{
 api=inject(Api);cd=inject(ChangeDetectorRef);master:any;error='';message='';busy=false;
 constructor(){void this.load();}async load(){try{this.master=await this.api.get('/employee-assessments/master');}catch(e){this.error=this.api.error(e);}finally{this.cd.markForCheck();}}
 topic(id:number){return this.master.topics.find((x:any)=>x.id===id)?.name;}
 async save(){if(this.busy)return;this.error='';this.message='';this.busy=true;try{await this.api.put('/employee-assessments/master',{version:this.master.version,rules:this.master.rules});await this.load();this.message='บันทึก Master คะแนนแล้ว';}catch(e){this.error=this.api.error(e);}finally{this.busy=false;this.cd.markForCheck();}}
}
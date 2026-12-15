import {Component,Input,Output,EventEmitter,OnChanges,inject,ChangeDetectorRef} from '@angular/core';
import {FormsModule} from '@angular/forms';import {Api} from '../../../core/services/api.service';
@Component({selector:'app-probation-status',standalone:true,imports:[FormsModule],styles:['.actions{margin-top:16px}'],template:
`@if(statusId!==2){<section class="panel"><h3>สถานะทดลองงาน</h3><label>สถานะ<select [(ngModel)]="value" [disabled]="busy||!canEdit">@for(s of statuses;track s.id){<option [ngValue]="s.id">{{s.name}}</option>}</select></label>@if(error){<p class="error" role="alert">{{error}}</p>}@if(canEdit){<div class="actions"><button type="button" class="primary" [disabled]="busy||value===statusId" (click)="save()">บันทึกสถานะ</button></div>}</section>}`})
export class ProbationStatusComponent implements OnChanges {
 @Input() employeeId='';@Input() statusId=0;@Input() version=0;@Output() saved=new EventEmitter<{probationStatusId:number;probationVersion:number}>();
 api=inject(Api);cd=inject(ChangeDetectorRef);statuses:{id:number;name:string}[]=[];value=0;busy=false;error='';
 get canEdit(){return this.api.user()?.roles?.some(role=>['HR','Admin','CEO'].includes(role))??false;}
 constructor(){this.api.get<any[]>('/probation-statuses').then(s=>this.statuses=s).catch(e=>this.error=this.api.error(e)).finally(()=>this.cd.markForCheck());}
 ngOnChanges(){this.value=this.statusId;this.error='';}
 async save(){if(this.busy||!this.canEdit||this.statusId===2)return;this.busy=true;this.error='';try{this.saved.emit(await this.api.put<any>('/employees/'+this.employeeId+'/probation-status',{statusId:this.value,version:this.version}));}catch(e){this.error=this.api.error(e);}finally{this.busy=false;this.cd.markForCheck();}}
}

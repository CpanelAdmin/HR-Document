import {LeaveTypesService} from '../../core/services/leave-types.service';
import {nextTableSort} from '../../shared/table-sort';
import {Component,inject,ChangeDetectorRef,DestroyRef,ViewChild} from '@angular/core';
import {CommonModule} from '@angular/common';import {FormsModule} from '@angular/forms';import {RouterLink} from '@angular/router';
import {Api} from '../../core/services/api.service';import {ListStateService} from '../../core/services/list-state.service';import {AdaptiveSelectComponent} from '../../shared/autocomplete/adaptive-select.component';import {LeavesComponent} from './leaves.component';
@Component({standalone:true,imports:[CommonModule,FormsModule,RouterLink,AdaptiveSelectComponent,LeavesComponent],templateUrl:'./leave-list.component.html',styleUrls:['../employee-assessments/assessments.css','./leave-list.component.css']})
export class LeaveListComponent{
 api=inject(Api);cd=inject(ChangeDetectorRef);rows:any[]=[];options:{value:string;label:string}[]=[];error='';loading=true;employeeId='';type='';from='';to='';page=1;size=10;sortKey='createdAt';ascending=false;applied={employeeId:'',type:'',from:'',to:''};types:string[]=[];leaveTypes=inject(LeaveTypesService);@ViewChild(LeavesComponent) details?:LeavesComponent;
 constructor(){inject(ListStateService).bind(this,'/app/leaves',['employeeId','type','from','to','applied','page','size','sortKey','ascending'],inject(DestroyRef));void this.load();}
 async load(){try{const [rows,employees,types]=await Promise.all([this.api.get<any[]>('/leaves'),this.api.get<any[]>('/employees'),this.leaveTypes.load()]);this.types=types.all;this.rows=rows;this.options=employees.map(e=>({value:e.id,label:e.employeeId+' · '+e.name}));}catch(e){this.error=this.api.error(e);}finally{this.loading=false;this.cd.markForCheck();}}
 search(){if(this.from&&this.to&&this.to<this.from){this.error='กรุณาเลือกช่วงวันที่ให้ถูกต้อง';return;}this.error='';this.applied={employeeId:this.employeeId,type:this.type,from:this.from,to:this.to};this.page=1;}
 clear(){this.employeeId=this.type=this.from=this.to='';this.search();}
 sort(key:string){const next=nextTableSort(key,this.sortKey==='createdAt'?null:this.sortKey,this.ascending);this.sortKey=next.key||'createdAt';this.ascending=next.key?next.ascending:false;this.page=1;}
 get filtered(){const f=this.applied;return this.rows.filter(r=>(!f.employeeId||r.employeeId===f.employeeId)&&(!f.type||r.leaveType===f.type)&&(!f.from||r.endDate>=f.from)&&(!f.to||r.startDate<=f.to)).sort((a,b)=>{const x=a[this.sortKey],y=b[this.sortKey];return (typeof x==='number'?x-y:String(x||'').localeCompare(String(y||''),'th'))*(this.ascending?1:-1);});}
 get pages(){return Math.max(1,Math.ceil(this.filtered.length/this.size));}get visible(){this.page=Math.min(this.page,this.pages);return this.filtered.slice((this.page-1)*this.size,this.page*this.size);}
}

import {SearchAutocompleteDirective} from '../../shared/autocomplete/search-autocomplete.directive';
import {nextTableSort} from '../../shared/table-sort';
import {ListStateService} from '../../core/services/list-state.service';
import {DestroyRef} from '@angular/core';
import {Component,inject,ChangeDetectorRef} from '@angular/core';
import {Router} from '@angular/router';
import {CommonModule} from '@angular/common';import {FormsModule} from '@angular/forms';
import {Api} from '../../core/services/api.service';import {Employee} from '../../core/models/employee.model';

interface Criterion{id:number;name:string;description:string;maxScore:number}
interface Topic{id:number;name:string;positiveExample:string;negativeExample:string;evaluationTopics:string}
interface Memo{id:string;employeeId:string;employeeCode:string;employeeName:string;department:string;date:string;kind:string;topicId:number;topic:string;evaluationTopics:string;details:string;recordedByName:string;version:number;createdAt?:string;updatedAt?:string}
@Component({standalone:true,imports:[SearchAutocompleteDirective,CommonModule,FormsModule],templateUrl:'./memos.component.html',styleUrl:'./memos.component.css'})
export class MemosComponent {
 router=inject(Router);
 openDetail(row:Memo){void this.router.navigate(['/app/memos',row.id]);}
 api=inject(Api);cd=inject(ChangeDetectorRef);employees:Employee[]=[];topics:Topic[]=[];records:Memo[]=[];
 loading=true;busy=false;error='';message='';editing=false;showErrors=false;detail:Memo|null=null;sortKey='';direction=1;
 page=1;pageSize=10;
 filters={query:'',kind:'',topic:'',from:'',to:''};applied={...this.filters};
 form={id:'',employeeId:'',date:'',kind:'positive',topicId:0,details:'',version:0};
 constructor(){inject(ListStateService).bind(this,'/app/memos',["filters","applied","page","pageSize","sortKey","direction"],inject(DestroyRef));void this.load();}
 async load(){this.loading=true;this.error='';try{const [employees,topics,records]=await Promise.all([this.api.get<Employee[]>('/employees'),this.api.get<Topic[]>('/memos/topics'),this.api.get<Memo[]>('/memos')]);this.employees=employees;this.topics=topics;this.records=records;}catch(e){this.error=this.api.error(e);}finally{this.loading=false;this.cd.markForCheck();}}
 get employeeOptions(){return this.employees.map(e=>({value:e.id,label:e.employeeId+' · '+e.name}));}
 get selectedEmployee(){return this.employees.find(e=>e.id===this.form.employeeId);}
 get selectedTopic(){return this.topics.find(t=>t.id===Number(this.form.topicId));}
 get exampleText(){return this.form.kind==='positive'?this.selectedTopic?.positiveExample:this.selectedTopic?.negativeExample;}
 get invalidDates(){return !!this.filters.from&&!!this.filters.to&&this.filters.from>this.filters.to;}
 apply(){if(!this.invalidDates){this.applied={...this.filters};this.page=1;}}
 clear(){this.filters={query:'',kind:'',topic:'',from:'',to:''};this.apply();this.sortKey='';}
 get rows(){const f=this.applied,q=f.query.trim().toLowerCase();const rows=this.records.filter(r=>(!q||(r.employeeCode+' '+r.employeeName+' '+r.details).toLowerCase().includes(q))&&(!f.kind||r.kind===f.kind)&&(!f.topic||r.topicId===Number(f.topic))&&(!f.from||r.date>=f.from)&&(!f.to||r.date<=f.to));rows.sort((a,b)=>String(b.createdAt??'').localeCompare(String(a.createdAt??''))||b.id.localeCompare(a.id));if(this.sortKey)rows.sort((a,b)=>String((a as any)[this.sortKey]).localeCompare(String((b as any)[this.sortKey]),'th',{numeric:true})*this.direction);return rows;}
 get positive(){return this.rows.filter(r=>r.kind==='positive').length;}get negative(){return this.rows.filter(r=>r.kind==='negative').length;}
 get pageCount(){return Math.max(1,Math.ceil(this.rows.length/this.pageSize));}
 get pagedRows(){return this.rows.slice((this.page-1)*this.pageSize,this.page*this.pageSize);}
 get rangeStart(){return this.rows.length?(this.page-1)*this.pageSize+1:0;}
 get rangeEnd(){return Math.min(this.page*this.pageSize,this.rows.length);}
 changePage(value:number){this.page=Math.min(this.pageCount,Math.max(1,value));}
 sort(key:string){const next=nextTableSort(key,this.sortKey||null,this.direction===1);this.sortKey=next.key||'';this.direction=next.ascending?1:-1;this.page=1;}
 arrow(key:string){return this.sortKey===key?(this.direction===1?'ascending':'descending'):'none';}
 start(){void this.router.navigate(['/app/memos/new']);}
}

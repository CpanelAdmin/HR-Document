import { RouterLink } from '@angular/router';
import { Component, Input, OnChanges, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Api } from '../../../core/services/api.service';
import { EmploymentChange } from '../../../core/models/employment-change.model';
@Component({selector:'app-employment-history',standalone:true,imports:[CommonModule,RouterLink],templateUrl:'./employment-history.component.html'})
export class EmploymentHistoryComponent implements OnChanges {
 @Input({required:true}) employeeId!:string;
 @Input() detailed=false; @Input() refresh=0;
 api=inject(Api);cd=inject(ChangeDetectorRef);rows:EmploymentChange[]=[];loading=false;error='';filter='all';
 async ngOnChanges(){this.loading=true;this.error='';try{this.rows=await this.api.get<EmploymentChange[]>('/employees/'+this.employeeId+'/employment-history');}catch(e){this.error=this.api.error(e);}finally{this.loading=false;this.cd.markForCheck();}}
 count(type:string){return this.rows.filter(r=>type==='all'||type==='department'&&r.oldDepartment!==r.newDepartment||type==='position'&&r.oldPosition!==r.newPosition||type==='salary'&&r.oldSalary!==r.newSalary).length;}
 round(row:EmploymentChange){return this.rows.length-this.rows.findIndex(r=>r.id===row.id);}
 get filtered(){return this.rows.filter(r=>this.filter==='all'||this.filter==='department'&&r.oldDepartment!==r.newDepartment||this.filter==='position'&&r.oldPosition!==r.newPosition||this.filter==='salary'&&r.oldSalary!==r.newSalary);}
}

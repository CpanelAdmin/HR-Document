import { Component, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Api } from '../../../core/services/api.service';
import { Employee } from '../../../core/models/employee.model';
import { EmploymentHistoryComponent } from '../employment-history/employment-history.component';
@Component({standalone:true,imports:[CommonModule,RouterLink,EmploymentHistoryComponent],templateUrl:'./employment-detail.component.html'})
export class EmploymentDetailComponent {
 api=inject(Api);cd=inject(ChangeDetectorRef);route=inject(ActivatedRoute);
 employee:Employee|null=null;loading=true;error='';employeeId='';
 constructor(){this.route.paramMap.pipe(takeUntilDestroyed()).subscribe(async params=>{
 const id=params.get('id')||'';this.employeeId=id;this.employee=null;this.loading=true;this.error='';
 try{const employees=await this.api.get<Employee[]>('/employees');if(this.employeeId!==id)return;this.employee=employees.find(e=>e.id===id)||null;if(!this.employee)this.error='ไม่พบพนักงาน';}
 catch(e){if(this.employeeId===id)this.error=this.api.error(e);}finally{if(this.employeeId===id){this.loading=false;this.cd.markForCheck();}}
 });}
}

import {SearchAutocompleteDirective} from '../../../shared/autocomplete/search-autocomplete.directive';
import { Component, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Api } from '../../../core/services/api.service';
import { Employee } from '../../../core/models/employee.model';
@Component({standalone:true,imports:[SearchAutocompleteDirective,CommonModule,ReactiveFormsModule,RouterLink],templateUrl:'./employment-change.component.html'})
export class EmploymentChangeComponent {
 api=inject(Api);cd=inject(ChangeDetectorRef);route=inject(ActivatedRoute);router=inject(Router);fb=inject(FormBuilder);
 employee:Employee|null=null;departments:{name:string}[]=[];busy=false;loading=true;error='';
 today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 form=this.fb.group({department:this.fb.nonNullable.control(''),position:this.fb.nonNullable.control('',Validators.maxLength(160)),salary:new FormControl<number|null>(null,[Validators.min(0),Validators.max(999999999.99)]),effectiveDate:this.fb.nonNullable.control(this.today,Validators.required),reason:this.fb.nonNullable.control('',[Validators.required,Validators.maxLength(1000)])});
 constructor(){this.load();}
 async load(){try{const id=this.route.snapshot.paramMap.get('id');const [employees,departments]=await Promise.all([this.api.get<Employee[]>('/employees'),this.api.get<{name:string}[]>('/departments')]);this.employee=employees.find(e=>e.id===id)||null;this.departments=departments;if(!this.employee){this.error='ไม่พบพนักงาน';return;}this.form.patchValue(this.employee);}catch(e){this.error=this.api.error(e);}finally{this.loading=false;this.cd.markForCheck();}}
 get missingDepartment(){const value=this.employee?.department;return value&&!this.departments.some(d=>d.name===value)?value:null;}
 get changed(){const e=this.employee,v=this.form.getRawValue();return !!e&&(e.department!==v.department.trim()||e.position!==v.position.trim()||e.salary!==v.salary);}
 async save(){this.form.markAllAsTouched();if(!this.employee||this.form.invalid||!this.changed)return;this.busy=true;this.error='';try{await this.api.post('/employees/'+this.employee.id+'/employment-changes',{...this.form.getRawValue(),expectedVersion:this.employee.employmentVersion});await this.router.navigate(['/app/employees',this.employee.id]);}catch(e){this.error=this.api.error(e);}finally{this.busy=false;this.cd.markForCheck();}}
}

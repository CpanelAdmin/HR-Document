import {ProbationStatusComponent} from './probation-status.component';
import {ForeignEmployeeFieldsComponent} from '../../../shared/foreign-employee-fields/foreign-employee-fields.component';
import {ForeignWorkerComponent} from '../foreign-worker/foreign-worker.component';
import {LeavesComponent} from '../../leaves/leaves.component';

import { personalProfileControls, validPersonalDate, validBirth } from '../../../shared/employee-fields/personal-profile-controls';
import { EmploymentHistoryComponent } from '../employment-history/employment-history.component';
import { EmployeeActivityComponent } from '../employee-activity/employee-activity.component';
import { CommonModule } from '@angular/common';
import { Component, inject, ChangeDetectorRef } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Api } from '../../../core/services/api.service';
import { Employee } from '../../../core/models/employee.model';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EmployeeFieldsComponent } from '../../../shared/employee-fields/employee-fields.component';
@Component({ standalone: true, imports: [ProbationStatusComponent,ForeignEmployeeFieldsComponent,ForeignWorkerComponent,LeavesComponent,EmploymentHistoryComponent,EmployeeActivityComponent,CommonModule, ReactiveFormsModule, EmployeeFieldsComponent], templateUrl: './employee-detail.component.html' })
export class EmployeeDetailComponent {
    cd = inject(ChangeDetectorRef);
    api = inject(Api);
    route = inject(ActivatedRoute);
    fb = inject(FormBuilder);
    employees: Employee[] = [];
    employee: Employee | null = null;
    busy = false;
    error = '';
    saved = false;
    editing = false;
    activityRefresh = 0;foreignRefresh=0;
    workerType:string|null=null;
    get isForeignWorker(){return this.workerType!==null?this.workerType!=='thai':!!this.employee?.nationality&&!['ไทย','Thai','thai'].includes(this.employee.nationality);}

    departments: {
        name: string;
    }[] = [];
    form = this.fb.nonNullable.group({ ...personalProfileControls(), employeeId: [{value: '', disabled: true}], name: ['', Validators.maxLength(160)], nick: [''], department: [''], position: [''], phone: [''], address: [''], start: [''], resignationDate: ['',validPersonalDate], resignationCompliance: [''], socialSecurityStatus: [''], birth: ['', validBirth], manager: [''], education: [''], emergency: [''] });
    constructor() { this.api.get<{
        name: string;
    }[]>('/departments').then(d => { this.departments = d; this.cd.markForCheck(); }).catch(e => { this.error = this.api.error(e); this.cd.markForCheck(); }); this.route.paramMap.pipe(takeUntilDestroyed()).subscribe(async (params) => { this.error = ''; try {
        this.employee = null;
        this.workerType=null;
        this.saved = false;
        this.editing = false;
        this.form.disable({emitEvent:false});
        this.employees = this.api.canManageEmployees ? await this.api.get<Employee[]>('/employees') : [await this.api.get<Employee>('/auth/me')];
        const id = params.get('id');
        this.employee = id ? this.employees.find(e => e.id === id) || null : null;
        if (id && !this.employee)
            this.error = 'ไม่พบพนักงาน';
        if (this.employee)
            this.form.patchValue(this.employee);
        this.form.controls.department.disable();
        this.form.controls.position.disable();
        this.cd.markForCheck();
    }
    catch (e) {
        this.error = this.api.error(e);
    } }); }
    async foreignSaved(type:string){this.workerType=type;if(!this.employee)return;try{const rows=await this.api.get<Employee[]>('/employees');const fresh=rows.find(e=>e.id===this.employee!.id);if(!fresh)throw Error('ไม่พบพนักงาน');this.employee=fresh;this.form.patchValue({position:fresh.position,nationality:fresh.nationality});if(this.api.user()?.id===fresh.id)this.api.user.set(fresh);this.activityRefresh++;}catch(e){this.error=this.api.error(e);}finally{this.cd.markForCheck();}}
    probationSaved(status:{probationStatusId:number;probationVersion:number}){if(!this.employee)return;this.employee={...this.employee,...status,positionDisplay:this.employee.position+(status.probationStatusId===1?' (ยังไม่ผ่านโปร)':'')};this.activityRefresh++;}
    edit() {
        if (!this.employee || this.busy) return;
        this.saved = false; this.error = ''; this.editing = true;
        this.form.enable();
        if (!this.api.canManageEmployees) {this.form.controls.resignationDate.disable();this.form.controls.resignationCompliance.disable();this.form.controls.socialSecurityStatus.disable();}
        this.form.controls.employeeId.disable();
        this.form.controls.department.disable();
        if(this.isForeignWorker&&this.api.canManageEmployees)this.form.controls.position.enable();else this.form.controls.position.disable();
    }
    cancelEdit() {
        if (!this.employee || this.busy) return;
        this.form.reset(this.employee);
        this.form.disable(); this.editing = false; this.saved = false; this.error = '';
    }
    async save() { this.form.markAllAsTouched(); if (this.busy || !this.editing || this.form.disabled || this.form.invalid || !this.employee)
        return; this.busy = true; this.saved = false; this.error = ''; try {
        this.employee = await this.api.put<Employee>('/employees/' + this.employee.id, {...this.form.getRawValue(),expectedEmploymentVersion:this.employee.employmentVersion});
        if (this.api.user()?.id === this.employee.id)
            this.api.user.set(this.employee);
        this.form.patchValue(this.employee);
        this.form.disable();
        this.editing = false; this.form.markAsPristine();
        this.saved = true; this.activityRefresh++;this.foreignRefresh++;
    }
    catch (e) {
        this.error = this.api.error(e);
    }
    finally {
        this.busy = false;
        this.cd.markForCheck();
    } }
}

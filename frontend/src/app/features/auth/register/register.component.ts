import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, ChangeDetectorRef } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api } from '../../../core/services/api.service';
import { AuthLayoutComponent } from '../../../layouts/auth-layout/auth-layout.component';
@Component({ standalone: true, imports: [ReactiveFormsModule, RouterLink, AuthLayoutComponent], templateUrl: './register.component.html' })
export class RegisterComponent {
    cd = inject(ChangeDetectorRef);
    api = inject(Api);
    fb = inject(FormBuilder);
    busy = false;
    error = '';
    success = false;
    showPassword = false;
    emailChecking = false;
    emailTaken = false;
    emailCheckError = '';
    private emailRequest = 0;
    resetEmailCheck() { this.emailRequest++; this.emailTaken=false; this.emailCheckError=''; this.emailChecking=false; }
    async checkEmail(): Promise<boolean> {
        const control=this.form.controls.email;
        control.setValue(control.value.trim(), {emitEvent:false});
        this.emailTaken=false; this.emailCheckError='';
        const request=++this.emailRequest, email=control.value;
        if(control.invalid) { this.emailChecking=false; return false; }
        this.emailChecking=true;
        try { const result=await this.api.post<{available:boolean}>('/auth/check-email',{email});
            if(request!==this.emailRequest||email!==control.value)return false;
            this.emailTaken=!result.available;return result.available;
        } catch(e) { if(request===this.emailRequest)this.emailCheckError=this.api.error(e);return false; }
        finally { if(request===this.emailRequest){this.emailChecking=false;this.cd.markForCheck();} }
    }
    form = this.fb.nonNullable.group({employeeId:['',[Validators.required,Validators.maxLength(50),Validators.pattern(/.*\S.*/)]],email:['',[Validators.required,Validators.email,Validators.maxLength(254)]],password:['',[Validators.required,Validators.maxLength(128)]],confirm:['',Validators.required]});
    invalid(name: string) { const c = this.form.get(name); return !!c?.invalid && c.touched; }
    async submit() { if(this.busy||this.emailChecking)return; this.error = ''; this.form.markAllAsTouched(); if (this.form.invalid) return; if (this.form.controls.password.value !== this.form.controls.confirm.value) {
        this.error = 'รหัสผ่านทั้งสองช่องไม่ตรงกัน';
        return;
    } this.busy = true; try {
        const { confirm, ...data } = this.form.getRawValue();
        await this.api.post('/auth/register', data);
        this.form.controls.password.reset();
        this.form.controls.confirm.reset();
        this.success = true;
    }
    catch (e) {
        if((e as HttpErrorResponse).error?.code==='email_taken') { this.emailTaken=true; this.form.controls.email.markAsTouched(); }
        else this.error = this.api.error(e);
    }
    finally {
        this.busy = false;
        this.cd.markForCheck();
    } }
}

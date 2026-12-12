import { Component, inject, ChangeDetectorRef } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api } from '../../../core/services/api.service';
import { AuthLayoutComponent } from '../../../layouts/auth-layout/auth-layout.component';
@Component({standalone:true,imports:[ReactiveFormsModule,RouterLink,AuthLayoutComponent],templateUrl:'./forgot-password.component.html'})
export class ForgotPasswordComponent {
 api=inject(Api);cd=inject(ChangeDetectorRef);fb=inject(FormBuilder);busy=false;error='';success=false;message='';
 form=this.fb.nonNullable.group({employeeId:['',[Validators.required,Validators.maxLength(50)]],name:['',[Validators.required,Validators.maxLength(160)]],email:['',[Validators.required,Validators.email,Validators.maxLength(254)]]});
 async submit(){if(this.busy)return;this.form.markAllAsTouched();if(this.form.invalid)return;this.busy=true;this.error='';try{const result=await this.api.post<{message:string}>('/auth/recovery-request',this.form.getRawValue());this.message=result.message;this.success=true;}catch(e){this.error=this.api.error(e);}finally{this.busy=false;this.cd.markForCheck();}}
}

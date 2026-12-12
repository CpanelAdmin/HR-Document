import { Component, inject, ChangeDetectorRef } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../../../core/services/api.service';
import { AuthLayoutComponent } from '../../../layouts/auth-layout/auth-layout.component';
@Component({ standalone: true, imports: [ReactiveFormsModule, RouterLink, AuthLayoutComponent], templateUrl: './login.component.html' })
export class LoginComponent {
    cd = inject(ChangeDetectorRef);
    api = inject(Api);
    router = inject(Router);
    fb = inject(FormBuilder);
    busy = false;
    error = '';
    showPassword = false;
    loginForm = this.fb.nonNullable.group({ employeeId: ['', [Validators.required, Validators.maxLength(50)]], password: ['', Validators.required] });
    async login() { this.error = ''; this.loginForm.markAllAsTouched(); if (this.loginForm.invalid)
        return; this.busy = true; try {
        await this.api.login(this.loginForm.controls.employeeId.value, this.loginForm.controls.password.value);
        this.loginForm.controls.password.reset();
        await this.router.navigateByUrl(this.api.isTrainer()&&!this.api.canManageEmployees?'/app/training-assessments':'/app/create');
    }
    catch (e) {
        this.error = this.api.error(e);
    }
    finally {
        this.busy = false;
        this.cd.markForCheck();
    } }
}

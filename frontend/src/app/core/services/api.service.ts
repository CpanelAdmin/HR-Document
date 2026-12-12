import {LanguageService} from './language.service';
import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { Employee } from '../models/employee.model';
@Injectable({ providedIn: 'root' })
export class Api {
    private http = inject(HttpClient);language=inject(LanguageService);isTrainer=signal(false);
    async trainingAccess(){const access=await this.get<{isTrainer:boolean}>('/training-assessments/access');this.isTrainer.set(access.isTrainer);await this.language.load();if(this.user())this.language.useUser(this.user()!.id,access.isTrainer);}

    user = signal<Employee | null>(null);
    get canManageEmployees() { return this.user()?.roles.some(r => ['Admin','HR','EmployeeManager'].includes(r)) ?? false; }
    get<T>(path: string) { return firstValueFrom(this.http.get<T>('/api' + path)); }
    post<T>(path: string, data: unknown) { return firstValueFrom(this.http.post<T>('/api' + path, data, { headers: { 'X-Docflow-Request': '1' } })); }
    put<T>(path: string, data: unknown) { return firstValueFrom(this.http.put<T>('/api' + path, data, { headers: { 'X-Docflow-Request': '1' } })); }
    file(path: string) { return firstValueFrom(this.http.get('/api' + path, { responseType: 'arraybuffer' })); }
    async session() { try {
        this.user.set(await this.get<Employee>('/auth/me'));await this.trainingAccess();
        return true;
    }
    catch {
        this.user.set(null);this.isTrainer.set(false);
        return false;
    } }
    async login(employeeId: string, password: string) { this.user.set(await this.post<Employee>('/auth/login', { employeeId: employeeId.trim(), password })); await this.trainingAccess(); }
    async logout() { await this.post('/auth/logout', {}); this.user.set(null);this.isTrainer.set(false); }
    error(e: unknown) { const err = e as HttpErrorResponse; return err.status === 0 ? 'เชื่อมต่อระบบไม่ได้ กรุณาลองใหม่' : err.status === 429 ? 'ทำรายการบ่อยเกินไป กรุณารอสักครู่' : err.error?.message || 'ทำรายการไม่สำเร็จ กรุณาลองใหม่'; }
}

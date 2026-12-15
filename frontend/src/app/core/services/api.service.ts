import {LanguageService} from './language.service';
import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { Employee } from '../models/employee.model';
@Injectable({ providedIn: 'root' })
export class Api {
    private http = inject(HttpClient);language=inject(LanguageService);isTrainer=signal(false);
    async trainingAccess(){if(!this.baseManager&&!this.canScreen('training')&&!this.canScreen('grade')){this.isTrainer.set(false);return;}const access=await this.get<{isTrainer:boolean}>('/training-assessments/access');this.isTrainer.set(access.isTrainer);await this.language.load();if(this.user())this.language.useUser(this.user()!.id,access.isTrainer);}

    user = signal<Employee | null>(null);
    screenGrants=signal<Record<string,string>>({});
 get baseManager(){return this.user()?.roles.some(r=>['Admin','HR'].includes(r))??false;}
 get canManageEmployees(){return this.baseManager||Object.keys(this.screenGrants()).length>0;}
 screenFor(url:string){const p=url.split(/[?#]/)[0].replace(/^\/app\/?/,'');if(p.startsWith('training-assessments/grade'))return 'grade';const key=p.split('/')[0];return ({'employee-assessments':'annual','probation-assessments':'probation','training-assessments':'training','document-tracking':'tracking','document-archive':'archive','assessment-topics':'topics','assessment-master':'master','document-catalog':'catalog'} as Record<string,string>)[key]||(p.startsWith('reports/foreign-workers')?'foreign-report':p.startsWith('reports/employment-dates')?'employment-report':key);}
 canScreen(key:string,write=false){if(this.user()?.roles.includes('Admin'))return true;if(this.baseManager&&!['topics','master','catalog','templates','permissions','recovery'].includes(key))return true;return this.screenGrants()[key]==='write'||!write&&this.screenGrants()[key]==='read';}
 canRoute(url:string){if(url.split(/[?#]/)[0]==='/app/employees/'+this.user()?.id)return true;return this.canScreen(this.screenFor(url),/\/(new|employment-change)(?:[/?#]|$)/.test(url));}
 async loadScreenAccess(){this.screenGrants.set(await this.get<Record<string,string>>('/auth/screen-access'));}
    get<T>(path: string) { return firstValueFrom(this.http.get<T>('/api' + path)); }
    post<T>(path: string, data: unknown) { return firstValueFrom(this.http.post<T>('/api' + path, data, { headers: { 'X-Docflow-Request': '1' } })); }
    put<T>(path: string, data: unknown) { return firstValueFrom(this.http.put<T>('/api' + path, data, { headers: { 'X-Docflow-Request': '1' } })); }
    file(path: string) { return firstValueFrom(this.http.get('/api' + path, { responseType: 'arraybuffer' })); }
    async session() { try {
        this.user.set(await this.get<Employee>('/auth/me'));await this.loadScreenAccess();await this.trainingAccess();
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

import {SearchAutocompleteDirective} from '../../shared/autocomplete/search-autocomplete.directive';
import {ListStateService} from '../../core/services/list-state.service';
import {DestroyRef} from '@angular/core';
import {Component,inject,ChangeDetectorRef} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute,Router,RouterLink} from '@angular/router';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {Api} from '../../core/services/api.service';
interface AccessUser {id:string;employeeId:string;name:string;department:string;position:string;roles:string[];history?:{id:string;recordedAt:string;actorName:string;changes:string}[]}
@Component({standalone:true,imports:[SearchAutocompleteDirective,CommonModule,FormsModule,RouterLink],templateUrl:'./access.component.html',styleUrl:'./access.component.css'})
export class AccessComponent {
 api=inject(Api);route=inject(ActivatedRoute);router=inject(Router);cd=inject(ChangeDetectorRef);
 users:AccessUser[]=[];person:AccessUser|null=null;loading=true;saving=false;error='';message='';query='';department='';roleFilter='';selectedRole='Employee';tab='users';private epoch=0;
 roles=[{key:'Employee',name:'ผู้ใช้ทั่วไป',description:'ดูข้อมูลพนักงานของตนเองและพิมพ์เอกสารที่เปิดสิทธิ์'},{key:'HR',name:'ฝ่ายบุคคล (HR)',description:'จัดการข้อมูลพนักงาน ประวัติการทำงาน และเอกสารรับกลับ'},{key:'EmployeeManager',name:'ผู้จัดการข้อมูลพนักงาน',description:'จัดการพนักงานและเอกสารได้เช่นเดียวกับ HR'},{key:'Admin',name:'ผู้ดูแลระบบ',description:'จัดการทุกส่วน รวมถึงแม่แบบ คำขอกู้บัญชี และสิทธิ์ผู้ใช้'}];
 capabilities=[{name:'ดูและแก้ไขข้อมูลพนักงานของตนเอง',allowed:['Employee','HR','EmployeeManager','Admin']},{name:'พิมพ์เอกสารตามสิทธิ์ของแม่แบบ',allowed:['Employee','HR','EmployeeManager','Admin']},{name:'ดูและแก้ไขข้อมูลพนักงานทุกคน',allowed:['HR','EmployeeManager','Admin']},{name:'ดูประวัติและปรับแผนก / ตำแหน่ง / เงินเดือน',allowed:['HR','EmployeeManager','Admin']},{name:'ติดตาม รับเอกสารกลับ และยกเลิกรายการ',allowed:['HR','EmployeeManager','Admin']},{name:'ดูคลังเอกสารและพิมพ์ซ้ำ',allowed:['HR','EmployeeManager','Admin']},{name:'ดูรายงานสรุปพนักงาน',allowed:['HR','EmployeeManager','Admin']},{name:'จัดการแม่แบบเอกสาร',allowed:['Admin']},{name:'จัดการคำขอกู้บัญชี',allowed:['Admin']},{name:'จัดการสิทธิ์ผู้ใช้',allowed:['Admin']}];
 constructor(){inject(ListStateService).bind(this,'/app/permissions',["query","department","roleFilter","tab"],inject(DestroyRef));this.route.paramMap.pipe(takeUntilDestroyed()).subscribe(()=>void this.load());}
 async load(){const epoch=++this.epoch;this.loading=true;this.error='';this.person=null;try{const id=this.route.snapshot.paramMap.get('id');if(id){const person=await this.api.get<AccessUser>('/admin/access-users/'+id);if(epoch!==this.epoch)return;this.person=person;this.selectedRole=this.primary(person);}else{const users=await this.api.get<AccessUser[]>('/admin/access-users');if(epoch!==this.epoch)return;this.users=users;}}catch(e){if(epoch===this.epoch)this.error=this.api.error(e);}finally{if(epoch===this.epoch){this.loading=false;this.cd.markForCheck();}}}
 primary(u:AccessUser){return ['Admin','HR','EmployeeManager','Employee'].find(r=>u.roles.includes(r))||'Employee';}
 roleName(key:string){return this.roles.find(r=>r.key===key)?.name||key;}
 roleNames(roles:string[]){const meaningful=roles.filter(r=>r!=='Employee');return (meaningful.length?meaningful:['Employee']).map(r=>this.roleName(r)).join(', ');}
 get departments(){return [...new Set(this.users.map(u=>u.department).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'th'));}
 get filtered(){const q=this.query.trim().toLowerCase();return this.users.filter(u=>(!this.department||u.department===this.department)&&(!this.roleFilter||this.primary(u)===this.roleFilter)&&[u.name,u.employeeId,u.department].join(' ').toLowerCase().includes(q));}
 count(role:string){return this.users.filter(u=>this.primary(u)===role).length;}
 get own(){return this.person?.id===this.api.user()?.id;}
 get changed(){return !!this.person&&this.selectedRole!==this.primary(this.person);}
 get allowed(){return this.capabilities.filter(c=>c.allowed.includes(this.selectedRole));}
 historyRoles(value:string,part:'before'|'after'){try{return this.roleNames(JSON.parse(value)[part]||[]);}catch{return '—';}}
 open(user:AccessUser,event:Event){if((event.target as HTMLElement).closest('a,button'))return;event.preventDefault();void this.router.navigate(['/app/permissions',user.id]);}
 async save(){if(!this.person||this.own||!this.changed||this.saving)return;this.saving=true;this.error='';this.message='';try{await this.api.put('/admin/access-users/'+this.person.id,{role:this.selectedRole,expectedRoles:this.person.roles});this.message='บันทึกสิทธิ์แล้ว ผู้ใช้ต้องเข้าสู่ระบบใหม่เพื่อใช้งาน';await this.load();}catch(e){this.error=this.api.error(e);}finally{this.saving=false;this.cd.markForCheck();}}
}

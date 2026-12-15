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
 screenSettings:any=null;
 users:AccessUser[]=[];person:AccessUser|null=null;loading=true;saving=false;error='';message='';query='';department='';roleFilter='';selectedRole='Employee';tab='users';private epoch=0;
 roles=[{key:'CEO',name:'CEO',description:'จัดการทุกส่วนเทียบเท่าผู้ดูแลระบบ รวมถึงสิทธิ์และการตั้งค่า'},{key:'Employee',name:'ผู้ใช้ทั่วไป',description:'เข้าข้อมูลส่วนตัวและดูประวัติ MEMO ใบเตือน การลา มาสาย และผลประเมินของตนเอง'},{key:'HR',name:'ฝ่ายบุคคล (HR)',description:'จัดการข้อมูลพนักงาน ประวัติการทำงาน และเอกสารรับกลับ'},{key:'Admin',name:'ผู้ดูแลระบบ',description:'จัดการทุกส่วน รวมถึงแม่แบบ คำขอกู้บัญชี และสิทธิ์ผู้ใช้'}];
 capabilities=[{name:'ดูและแก้ไขข้อมูลพนักงานของตนเอง',allowed:['CEO','Employee','HR','Admin']},{name:'พิมพ์เอกสารตามสิทธิ์ของแม่แบบ',allowed:['CEO','HR','Admin']},{name:'ดูและแก้ไขข้อมูลพนักงานทุกคน',allowed:['CEO','HR','Admin']},{name:'ดูประวัติและปรับแผนก / ตำแหน่ง / เงินเดือน',allowed:['CEO','HR','Admin']},{name:'ติดตาม รับเอกสารกลับ และยกเลิกรายการ',allowed:['CEO','HR','Admin']},{name:'ดูคลังเอกสารและพิมพ์ซ้ำ',allowed:['CEO','HR','Admin']},{name:'ดูรายงานสรุปพนักงาน',allowed:['CEO','HR','Admin']},{name:'จัดการแม่แบบเอกสาร',allowed:['CEO','Admin']},{name:'จัดการคำขอกู้บัญชี',allowed:['CEO','Admin']},{name:'จัดการสิทธิ์ผู้ใช้',allowed:['CEO','Admin']}];
 constructor(){inject(ListStateService).bind(this,'/app/permissions',["query","department","roleFilter","tab"],inject(DestroyRef));this.route.paramMap.pipe(takeUntilDestroyed()).subscribe(()=>void this.load());}
 async load(){const epoch=++this.epoch;this.loading=true;this.error='';this.person=null;try{const id=this.route.snapshot.paramMap.get('id');if(id){const person=await this.api.get<AccessUser>('/admin/access-users/'+id);if(epoch!==this.epoch)return;this.person=person;this.selectedRole=this.primary(person);this.screenSettings=await this.api.get<any>('/admin/access-users/'+id+'/screens');}else{const users=await this.api.get<AccessUser[]>('/admin/access-users');if(epoch!==this.epoch)return;this.users=users;}}catch(e){if(epoch===this.epoch)this.error=this.api.error(e);}finally{if(epoch===this.epoch){this.loading=false;this.cd.markForCheck();}}}
 async saveScreens(){if(!this.person||this.own||this.saving)return;this.saving=true;this.error='';try{const grants=Object.fromEntries(Object.entries(this.screenSettings.grants).filter(([_,v])=>v));const result=await this.api.put<any>('/admin/access-users/'+this.person.id+'/screens',{version:this.screenSettings.version,grants});this.screenSettings.version=result.version;this.message='บันทึกสิทธิ์รายหน้าจอแล้ว';}catch(e){this.error=this.api.error(e);}finally{this.saving=false;this.cd.markForCheck();}}
 primary(u:AccessUser){return ['CEO','Admin','HR','Employee'].find(r=>u.roles.includes(r))||'Employee';}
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

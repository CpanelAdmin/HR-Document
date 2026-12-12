import { Component, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';import { FormsModule } from '@angular/forms';import { ActivatedRoute, RouterLink, Router } from '@angular/router';import { takeUntilDestroyed } from '@angular/core/rxjs-interop';import { Api } from '../../../core/services/api.service';
interface Recovery {id:string;employeeCode:string;fullName:string;email:string;status:string;createdAt:string;reviewedAt:string|null}
@Component({standalone:true,imports:[CommonModule,FormsModule,RouterLink],templateUrl:'./recovery-management.component.html'})
export class RecoveryManagementComponent {
 api=inject(Api);cd=inject(ChangeDetectorRef);route=inject(ActivatedRoute);router=inject(Router);rows:Recovery[]=[];selected:Recovery|null=null;detail=false;loading=true;busy=false;error='';password='';confirm='';verified=false;showPassword=false;showConfirm=false;
 constructor(){this.route.paramMap.pipe(takeUntilDestroyed()).subscribe(()=>{void this.load();});}
 async load(){const id=this.route.snapshot.paramMap.get('id');this.detail=!!id;this.showPassword=false;this.showConfirm=false;this.password='';this.confirm='';this.verified=false;this.error='';this.loading=true;try{this.rows=await this.api.get<Recovery[]>('/admin/recovery-requests');this.selected=this.rows.find(r=>r.id===id)||null;if(this.detail&&!this.selected)this.error='ไม่พบคำขอ';}catch(e){this.error=this.api.error(e);}finally{this.loading=false;this.cd.markForCheck();}}
 async review(approve:boolean){if(!this.selected||this.busy)return;if(approve&&(!this.verified||!this.password||this.password!==this.confirm)){this.error='กรุณายืนยันว่าตรวจสอบตัวตนแล้ว และกรอกรหัสผ่านทั้งสองช่องให้ตรงกัน';return;}this.busy=true;this.error='';try{await this.api.post('/admin/recovery-requests/'+this.selected.id+'/review',{approve,password:approve?this.password:null});this.password='';this.confirm='';await this.router.navigateByUrl('/app/recovery');}catch(e){this.error=this.api.error(e);}finally{this.busy=false;this.cd.markForCheck();}}
 status(value:string){return value==='pending'?'รอตรวจสอบ':value==='approved'?'ตั้งรหัสผ่านแล้ว':'ปฏิเสธแล้ว';}
}

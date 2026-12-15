import { Component, inject, ChangeDetectorRef,AfterViewInit,OnDestroy,ElementRef } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { Api } from '../../core/services/api.service';
import { SidebarComponent } from '../sidebar/sidebar.component';
import { HeaderComponent } from '../header/header.component';
@Component({ standalone: true, imports: [RouterOutlet, SidebarComponent, HeaderComponent], templateUrl: './app-shell.component.html' })
export class AppShellComponent implements AfterViewInit,OnDestroy {
 host=inject<ElementRef<HTMLElement>>(ElementRef);observer?:MutationObserver;locked=new Set<HTMLButtonElement>();
 ngAfterViewInit(){this.observer=new MutationObserver(()=>this.applyReadOnly());this.observer.observe(this.host.nativeElement,{childList:true,subtree:true});this.applyReadOnly();}
 ngOnDestroy(){this.observer?.disconnect();}
 applyReadOnly(){const readOnly=this.router.url.split(/[?#]/)[0]!=='/app/employees/'+this.api.user()?.id&&!this.api.canScreen(this.api.screenFor(this.router.url),true);if(!readOnly){for(const b of this.locked)b.disabled=false;this.locked.clear();return;}for(const b of Array.from(this.host.nativeElement.querySelectorAll<HTMLButtonElement>('button'))){if(!b.disabled&&/บันทึก|เพิ่ม|แก้ไข|นำเข้า|สร้าง|แนบ|ยกเลิกรายการ|รับเอกสาร|แปลเป็น|พิมพ์/.test(b.textContent||'')){b.disabled=true;this.locked.add(b);}}}

    cd = inject(ChangeDetectorRef);
    api = inject(Api);
    router = inject(Router);
    error = '';
    async logout() { try {
        await this.api.logout();
        await this.router.navigateByUrl('/login');
    }
    catch (e) {
        this.error = this.api.error(e);
        this.cd.markForCheck();
    } }
}

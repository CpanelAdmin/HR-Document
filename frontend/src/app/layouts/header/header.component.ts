import {backRouteFor} from '../../core/services/back-route';
import {Api} from '../../core/services/api.service';
import {LanguageService} from '../../core/services/language.service';
import {PageBackService} from '../../core/services/page-back.service';
import { Component, Input, Output, EventEmitter, HostListener, ElementRef, ViewChild, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, NavigationEnd } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Employee } from '../../core/models/employee.model';
@Component({ selector: 'app-header', standalone: true, imports: [RouterLink, RouterLinkActive], templateUrl: './header.component.html' })
export class HeaderComponent {
 api=inject(Api);language=inject(LanguageService);
    pageBack=inject(PageBackService);
    get backDisabled(){const action=this.pageBack.action();return action?action.disabled():!this.backRoute;}
    @Input() user: Employee | null = null;
    mobileGroup='';
 get canManageEmployees(){return this.user?.roles.some(r=>['Admin','HR','EmployeeManager'].includes(r))??false;}
 toggleGroup(group:string){this.open=false;this.mobileGroup=this.mobileGroup===group?'':group;}
 closeNavigation(event:MouseEvent){if((event.target as HTMLElement).closest('a'))this.mobileGroup='';}
    @Output() logout = new EventEmitter<void>();
    @ViewChild('accountButton') accountButton?: ElementRef<HTMLButtonElement>;
    private host = inject(ElementRef);
    private router = inject(Router);
    constructor() {
        this.router.events.pipe(takeUntilDestroyed()).subscribe(event => {
            if (!(event instanceof NavigationEnd)) return;
            this.mobileGroup='';
        });
    }
    get backVisible(){return !!this.pageBack.action()||!!this.backRoute;}
    get backRoute(): string | null {return backRouteFor(this.router.url,this.canManageEmployees);}
    goBack() {
        const action=this.pageBack.action();if(action){if(!action.disabled()){this.open=false;this.mobileGroup='';action.run();}return;}
        const target = this.backRoute;
        if (target) { this.open = false; void this.router.navigateByUrl(target); }
    }
    open = false;
    @HostListener('document:click', ['$event']) outside(event: MouseEvent) {
        if (!this.host.nativeElement.contains(event.target)){this.open=false;this.mobileGroup='';}
    }
    @HostListener('document:keydown.escape') escape() {
 if(this.mobileGroup){const key=this.mobileGroup;this.mobileGroup='';this.host.nativeElement.querySelector('[data-nav-group="'+key+'"]')?.focus();}
        if (this.open) { this.open = false; this.accountButton?.nativeElement.focus(); }
    }
    @HostListener('focusout', ['$event']) blur(event: FocusEvent) {
        if (!this.host.nativeElement.contains(event.relatedTarget)) this.open = false;
    }
    signOut() { this.open = false; this.logout.emit(); }
}

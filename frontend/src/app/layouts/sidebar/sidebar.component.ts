import {Api} from '../../core/services/api.service';
import {LanguageService} from '../../core/services/language.service';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {Component,Input,inject} from '@angular/core';
import {RouterLink,RouterLinkActive,Router,NavigationEnd} from '@angular/router';
import {Employee} from '../../core/models/employee.model';
@Component({selector:'app-sidebar',standalone:true,imports:[RouterLink,RouterLinkActive],templateUrl:'./sidebar.component.html',styles:[':host{display:contents}']})
export class SidebarComponent{
 api=inject(Api);language=inject(LanguageService);
 private router=inject(Router);
 openGroup=this.groupFor(this.router.url);
 constructor(){this.router.events.pipe(takeUntilDestroyed()).subscribe(event=>{if(event instanceof NavigationEnd)this.openGroup=this.groupFor(event.urlAfterRedirects);});}
 private groupFor(url:string){return /^\/app\/(memos|probation-assessments|employee-assessments|training-assessments|lateness)(\/|$|\?)/.test(url)?'assessments':url.startsWith('/app/reports')?'reports':/^\/app\/(translations|assessment-master|assessment-topics|permissions|recovery|document-catalog|templates)(\/|$|\?)/.test(url)?'admin':/^\/app\/(employees|leaves)(\/|$|\?)/.test(url)?'employees':'documents';}
 toggleGroup(group:string){this.openGroup=this.openGroup===group?'':group;}

 @Input() user:Employee|null=null;
 get canManageEmployees(){return this.user?.roles.some(r=>['Admin','HR','EmployeeManager'].includes(r))??false;}
}
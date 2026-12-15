import {SearchAutocompleteDirective} from '../../shared/autocomplete/search-autocomplete.directive';
import {Component,Input,inject} from '@angular/core';import {CommonModule} from '@angular/common';import {FormsModule} from '@angular/forms';import {RouterLink} from '@angular/router';import {TrackingService} from './tracking.service';
@Component({selector:'app-employee-documents',standalone:true,imports:[SearchAutocompleteDirective,CommonModule,FormsModule,RouterLink],templateUrl:'./employee-documents.component.html'})
export class EmployeeDocumentsComponent {
 constructor(){void this.tracking.refresh();}
 @Input({required:true}) employeeKey='';tracking=inject(TrackingService);status='all';category='';
 get docs(){return this.tracking.rows.filter(r=>r.employeeKey===this.employeeKey&&this.tracking.isArchived(r));}
 get categories(){return [...new Set(this.docs.map(r=>r.category))];}
 count(status:string){return this.docs.filter(r=>this.tracking.matchesReceipt(r,status)).length;}
 get groups(){return this.categories.filter(c=>!this.category||c===this.category).map(category=>({category,docs:this.docs.filter(r=>r.category===category&&(this.tracking.matchesReceipt(r,this.status)))})).filter(g=>g.docs.length);}
}

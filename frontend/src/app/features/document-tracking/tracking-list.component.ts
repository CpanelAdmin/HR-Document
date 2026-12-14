import {SearchAutocompleteDirective} from '../../shared/autocomplete/search-autocomplete.directive';
import {nextTableSort} from '../../shared/table-sort';
import {ListStateService} from '../../core/services/list-state.service';
import {DestroyRef} from '@angular/core';
import {Component,inject} from '@angular/core';import {CommonModule} from '@angular/common';import {FormsModule} from '@angular/forms';import {Router,RouterLink,ActivatedRoute} from '@angular/router';import {TrackingService} from './tracking.service';
@Component({standalone:true,imports:[SearchAutocompleteDirective,CommonModule,FormsModule,RouterLink],templateUrl:'./tracking-list.component.html',styleUrl:'./tracking.css'})
export class TrackingListComponent {
 constructor(){inject(ListStateService).bind(this,this.archive?'/app/document-archive':'/app/document-tracking',["query","department","category","receiptFilter","sortKey","direction"],inject(DestroyRef));void this.tracking.refresh();}
 router=inject(Router);route=inject(ActivatedRoute);
 get archive(){return this.route.snapshot.data['archive']===true;}
 get status(){return this.archive?'complete':'waiting';}
 sortKey: 'name'|'documents'|'waiting'|'maxDays'|null=null;direction:'asc'|'desc'='asc';
 get columns(){return [{key:'name',label:'พนักงาน / แผนก'},{key:'documents',label:'เอกสารตามตัวกรอง'},{key:'waiting',label:'จำนวนเอกสาร'},{key:'maxDays',label:this.archive?'อัปเดตล่าสุด':'รอนานที่สุด'}] as const;}
 sort(key:NonNullable<typeof this.sortKey>){const next=nextTableSort(key,this.sortKey,this.direction==='asc');this.sortKey=next.key;this.direction=next.ascending?'asc':'desc';}
 open(id:string,event:Event){if((event.target as HTMLElement).closest('a,button'))return;event.preventDefault();void this.router.navigate([this.archive?'/app/document-archive':'/app/document-tracking',id]);}
 tracking=inject(TrackingService);query='';department='';category='';receiptFilter='';

 get departments(){return [...new Set(this.tracking.rows.map(r=>r.department))];}
 get categories(){return [...new Set(this.tracking.rows.map(r=>r.category))].sort((a,b)=>a.localeCompare(b,'th'));}
 get matching(){const q=this.query.trim().toLowerCase();return this.tracking.rows.filter(r=>(this.archive?this.tracking.isArchived(r):this.tracking.isPendingReceipt(r))&&(!this.archive||this.tracking.matchesReceipt(r,this.receiptFilter))&&(!this.department||r.department===this.department)&&(!this.category||r.category===this.category)&&[r.name,r.employeeId,r.number,r.title,r.category].join(' ').toLowerCase().includes(q));}
 count(status:string){return this.matching.filter(r=>status==='all'||r.status===status).length;}
 get groups(){const rows=this.matching;return [...new Set(rows.map(r=>r.employeeKey))].map(id=>{const docs=rows.filter(r=>r.employeeKey===id);return {...docs[0],docs,waiting:docs.length,maxDays:this.archive?Math.max(0,...docs.map(r=>Date.parse(r.receiptAt||r.storedAt||r.files.at(-1)?.addedAt||r.printedAt))):Math.max(0,...docs.map(r=>this.tracking.days(r)))};}).sort((a,b)=>{const key=this.sortKey;if(key===null)return b.maxDays-a.maxDays;const comparison=key==='name'?a.name.localeCompare(b.name,'th',{numeric:true,sensitivity:'base'})||a.department.localeCompare(b.department,'th'):key==='documents'?a.docs.map(d=>d.title).join(' ').localeCompare(b.docs.map(d=>d.title).join(' '),'th'):a[key]-b[key];return (this.direction==='asc'?1:-1)*comparison;});}
}

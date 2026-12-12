import {Component,Input,OnInit,inject,ChangeDetectorRef,HostListener,ElementRef} from '@angular/core';import {FormsModule} from '@angular/forms';import {AbstractControl} from '@angular/forms';import {Api} from '../../core/services/api.service';
@Component({selector:'app-foreign-positions',standalone:true,imports:[FormsModule],templateUrl:'./foreign-positions.component.html',styleUrl:'./foreign-positions.component.css'})
export class ForeignPositionsComponent implements OnInit {
 @Input({required:true}) control!:AbstractControl;@Input() busy=false;api=inject(Api);cd=inject(ChangeDetectorRef);host=inject(ElementRef);positions:string[]=[];query='';open=false;
 async ngOnInit(){if(!this.api.canManageEmployees)return;try{this.positions=await this.api.get<string[]>('/lookups/foreign-positions');}catch{this.positions=[];}finally{this.cd.markForCheck();}}
 get selected():string[]{return (this.control.value||'').split(' · ').filter(Boolean);}
 get options(){return [...new Set([...this.positions,...this.selected,'เทรนเนอร์'])].filter(p=>p.toLowerCase().includes(this.query.trim().toLowerCase()));}
 toggle(p:string){if(this.control.disabled||this.busy)return;const selected=this.selected;this.control.setValue((selected.includes(p)?selected.filter(v=>v!==p):[...selected,p]).join(' · '));this.control.markAsDirty();}
 @HostListener('document:click',['$event']) outside(e:MouseEvent){if(!this.host.nativeElement.contains(e.target))this.open=false;}
 @HostListener('keydown.escape') close(){this.open=false;}
}

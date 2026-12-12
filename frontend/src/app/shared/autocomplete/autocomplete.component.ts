import {LanguageService} from '../../core/services/language.service';
import { Component, inject, Input, ElementRef, ViewChildren, QueryList } from '@angular/core';
import { AbstractControl, FormControl, ReactiveFormsModule } from '@angular/forms';
let nextId=0;
@Component({selector:'app-autocomplete',standalone:true,imports:[ReactiveFormsModule],templateUrl:'./autocomplete.component.html',styleUrl:'./autocomplete.component.css'})
export class AutocompleteComponent {
 language=inject(LanguageService);
 @Input({required:true}) control!:AbstractControl; @Input({required:true}) label=''; @Input() options:string[]=[]; @Input() clearable=false; @Input() emptyMessage='ไม่มีรายการแนะนำ สามารถใช้ข้อความที่กรอกได้';
 @Input() invalid=false; @Input() maxLength=100;
 @ViewChildren('optionElement') optionElements!:QueryList<ElementRef<HTMLElement>>;
 readonly id='autocomplete-'+nextId++;open=false;active=-1;
 get field(){return this.control as FormControl;}
 get matches(){const query=String(this.control.value??'').trim().toLocaleLowerCase();return this.options.filter(option=>option.toLocaleLowerCase().includes(query));}
 show(){if(this.control.disabled)return;this.open=true;this.active=-1;}
 close(){this.open=false;this.active=-1;}
 choose(value:string){if(this.control.disabled)return;this.control.setValue(value);this.control.markAsDirty();this.control.markAsTouched();this.close();}
 clear(input:HTMLInputElement){if(this.control.disabled)return;this.choose('');input.focus();this.show();}
 key(event:KeyboardEvent){if(this.control.disabled)return;if(event.key==='Escape'){this.close();event.preventDefault();return;}
 if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();if(!this.open)this.show();const count=this.matches.length;if(!count)return;this.active=event.key==='ArrowDown'?(this.active+1)%count:(this.active<=0?count-1:this.active-1);setTimeout(()=>this.optionElements.get(this.active)?.nativeElement.scrollIntoView({block:'nearest'}));}
 if(event.key==='Enter'&&this.open&&this.active>=0){event.preventDefault();this.choose(this.matches[this.active]);}
 }
}

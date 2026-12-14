import {Component,Input,Output,EventEmitter,OnChanges} from '@angular/core';
import {FormControl,FormsModule} from '@angular/forms';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {AutocompleteComponent} from './autocomplete.component';
@Component({selector:'app-adaptive-select',standalone:true,imports:[FormsModule,AutocompleteComponent],template:`
@if(forceAutocomplete||options.length>10){<app-autocomplete class="compact" [label]="label" [control]="search" [options]="labels" [invalid]="invalid" [clearable]="true" [maxLength]="2000" emptyMessage="ไม่พบรายการ กรุณาเลือกข้อมูลจากรายการ"/>}
@else{<label>{{label}}<select [ngModel]="value" (ngModelChange)="valueChange.emit($event)" [disabled]="disabled" [attr.aria-invalid]="invalid"><option value="">{{placeholder}}</option>@for(option of options;track $index){<option [value]="option.value">{{option.label}}</option>}</select></label>}
`,styles:[`:host{display:block;min-width:0}label{margin:0}`]})
export class AdaptiveSelectComponent implements OnChanges{
 @Input() forceAutocomplete=false;@Input() label='';@Input() placeholder='เลือกรายการ';@Input() value='';@Input() options:{value:string;label:string}[]=[];@Input() disabled=false;@Input() invalid=false;
 @Output() valueChange=new EventEmitter<string>();
 private emittedValue:string|undefined;
 private editing=false;
 search=new FormControl('',{nonNullable:true});
 get labels(){return this.options.map(o=>o.label);}
 constructor(){this.search.valueChanges.pipe(takeUntilDestroyed()).subscribe(text=>{const match=this.options.find(o=>o.label===text);this.editing=!match;this.emittedValue=match?.value||'';this.valueChange.emit(this.emittedValue);});}
 ngOnChanges(changes:any){
  if(changes.value&&this.value!==this.emittedValue)this.editing=false;
  if((changes.options||changes.value)&&!this.editing){const selected=this.options.find(o=>o.value===this.value);if(selected)this.search.setValue(selected.label,{emitEvent:false});else if(changes.value&&this.value!==this.emittedValue)this.search.setValue('',{emitEvent:false});}
  if(this.disabled)this.search.disable({emitEvent:false});else this.search.enable({emitEvent:false});
 }
}

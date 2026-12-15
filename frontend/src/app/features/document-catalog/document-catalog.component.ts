import {SearchAutocompleteDirective} from '../../shared/autocomplete/search-autocomplete.directive';
import {ListStateService} from '../../core/services/list-state.service';
import {DestroyRef} from '@angular/core';
import {Component,inject,ChangeDetectorRef} from '@angular/core';import {FormsModule} from '@angular/forms';import {RouterLink} from '@angular/router';import {Api} from '../../core/services/api.service';import {DocumentCatalog,DOCUMENT_SOURCES,DOCUMENT_WORKFLOWS} from '../../core/models/document-catalog.model';
@Component({standalone:true,imports:[SearchAutocompleteDirective,FormsModule,RouterLink],templateUrl:'./document-catalog.component.html',styleUrl:'./document-catalog.component.css'})
export class DocumentCatalogComponent {
 api=inject(Api);cd=inject(ChangeDetectorRef);rows:DocumentCatalog[]=[];templates:any[]=[];sources=DOCUMENT_SOURCES;workflows=DOCUMENT_WORKFLOWS;query='';category='';source='';audience='';error='';message='';loading=true;busy=false;draft:DocumentCatalog|null=null;
 constructor(){inject(ListStateService).bind(this,'/app/document-catalog',["query","category","source","audience"],inject(DestroyRef));void this.load();}
 async load(){this.loading=true;this.error='';try{[this.rows,this.templates]=await Promise.all([this.api.get<DocumentCatalog[]>('/document-catalog'),this.api.get<any[]>('/templates')]);}catch(e){this.error=this.api.error(e);}finally{this.loading=false;this.cd.markForCheck();}}
 get categories(){return [...new Set(this.rows.map(r=>r.category))].sort((a,b)=>a.localeCompare(b,'th'));}
 get filtered(){const q=this.query.trim().toLowerCase();return this.rows.filter(r=>(!q||(r.title+' '+r.code).toLowerCase().includes(q))&&(!this.category||r.category===this.category)&&(!this.source||r.source===this.source)&&(!this.audience||r.audience===this.audience));}
 label(options:{key:string;label:string}[],key:string){return options.find(x=>x.key===key)?.label||key;}
 audienceLabel(value:string){return value==='thai'?'พนักงานไทย':value==='foreign'?'แรงงานต่างด้าว':'ทุกคน';}
 edit(row?:DocumentCatalog){this.draft=row?{...row}:{id:crypto.randomUUID(),code:'',title:'',category:'',source:'hr',audience:'all',workflow:'print',required:true,active:true,templateId:null,version:0};this.error='';this.message='';window.scrollTo({top:0,behavior:'smooth'});}
 sourceChanged(){if(this.draft&&this.draft.source!=='hr'){this.draft.workflow='upload';this.draft.templateId=null;}}
 workflowChanged(){if(this.draft&&this.draft.workflow!=='print')this.draft.templateId=null;}
 async save(){if(!this.draft||this.busy)return;this.busy=true;this.error='';try{const saved=await this.api.put<DocumentCatalog>('/document-catalog/'+this.draft.id,this.draft);this.rows=this.rows.filter(r=>r.id!==saved.id).concat(saved);this.draft=null;this.message='บันทึกรายการเอกสารแล้ว';}catch(e){this.error=this.api.error(e);}finally{this.busy=false;this.cd.markForCheck();}}
}

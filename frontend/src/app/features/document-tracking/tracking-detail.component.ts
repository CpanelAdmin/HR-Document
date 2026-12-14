import {SearchAutocompleteDirective} from '../../shared/autocomplete/search-autocomplete.directive';
import {DocumentCatalog} from '../../core/models/document-catalog.model';
import {Component,inject,ChangeDetectorRef,OnDestroy,ViewChild,ElementRef} from '@angular/core';import {FormsModule} from '@angular/forms';import {CommonModule} from '@angular/common';import {RouterLink,ActivatedRoute} from '@angular/router';import {DomSanitizer,SafeResourceUrl} from '@angular/platform-browser';import {TrackingService,TrackedDocument,ReturnedFile} from './tracking.service';
declare const docx:any;
@Component({standalone:true,imports:[SearchAutocompleteDirective,CommonModule,FormsModule,RouterLink],templateUrl:'./tracking-detail.component.html',styleUrl:'./tracking.css'})
export class TrackingDetailComponent implements OnDestroy {
 constructor(){void this.loadEmployee();void this.tracking.refresh();void this.loadArchiveCategories();}
 archiveCategories:string[]=[];catalog:DocumentCatalog[]=[];archiveCatalogId='';
 chooseArchiveCatalog(){const item=this.catalog.find(c=>c.id===this.archiveCatalogId);if(item){this.archiveTitle=item.title;this.archiveCategory=item.category;}}
 get archiveOptions(){return this.catalog.filter(c=>c.active&&c.workflow==='upload'&&(!this.archiveCategory||c.category===this.archiveCategory));}

 async loadArchiveCategories(){try{const [templates,catalog]=await Promise.all([this.tracking.api.get<{category:string}[]>("/templates"),this.tracking.api.get<DocumentCatalog[]>("/document-catalog")]);this.catalog=catalog;const requested=catalog.find(c=>c.active&&c.workflow==='upload'&&c.id===this.route.snapshot.queryParamMap.get('catalog'));if(this.fromArchive&&requested){this.archiveCatalogId=requested.id;this.chooseArchiveCatalog();this.archiveForm=true;}this.archiveCategories=[...new Set([...templates.map(t=>t.category),...catalog.filter(c=>c.active).map(c=>c.category)].filter(Boolean))];}catch{}finally{this.cd.markForCheck();}}
 get availableCategories(){return [...new Set([...this.archiveCategories,...this.docs.map(d=>d.category)])].filter(Boolean); }
 busy=false;private previewUrl='';private printUrls:string[]=[];previewOpen=false;previewKind='pdf';message='';
 @ViewChild('pdfPreview') pdfPreview?:ElementRef<HTMLElement>;
 @ViewChild('wordPreview') wordPreview?:ElementRef<HTMLElement>;
 ngOnDestroy(){if(this.previewUrl)URL.revokeObjectURL(this.previewUrl);for(const url of this.printUrls)URL.revokeObjectURL(url);}
 cd=inject(ChangeDetectorRef);tracking=inject(TrackingService);route=inject(ActivatedRoute);sanitizer=inject(DomSanitizer);error='';preview:SafeResourceUrl|null=null;previewName='';
 get docs(){return this.tracking.rows.filter(r=>r.employeeKey===this.route.snapshot.paramMap.get('id'));}
 displayTitle(title:string){return title.replace(/\s*(?:[—–-]\s*|\()(?:PDF|WORD|DOCX)\)?\s*$/i,'').trim();}
 category='';status='all';
 get fromTracking(){return !this.fromArchive&&this.route.snapshot.data['tracking']===true;}
 get fromArchive(){return this.route.snapshot.data['archive']===true||this.route.snapshot.queryParamMap.get('from')==='archive';}
 get scopeDocs(){return this.docs.filter(r=>this.fromTracking?this.tracking.isPendingReceipt(r):this.fromArchive?this.tracking.isArchived(r):true);}
 get visibleDocs(){return this.scopeDocs.filter(r=>this.fromTracking||this.fromArchive||this.tracking.matchesReceipt(r,this.status));}
 countStatus(status:string){return this.scopeDocs.filter(r=>this.tracking.matchesReceipt(r,status)).length;}
 get backRoute(){return this.fromArchive?'/app/document-archive':this.fromTracking?'/app/document-tracking':'/app/employees/'+this.route.snapshot.paramMap.get('id');}
 get stored(){return this.docs.filter(r=>r.status==='complete').length;}
 get categories(){return [...new Set(this.visibleDocs.map(r=>r.category))];}
 get groups(){return this.categories.filter(c=>!this.category||this.category===c).map(category=>({category,docs:this.visibleDocs.filter(r=>r.category===category)})).filter(g=>g.docs.length);}
 employeeInfo:any=null;
 async loadEmployee(){if(!this.fromArchive)return;try{const rows=await this.tracking.api.get<any[]>('/employees');const e=rows.find(e=>e.id===this.route.snapshot.paramMap.get('id'));if(e)this.employeeInfo={...e,employeeKey:e.id};}catch(e){this.error=this.tracking.api.error(e);}finally{this.cd.markForCheck();}}
 get employee(){return this.docs[0]||this.employeeInfo;}
 get waiting(){return this.docs.filter(r=>this.tracking.isPendingReceipt(r)).length;}
 archiveForm=false;archiveTitle='';archiveCategory='';archiveFile:File|null=null;archiveId='';archiveFingerprint='';
 startArchive(category:string,event?:Event){event?.preventDefault();event?.stopPropagation();this.archiveCategory=category;this.archiveCatalogId='';this.archiveTitle='';this.archiveFile=null;this.archiveId='';this.archiveFingerprint='';this.archiveForm=true;this.error='';this.cd.detectChanges();document.getElementById('archive-add-form')?.scrollIntoView({behavior:'smooth',block:'center'});}
 selectArchiveFile(event:Event){this.archiveFile=(event.target as HTMLInputElement).files?.[0]||null;}
 async saveArchive(){
  if(this.busy||!this.fromArchive)return;this.error='';this.busy=true;
  try{
   const file=this.archiveFile;if(!this.archiveTitle.trim())throw Error('กรุณาระบุชื่อเอกสาร');
   if(!file||file.size>10*1024*1024||!file.name.toLowerCase().endsWith('.pdf')||new TextDecoder().decode(await file.slice(0,5).arrayBuffer())!=='%PDF-')throw Error('กรุณาเลือก PDF ขนาดไม่เกิน 10 MB');
   const payload={employeeKey:this.route.snapshot.paramMap.get('id'),title:this.archiveTitle.trim(),category:this.archiveCategory,name:file.name,data:await this.tracking.encode(file)};
   const fingerprint=JSON.stringify(payload);if(fingerprint!==this.archiveFingerprint){this.archiveId=crypto.randomUUID();this.archiveFingerprint=fingerprint;}
   await this.tracking.api.put('/documents/'+this.archiveId+'/archive',payload);
   this.archiveForm=false;this.status='all';this.category=this.archiveCategory;this.message='เพิ่มเอกสาร '+this.archiveTitle.trim()+' แล้ว';await this.tracking.refresh();
  }catch(e){this.error=e instanceof Error&&!(e as any).status?e.message:this.tracking.api.error(e);}finally{this.busy=false;this.cd.markForCheck();}
 }
 receiptRow='';receiptStatus='';receiptReason='';receiptFiles:File[]=[];receiptOperation='';receiptFingerprint='';
 startReceipt(row:TrackedDocument,cancel=false){if(this.fromArchive||!this.tracking.isPendingReceipt(row))return;this.receiptRow=row.id;this.receiptStatus=cancel?'cancelled':row.source==='upload'?'stored':row.source==='leave'?'signed':row.receiptStatus==='signed'?'signed':'';this.receiptReason='';this.receiptFiles=[];this.receiptOperation='';this.receiptFingerprint='';this.error='';}
 selectFiles(event:Event){this.receiptFiles=Array.from((event.target as HTMLInputElement).files||[]);}
 async saveReceipt(row:TrackedDocument){
  if(this.fromArchive||!this.tracking.isPendingReceipt(row))return;
  if(this.busy)return;this.busy=true;this.error='';this.message='';
  try{
   if(!this.receiptStatus)throw Error('กรุณาเลือกผลการลงนาม');

   if((this.receiptStatus==='signed'||this.receiptStatus==='stored')&&!this.receiptFiles.length)throw Error(this.receiptStatus==='stored'?'กรุณาแนบไฟล์เอกสาร':'กรุณาแนบเอกสารที่ลงนามครบแล้ว');
   if(this.receiptFiles.length>10)throw Error('แนบได้ไม่เกิน 10 ไฟล์ต่อครั้ง');
   const files=[];for(const file of this.receiptFiles){if(file.size>10*1024*1024||!file.name.toLowerCase().endsWith('.pdf')||new TextDecoder().decode(await file.slice(0,5).arrayBuffer())!=='%PDF-')throw Error('เลือก PDF ขนาดไม่เกิน 10 MB ต่อไฟล์');files.push({name:file.name,data:await this.tracking.encode(file)});}
   const fingerprint=JSON.stringify({status:this.receiptStatus,reason:this.receiptReason.trim(),files});
   if(fingerprint!==this.receiptFingerprint){this.receiptOperation=crypto.randomUUID();this.receiptFingerprint=fingerprint;this.pendingReceiptFiles=files.map(f=>({...f,id:crypto.randomUUID()}));}
   if(row.source==='leave')await this.tracking.api.post('/leaves/'+row.id+'/files',this.pendingReceiptFiles);else await this.tracking.api.post('/documents/'+row.id+'/receipt',{operationId:this.receiptOperation,status:this.receiptStatus,reason:this.receiptReason.trim(),files:this.pendingReceiptFiles});
   this.message=row.source==='upload'?'แนบและจัดเก็บเอกสารแล้ว':row.source==='leave'?'แนบใบลาแล้ว':'บันทึก '+this.tracking.label(this.receiptStatus)+' แล้ว';this.receiptRow='';await this.tracking.refresh();if(this.category&&!this.categories.includes(this.category))this.category='';
  }catch(e){this.error=e instanceof Error&&!(e as any).status?e.message:this.tracking.api.error(e);}finally{this.busy=false;this.cd.markForCheck();}
 }
 private pendingReceiptFiles:{id:string;name:string;data:string}[]=[];
 async show(file:ReturnedFile){await this.openPreview(file.url,file.name,file.contentType?.startsWith('image/')?file.contentType:'pdf');}
 async showOriginal(row:TrackedDocument){await this.openPreview('/documents/'+row.id+'/original',row.number+' · '+(row.receiptStatus==='stored'?row.title:'ต้นฉบับก่อนเซ็น'),row.kind);}
 async openPreview(path:string,name:string,kind:string){if(this.busy)return;this.busy=true;this.error='';try{const bytes=await this.tracking.api.file(path);if(this.previewUrl)URL.revokeObjectURL(this.previewUrl);this.previewName=name;this.previewKind=kind;this.previewOpen=true;if(kind==='pdf'){this.cd.detectChanges();const host=this.pdfPreview!.nativeElement;host.innerHTML='';const modulePath='/vendor/pdf.mjs';const pdfjs=await import(/* @vite-ignore */ modulePath);pdfjs.GlobalWorkerOptions.workerSrc='/vendor/pdf.worker.mjs';const pdf=await pdfjs.getDocument({data:bytes}).promise;try{for(let i=1;i<=pdf.numPages;i++){const page=await pdf.getPage(i);const viewport=page.getViewport({scale:1.4});const canvas=document.createElement('canvas');canvas.width=viewport.width;canvas.height=viewport.height;canvas.style.cssText='display:block;max-width:100%;height:auto;margin:0 auto 16px';canvas.setAttribute('aria-label','หน้า '+i);host.append(canvas);await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;}}finally{await pdf.destroy();}}else if(kind.startsWith('image/')){this.previewUrl=URL.createObjectURL(new Blob([bytes],{type:kind}));this.preview=this.sanitizer.bypassSecurityTrustResourceUrl(this.previewUrl);}else{this.cd.detectChanges();await docx.renderAsync(bytes,this.wordPreview!.nativeElement,null,{inWrapper:true});}this.cd.detectChanges();document.getElementById('tracking-preview')?.scrollIntoView({behavior:'smooth',block:'start'});}catch(e){this.previewOpen=false;this.error=this.tracking.api.error(e);}finally{this.busy=false;this.cd.markForCheck();}}
 async reprint(row:TrackedDocument,file?:ReturnedFile){if(this.busy)return;const popup=window.open('','_blank');if(!popup){this.error='กรุณาอนุญาตหน้าต่างพิมพ์';return;}popup.opener=null;this.busy=true;this.error='';this.message='';try{const kind=file?'pdf':row.kind;const bytes=await this.tracking.api.file(file?.url||'/documents/'+row.id+'/original');if(kind==='docx'){const style=popup.document.createElement('style');style.textContent='body{margin:0}.docx-wrapper{padding:0!important;background:white!important}section.docx{box-shadow:none!important;margin:0!important}@media print{@page{margin:0}section.docx{break-after:page}}';popup.document.head.append(style);await docx.renderAsync(bytes,popup.document.body,null,{inWrapper:true});await popup.document.fonts.ready;}await this.tracking.api.post('/documents/'+row.id+'/reprint',{operationId:crypto.randomUUID(),fileId:file?.id||null});this.message='บันทึกการพิมพ์ซ้ำ '+row.number+' แล้ว';if(kind==='pdf'){const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));this.printUrls.push(url);popup.location.href=url;}else{popup.document.title=row.number;popup.focus();popup.print();}await this.tracking.refresh();}catch(e){popup.close();this.error=this.tracking.api.error(e);}finally{this.busy=false;this.cd.markForCheck();}}
}

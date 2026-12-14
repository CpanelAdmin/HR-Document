import {SearchAutocompleteDirective} from '../../../shared/autocomplete/search-autocomplete.directive';
import {AdaptiveSelectComponent} from '../../../shared/autocomplete/adaptive-select.component';
import {AssessmentRoundSelectComponent} from '../../employee-assessments/assessment-round-select.component';
declare const AssessmentPrint:any;
import {PageBackService} from '../../../core/services/page-back.service';
import {DocumentFormHeadingComponent} from '../document-form-heading.component';
import {WarningFormComponent,emptyWarning,warningError} from '../warning-form.component';
declare const WarningTemplate:any;
import {DocumentCatalog} from '../../../core/models/document-catalog.model';
import {Router, RouterLink} from '@angular/router';
import { TrackingService } from '../../document-tracking/tracking.service';
import { Component, ElementRef, ViewChild, inject, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, FormControl } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AutocompleteComponent } from '../../../shared/autocomplete/autocomplete.component';
import { Api } from '../../../core/services/api.service';
import { Employee } from '../../../core/models/employee.model';
import { Template } from '../../../core/models/template.model';
import {customFields,customError,customText} from '../../../shared/custom-fields/custom-fields';
import {CustomFieldInputsComponent} from '../../../shared/custom-fields/custom-field-inputs.component';
interface PreviousDocument {id:string;number:string;templateId:string;title:string;kind:'pdf'|'docx';category:string;printedAt:string;printCount:number;status:string;changeRequestId?:string}
declare const TemplateEngine: any;
declare const docx: any;
@Component({ standalone: true, imports:[SearchAutocompleteDirective,AdaptiveSelectComponent, CommonModule, FormsModule, AssessmentRoundSelectComponent, RouterLink, AutocompleteComponent,CustomFieldInputsComponent,WarningFormComponent,DocumentFormHeadingComponent], templateUrl: './document-create.component.html', styleUrl: './document-create.component.css' })
export class DocumentCreateComponent implements OnDestroy {
    pageBack=inject(PageBackService);
    validationSection='';
    previewIssues:{message:string;section:string}[]=[];
    checkPreviewFields(){
        this.previewIssues=[];this.customErrors=true;
        const fail=(message:string,section:string)=>{this.previewIssues=[{message,section}];this.validationSection=section;return false;};
        const missing=(label:string,section:string,document:string)=>fail(this.validationTitle(document)+': กรอกข้อมูลที่ * ให้ครบ',section);
        if(this.hasChanges){
            const documentName=(type?:string)=>this.validationTitle(this.newTemplates.find(t=>t.changeType&&t.changeType!=='general'&&(!type||t.changeType===type))?.title||'เอกสาร');
            if(!this.change.effectiveDate)return missing('วันที่มีผล','.change-document-form',documentName());
            if(!this.change.reason.trim())return missing('เหตุผล','.change-document-form',documentName());
            if(this.needs('department')&&!this.change.newDepartment)return missing('แผนกใหม่','.change-document-form',documentName('department'));
            if(this.needs('position')&&!this.change.newPosition.trim())return missing('ตำแหน่งใหม่','.change-document-form',documentName('position'));
            if(this.needs('salary')&&this.change.newSalary===null)return missing('เงินเดือนใหม่','.change-document-form',documentName('salary'));
        }

        if(this.warningSelected){
            const fields:Record<string,string>={date:'วันที่',rule:'กฎข้อที่',detail:'สาเหตุ / ความผิด',penaltyClause:'มาตรการพิจารณาโทษ',supervisor:'หัวหน้างาน / ผู้บังคับบัญชาโดยตรง',manager:'หัวหน้าหน่วยงาน / ผู้จัดการ',hr:'เจ้าหน้าที่ฝ่ายทรัพยากรบุคคล',director:'กรรมการบริษัท'};
            for(const [key,label] of Object.entries(fields))if(!String((this.warning as any)[key]??'').trim())return missing(label,'app-warning-form',this.displayTitle(this.warningDocument?.title||'ใบเตือน'));
        }
        for(const t of this.customTemplates)for(const f of this.customFor(t)){
            const value=this.valuesFor(t.id)[f.source];const error=customError(f,value);
            if(error)return fail(this.validationTitle(t.title)+': '+(!String(value??'').trim()?'กรอกข้อมูลที่ * ให้ครบ':error),'[data-template-id="'+t.id+'"]');
        }
        return true;
    }

    goToValidation(){const host=this.formHost.nativeElement;const target=this.validationSection?host.querySelector(this.validationSection):null;if(target){target.scrollIntoView({behavior:'smooth',block:'center'});const field=target.querySelector('input:not([disabled]),select:not([disabled]),textarea:not([disabled])') as HTMLElement|null;field?.focus({preventScroll:true});}}
    formHost=inject(ElementRef<HTMLElement>);

    backToForm(){if(this.busy)return;this.pageBack.clear(this);this.previewEpoch++;for(const o of this.outputs)URL.revokeObjectURL(o.url);this.outputs=[];this.error='';this.cd.markForCheck();window.scrollTo({top:0,behavior:'auto'});}

    warning=emptyWarning();@ViewChild(WarningFormComponent) warningForm?:WarningFormComponent;
    isWarning(t:Template){return JSON.parse(t.mappings).some((m:any)=>m.renderer==='warning-memo-v1');}
    get warningDocument(){return this.newTemplates.find(t=>this.isWarning(t));}
    get changeDocumentNames(){return this.newTemplates.filter(t=>t.changeType&&t.changeType!=='general').map(t=>this.displayTitle(t.title));}
    get warningSelected(){return this.newTemplates.some(t=>this.isWarning(t));}
    tracking = inject(TrackingService);router=inject(Router);
    openLeavePage(){void this.router.navigate(['/app/leaves/new'],{queryParams:this.employee?{employeeId:this.employee.id}:{}});}
    savedChanges:any[]=[];savedChangeLocked=false;savedChangeId='';savedPayload='';savingChange=false;
    async loadSavedChanges(){if(!this.api.canManageEmployees)return;try{this.savedChanges=(await this.api.get<any[]>('/document-changes')).filter(r=>r.status!=='cancelled');}catch(e){this.error=this.api.error(e);}finally{this.cd.markForCheck();}}
    savedEmployeeName(id:string){return this.employees.find(e=>e.id===id)?.name||'พนักงาน';}
    changeLabel(status:string){return ({waiting:'รอแนบเอกสาร',refused:'พนักงานปฏิเสธลงนาม',correction:'ต้องแก้ไขเอกสาร',cancelled:'ยกเลิกรายการ',scheduled:'แนบครบแล้ว · รอวันที่มีผล',applied:'เปลี่ยนข้อมูลแล้ว',conflict:'ข้อมูลพนักงานเปลี่ยนแล้ว · ต้องตรวจสอบ'} as Record<string,string>)[status]||status;}
    get changePayload(){return {employeeId:this.employee?.id,templateIds:this.newTemplates.filter(t=>t.changeType!=='general').map(t=>t.id),expectedVersion:this.employee?.employmentVersion,...this.change};}
    async saveChange(){
        if(!this.employee||!this.hasChanges)return;this.validateChange();const payload=this.changePayload;const fingerprint=JSON.stringify(payload);
        if(this.savedChangeId&&this.savedPayload===fingerprint)return;
        this.savedChangeId ||= crypto.randomUUID();
        await this.api.put('/document-drafts/'+this.savedChangeId,payload);this.savedPayload=fingerprint;
        this.printMessage='บันทึกแล้ว · รอแนบเอกสาร · ข้อมูลพนักงานยังไม่เปลี่ยน';await this.loadSavedChanges();
    }
    async saveOnly(){if(this.busy||this.savingChange)return;this.savingChange=true;this.error='';try{await this.saveChange();}catch(e){this.error=this.api.error(e);}finally{this.savingChange=false;this.cd.markForCheck();}}
    async resumeChange(row:any){
        const p=JSON.parse(row.payload).input;const employee=this.employees.find(e=>e.id===row.employeeId);if(!employee)return;
        this.resetChange();this.employeeCode=employee.employeeId;this.employeeName=employee.name;this.codeControl.setValue(employee.employeeId,{emitEvent:false});this.nameControl.setValue(employee.name,{emitEvent:false});
        this.selected=new Set(row.pendingTemplateIds||p.templateIds);await this.loadPrevious();
        // Only this saved request's documents may be reused while resuming.
        for(const id of this.selected)this.choices[id]=this.previousFor(id).find(d=>d.changeRequestId===row.id)?.id||'new';
        this.change={newDepartment:p.newDepartment||'',newPosition:p.newPosition||'',newSalary:p.newSalary,effectiveDate:p.effectiveDate,reason:p.reason};
        this.savedChangeLocked=row.printed>0;this.savedChangeId=row.id;this.savedPayload=JSON.stringify(this.changePayload);this.cd.markForCheck();
    }
    validationTitle(title:string){return this.displayTitle(title).replace(/\[\s*ตัวอย่าง\s*\]|\(\s*ตัวอย่าง\s*\)|ตัวอย่าง/g,'').trim();}
    displayTitle(title:string){return title.replace(/\s*(?:[—–-]\s*|\()(?:PDF|WORD|DOCX)\)?\s*$/i,'').trim();}
    printMessage = '';
    previousDocuments:PreviousDocument[]=[];
    choices:Record<string,string>={};
    loadingPrevious=false;previousError='';previousEmployeeId='';lookupEpoch=0;
    get signature(){return (this.employee?.id||'')+':'+[...this.selected].sort().join(',')+':'+JSON.stringify(this.customValues)+':'+JSON.stringify(this.choices)+':'+JSON.stringify(this.warning);}
    previousFor(id:string){return this.previousDocuments.filter(d=>d.templateId===id);}
    resetChoices(){this.lookupEpoch++;this.choices={};this.previousDocuments=[];this.previousEmployeeId='';this.previousError='';this.loadingPrevious=false;}
    async loadPrevious(){
        const employee=this.employee;if(!employee)return;
        const epoch=++this.lookupEpoch;this.loadingPrevious=true;this.previousError='';
        try{
            const rows=await this.api.get<PreviousDocument[]>('/documents/previous?employeeKey='+encodeURIComponent(employee.id));
            if(epoch!==this.lookupEpoch)return;
            this.previousDocuments=rows.filter(d=>d.status==='waiting');this.previousEmployeeId=employee.id;
            for(const t of this.templates){const old=this.choices[t.id];this.choices[t.id]=old==='new'||this.previousFor(t.id).some(d=>d.id===old)?old:(this.previousFor(t.id)[0]?.id||'new');}
        }catch(e){if(epoch===this.lookupEpoch)this.previousError=this.api.error(e);}
        finally{if(epoch===this.lookupEpoch){this.loadingPrevious=false;this.cd.markForCheck();}}
    }
    customValues:Record<string,Record<string,any>>={};customErrors=false;
    isAssessment(t:Template){return t.title.includes('F-HR-017');}
    customFor(t:Template){if(this.isAssessment(t))return [{source:'custom:assessmentId',label:'รอบประเมินที่ต้องการพิมพ์',kind:'text' as const,required:true}];return customFields(JSON.parse(t.mappings));}
    valuesFor(id:string){return this.customValues[id] ||= {};}
    get customTemplates(){return this.newTemplates.filter(t=>!this.isWarning(t)&&this.customFor(t).length);}
    validateCustom(){this.customErrors=true;for(const t of this.customTemplates)for(const f of this.customFor(t)){const error=customError(f,this.valuesFor(t.id)[f.source]);if(error){this.validationSection='[data-template-id="'+t.id+'"]';throw Error(t.title+' · '+error);}}}
    get newTemplates(){return this.chosen.filter(t=>!this.loadingPrevious&&this.previousEmployeeId===this.employee?.id&&this.choices[t.id]==='new');}

    cd = inject(ChangeDetectorRef);
    api = inject(Api);
    employees: Employee[] = [];
    templates: Template[] = [];
    catalog:DocumentCatalog[]=[];
    selectedRequests=new Set<string>();requestIds:Record<string,string>={};creatingRequests=false;
    toggleRequest(id:string){this.selectedRequests.has(id)?this.selectedRequests.delete(id):this.selectedRequests.add(id);}
    async createRequests(){if(this.creatingRequests||!this.employee||!this.selectedRequests.size)return;const employee=this.employee;this.creatingRequests=true;this.error='';try{const items=[...this.selectedRequests].map(catalogId=>({catalogId,id:this.requestIds[catalogId] ||= crypto.randomUUID()}));await this.api.post('/document-requests',{employeeKey:employee.id,items});this.selectedRequests.clear();this.requestIds={};if(!this.selected.size)await this.router.navigate(['/app/document-tracking',employee.id]);else this.printMessage='สร้างรายการแล้ว แนบไฟล์ได้ที่หน้าติดตามเอกสารรับกลับ';}catch(e){this.error=this.api.error(e);}finally{this.creatingRequests=false;this.cd.markForCheck();}}

    sourceLabel(source:string){return ({hr:'HR',applicant:'ผู้สมัคร',government:'ราชการ'} as Record<string,string>)[source]||source;}
    get catalogExtras(){return this.catalog.filter(c=>c.active&&c.workflow!=='leave'&&(!c.templateId||!this.templates.some(t=>t.id===c.templateId))&&(!this.department||this.department==='งานบุคคล')&&(!this.category||c.category===this.category));}
    get catalogGroups(){return [...new Set(this.catalogExtras.map(c=>c.category))].map(category=>({category,items:this.catalogExtras.filter(c=>c.category===category)}));}
    get leaveCatalog(){return this.catalog.find(c=>c.active&&c.workflow==='leave');}

    codeControl = new FormControl('', {nonNullable:true});
    nameControl = new FormControl('', {nonNullable:true});
    get codeOptions() { return this.employees.map(e=>e.employeeId); }
    get nameOptions() { return [...new Set(this.employees.map(e=>e.name).filter(Boolean))]; }
    employeeName = '';
    employeeCode = '';
    ambiguousName = false;
    change = {newDepartment:'',newPosition:'',newSalary:null as number|null,effectiveDate:'',reason:''};
    departmentOptions: {name:string}[]=[];
    get employee() { return this.employees.find(e=>e.employeeId.toUpperCase()===this.employeeCode.trim().toUpperCase()&&e.name===this.employeeName.trim()); }
    needs(type:string) { return this.newTemplates.some(t=>t.changeType===type); }
    get hasChanges() { return this.newTemplates.some(t=>t.changeType&&t.changeType!=='general'); }
    resetChange() { this.warning=emptyWarning(); this.selectedRequests.clear();this.requestIds={};this.customValues={};this.customErrors=false; this.savedChangeLocked=false;this.savedChangeId='';this.savedPayload='';this.resetChoices();this.change={newDepartment:'',newPosition:'',newSalary:null,effectiveDate:'',reason:''}; }
    async loadDepartments() { if(!this.api.canManageEmployees)return;try { this.departmentOptions=await this.api.get<{name:string}[]>('/departments'); } catch(e){this.error=this.api.error(e);}finally{this.cd.markForCheck();} }
    validateChange() { if(!this.hasChanges)return;if(!this.api.canManageEmployees)throw Error('ไม่มีสิทธิ์จัดทำเอกสารการเปลี่ยนแปลง');this.validationSection='.change-document-form';if(!this.change.effectiveDate||!this.change.reason.trim())throw Error('ข้อมูลการเปลี่ยนแปลง: กรุณากรอก'+[!this.change.effectiveDate?'วันที่มีผล':'',!this.change.reason.trim()?'เหตุผล':''].filter(Boolean).join(' และ '));if(this.needs('department')&&!this.departmentOptions.some(d=>d.name===this.change.newDepartment))throw Error('กรุณาเลือกแผนกใหม่');if(this.needs('position')&&!this.change.newPosition.trim())throw Error('กรุณากรอกตำแหน่งใหม่');const n=this.change.newSalary;if(this.needs('salary')&&(n===null||!Number.isFinite(n)||n<0||n>999999999.99||Math.abs(n*100-Math.round(n*100))>0.00001))throw Error('กรุณากรอกเงินเดือนใหม่ให้ถูกต้อง'); }
    get documentDepartmentOptions(){return [{value:'',label:'ทุกแผนก'},...this.departments.map(value=>({value,label:value}))];}
    get documentCategoryOptions(){return [{value:'',label:'ทุกหมวดหมู่'},...this.categories.map(value=>({value,label:value}))];}
    department = '';
    category = '';
    selected = new Set<string>();
    busy = false;
    loading = true;
    private errorMessage='';
    toastVisible=false;
    private toastTimer:ReturnType<typeof setTimeout>|undefined;
    get error(){return this.errorMessage;}
    set error(value:string){this.errorMessage=value;this.toastVisible=!!value;this.pauseToast();if(value)this.resumeToast();}
    pauseToast(){if(this.toastTimer)clearTimeout(this.toastTimer);this.toastTimer=undefined;}
    resumeToast(){this.pauseToast();if(this.toastVisible)this.toastTimer=setTimeout(()=>{this.toastVisible=false;this.cd.markForCheck();},8000);}
    dismissToast(){this.pauseToast();this.toastVisible=false;}

    outputs: {
        template: Template;
        blob: Blob;
        url: string;
        warningJson?:string;changeRequestId?:string;documentId:string;employeeKey:string;pendingPrintId?:string;existing?:boolean;number?:string;
    }[] = [];
    active = 0;
    preparedFor = '';
    @ViewChild('wordPreview')
    wordPreview?: ElementRef<HTMLElement>;
    @ViewChild('pdfPreview')
    pdfPreview?: ElementRef<HTMLElement>;
    previewEpoch = 0;
    constructor() { void this.loadSavedChanges();void this.loadDepartments(); this.codeControl.valueChanges.pipe(takeUntilDestroyed()).subscribe(value=>this.selectCode(value)); this.nameControl.valueChanges.pipe(takeUntilDestroyed()).subscribe(value=>this.selectName(value)); Promise.all([(this.api.canManageEmployees ? this.api.get<Employee[]>('/employees') : this.api.get<Employee>('/auth/me').then(e=>[e])), this.api.get<Template[]>('/templates'),this.api.get<DocumentCatalog[]>('/document-catalog')]).then(([employees, templates,catalog]) => { this.employees = employees; this.catalog=catalog; this.templates = templates.filter(t=>(this.api.canManageEmployees||!this.isWarning(t))&&!(t.title==='[DEV ตัวอย่าง] แบบฟอร์มใบเตือน'&&catalog.some(c=>c.id==='ca7a1000-0000-4000-8000-000000000030'&&c.templateId!==t.id))).map(t=>{const c=catalog.find(c=>c.active&&c.workflow==='print'&&c.templateId===t.id);return c?{...t,title:c.title,category:c.category}:t;}); const user = this.api.user(); if (user) { this.employeeName = user.name; this.employeeCode = user.employeeId; this.codeControl.setValue(this.employeeCode,{emitEvent:false}); this.nameControl.setValue(this.employeeName,{emitEvent:false}); void this.loadPrevious(); } }).catch(e => this.error = this.api.error(e)).finally(() => { this.loading = false; this.cd.markForCheck(); }); }
    selectCode(value: string) {
        this.resetChange(); this.employeeCode = value; this.ambiguousName = false;
        const match = this.employees.find(e => e.employeeId.toUpperCase() === value.trim().toUpperCase());
        this.employeeName = match?.name ?? '';
        this.nameControl.setValue(this.employeeName,{emitEvent:false});
        void this.loadPrevious();
    }
    selectName(value: string) {
        this.resetChange(); this.employeeName = value;
        const matches = value.trim() ? this.employees.filter(e => e.name === value.trim()) : [];
        this.employeeCode = matches.length === 1 ? matches[0].employeeId : '';
        this.ambiguousName = matches.length > 1;
        this.codeControl.setValue(this.employeeCode,{emitEvent:false});
        void this.loadPrevious();
    }
    get showLeaveOption(){return this.api.canManageEmployees&&(!this.department||this.department==='งานบุคคล')&&(!this.category||this.category===(this.leaveCatalog?.category||'การลา'));}
    get departments() { return [...new Set([...this.templates.map(t => t.department),...(this.api.canManageEmployees?['งานบุคคล']:[])])]; }
    get categories() { return [...new Set(this.templates.filter(t => !this.department || t.department === this.department).map(t => t.category).concat(this.api.canManageEmployees&&(!this.department||this.department==='งานบุคคล')?[this.leaveCatalog?.category||'การลา',...this.catalog.filter(c=>c.active).map(c=>c.category)]:[]))]; }
    get filtered() { return this.templates.filter(t => (!this.department || t.department === this.department) && (!this.category || t.category === this.category)).sort((a,b)=>a.category.localeCompare(b.category,'th')||a.title.localeCompare(b.title,'th')); }
    get chosen() { return this.templates.filter(t => this.selected.has(t.id)); }
    toggle(id: string) {const item=this.templates.find(t=>t.id===id);if(item&&this.isWarning(item)){void this.router.navigate(['/app/warnings/new'],{queryParams:{employeeId:this.employee?.id||''}});return;} this.selected.has(id) ? this.selected.delete(id) : this.selected.add(id); }
    clear(refresh=true) { this.pageBack.clear(this); this.savedChangeLocked=false;this.savedChangeId='';this.savedPayload='';if(refresh)void this.loadSavedChanges();this.resetChoices();this.printMessage='';this.previewEpoch++; for (const o of this.outputs)
        URL.revokeObjectURL(o.url); this.outputs = []; this.error = ''; if(refresh)void this.loadPrevious(); }
    ngOnDestroy() { this.dismissToast();this.clear(false); }
    async prepare() {
        if(this.busy)return;
        this.error = '';this.validationSection='';this.previewIssues=[];
        const matches = this.employees.filter(e => e.employeeId.toUpperCase() === this.employeeCode.trim().toUpperCase() && e.name === this.employeeName.trim());
        if (matches.length !== 1) {
            this.error = 'กรุณาเลือกรหัสพนักงานและชื่อให้ตรงกับบุคคลในรายการ';
            return;
        }
        if (!this.selected.size){this.error='กรุณาเลือกเอกสารที่ต้องการ Preview';return;}
        this.busy = true;
        const employee = matches[0];const signature=this.signature;const templates=[...this.chosen];
        if(this.loadingPrevious||this.previousError||this.previousEmployeeId!==employee.id){this.error='กรุณารอโหลดเอกสารเดิมให้สำเร็จก่อน';this.busy=false;return;}

        if(!this.checkPreviewFields()){this.error=this.previewIssues[0].message;this.busy=false;this.cd.markForCheck();return;}
        try { if(this.warningSelected){this.customErrors=true;const error=warningError(this.warning);if(error){this.validationSection='app-warning-form';throw Error('ใบเตือน: '+error);}if(this.warningForm?.loading||this.warningForm?.error)throw Error('กรุณารอโหลดประวัติใบเตือนให้สำเร็จ');}this.validateCustom(); this.validateChange(); await this.saveChange(); } catch(e) { this.error=(e as Error).message;this.busy=false;this.cd.markForCheck();return; }
        const created: typeof this.outputs = [];
        try {
            const date = (value: string) => value ? new Date(value + 'T12:00:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
            const values: Record<string, string> = { ...employee, employeeId: employee.employeeId, startDate: date(employee.start), birth: date(employee.birth), motorcycleLicenseExpiry: date(employee.motorcycleLicenseExpiry), carLicenseExpiry: date(employee.carLicenseExpiry), date: new Date().toLocaleDateString('th-TH', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'long', year: 'numeric' }) } as any;
            if(this.hasChanges) Object.assign(values,{oldDepartment:employee.department,newDepartment:this.change.newDepartment,oldPosition:employee.position,newPosition:this.change.newPosition,oldSalary:employee.salary===null?'':employee.salary.toFixed(2),newSalary:this.change.newSalary===null?'':this.change.newSalary.toFixed(2),effectiveDate:date(this.change.effectiveDate),changeReason:this.change.reason});
            for (const template of templates) {
                const selected=this.choices[template.id]||'new';
                if(selected&&selected!=='new'){
                    const old=this.previousFor(template.id).find(d=>d.id===selected);if(!old)throw Error('กรุณาเลือกเอกสารเดิมอีกครั้ง');
                    const bytes=await this.api.file('/documents/'+old.id+'/original');const blob=new Blob([bytes],{type:old.kind==='pdf'?'application/pdf':'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
                    created.push({template:{...template,title:old.title,kind:old.kind},blob,url:URL.createObjectURL(blob),documentId:old.id,employeeKey:employee.id,existing:true,number:old.number});continue;
                }
                if(this.isWarning(template)){
                    const [font,logo]=await Promise.all([fetch('/vendor/Sarabun-Regular.ttf').then(r=>r.arrayBuffer()),fetch('/samples/warning/logo.png').then(r=>r.arrayBuffer())]);const snapshot=JSON.parse(JSON.stringify(this.warning));const result=await WarningTemplate.render(snapshot,employee,this.warningForm?.history||[],font,logo);const blob=new Blob([result],{type:'application/pdf'});created.push({template,blob,url:URL.createObjectURL(blob),warningJson:JSON.stringify(snapshot),documentId:crypto.randomUUID(),employeeKey:employee.id});continue;
                }
                if(this.isAssessment(template)){
                    const id=this.valuesFor(template.id)['custom:assessmentId'];const record=await this.api.get<any>('/employee-assessments/'+encodeURIComponent(id));if(record.input.employeeId!==employee.id)throw Error('รอบประเมินไม่ตรงกับพนักงาน');
                    const [bytes,font]=await Promise.all([this.api.file('/templates/'+template.id+'/file'),fetch('/vendor/Sarabun-Regular.ttf').then(r=>r.arrayBuffer())]);const result=await AssessmentPrint.render(bytes,JSON.parse(template.mappings),record.snapshot,font);const blob=new Blob([result],{type:'application/pdf'});created.push({template,blob,url:URL.createObjectURL(blob),documentId:crypto.randomUUID(),employeeKey:employee.id});continue;
                }
                const bytes = await this.api.file('/templates/' + template.id + '/file');
                const mappings = JSON.parse(template.mappings);
                const templateValues={...values};for(const f of this.customFor(template))templateValues[f.source]=customText(f,this.valuesFor(template.id)[f.source]);
                const mapped = Object.fromEntries(mappings.map((m: any) => [m.target, m.source === 'manual' ? '' : String(templateValues[m.source] ?? '')]));
                let result;
                if (template.kind === 'docx')
                    result = TemplateEngine.fillWord(bytes, mapped);
                else {
                    const font = await fetch('/vendor/Sarabun-Regular.ttf').then(r => r.arrayBuffer());
                    result = await TemplateEngine.fillPDF(bytes, mapped, mappings, [], font);
                }
                const blob = new Blob([result], { type: template.kind === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
                const url = URL.createObjectURL(blob);
                created.push({ template, blob, url, changeRequestId:template.changeType!=='general'?this.savedChangeId:undefined, documentId:crypto.randomUUID(),employeeKey:employee.id });
            }
            if(signature!==this.signature){for(const o of created)URL.revokeObjectURL(o.url);this.error='ข้อมูลเปลี่ยนระหว่างเตรียมเอกสาร กรุณากด Preview อีกครั้ง';return;}
            this.outputs = created;
            if(created.length)this.pageBack.register(this,()=>this.backToForm(),()=>this.busy);
            this.preparedFor = employee.name;
            this.active = 0;
            this.cd.detectChanges();
            setTimeout(() => this.preview(0));
        }
        catch (e) {
            for (const o of created)
                URL.revokeObjectURL(o.url);
            this.error = (e as Error).message || this.api.error(e);
        }
        finally {
            this.busy = false;
            this.cd.markForCheck();
        }
    }
    async preview(index: number) { const epoch = ++this.previewEpoch; this.active = Number(index); this.cd.detectChanges(); this.error = ''; try {
        const o = this.outputs[this.active];
        if (!o)
            return;
        if (o.template.kind === 'docx') {
            if (this.wordPreview) {
                this.wordPreview.nativeElement.innerHTML = '';
                await docx.renderAsync(o.blob, this.wordPreview.nativeElement, null, { inWrapper: true });
            }
        }
        else if (this.pdfPreview) {
            const host = this.pdfPreview.nativeElement;
            host.innerHTML = '';
            const modulePath = '/vendor/pdf.mjs';
            const pdfjs = await import(/* @vite-ignore */ modulePath);
            pdfjs.GlobalWorkerOptions.workerSrc = '/vendor/pdf.worker.mjs';
            const pdf = await pdfjs.getDocument({ data: await o.blob.arrayBuffer() }).promise;
            try {
                for (let i = 1; i <= pdf.numPages; i++) {
                    if (epoch !== this.previewEpoch)
                        return;
                    const page = await pdf.getPage(i);
                    const viewport = page.getViewport({ scale: 1.4 });
                    const canvas = document.createElement('canvas');
                    canvas.width = viewport.width;
                    canvas.height = viewport.height;
                    canvas.style.cssText = 'display:block;max-width:100%;height:auto;margin:0 auto 20px';
                    canvas.setAttribute('aria-label', 'หน้า ' + i);
                    host.append(canvas);
                    await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
                }
            }
            finally {
                await pdf.destroy();
            }
        }
    }
    catch {
        this.error = 'แสดงตัวอย่างไม่ได้ กรุณาดาวน์โหลดไฟล์เพื่อตรวจสอบ';
    }
    finally {
        this.cd.markForCheck();
    } }
    download() { const o = this.outputs[this.active]; const a = document.createElement('a'); a.href = o.url; a.download = o.template.title + '_' + this.preparedFor + '.' + o.template.kind; a.click(); }
    async print() {
        if(this.busy)return;const o=this.outputs[this.active];if(!o)return;
        const popup=window.open('','_blank');if(!popup){this.error='กรุณาอนุญาตหน้าต่างพิมพ์';return;}popup.opener=null;
        const wordContent=this.wordPreview?.nativeElement.innerHTML||'';
        this.busy=true;this.error='';this.printMessage='';
        try {
            o.pendingPrintId ||= crypto.randomUUID();
            const result=o.existing?await this.api.post<{number:string;printCount:number}>('/documents/'+o.documentId+'/reprint',{operationId:o.pendingPrintId,fileId:null}):await this.api.put<{number:string;printCount:number}>('/documents/'+o.documentId+'/print',{templateId:o.template.id,employeeKey:o.employeeKey,data:await this.tracking.encode(o.blob),operationId:o.pendingPrintId,changeRequestId:o.changeRequestId||null,warningJson:o.warningJson||null});
            o.existing=true;o.number=result.number;
            o.pendingPrintId=undefined;this.printMessage='บันทึกการสั่งพิมพ์ '+result.number+' แล้ว';
            if(o.template.kind==='pdf'){popup.location.href=o.url;return;}
            popup.document.title=result.number+' '+o.template.title;
            const style=popup.document.createElement('style');style.textContent='body{margin:0}.docx-wrapper{padding:0!important;background:white!important}section.docx{box-shadow:none!important;margin:0!important}@media print{@page{margin:0}section.docx{break-after:page}}';popup.document.head.append(style);
            const container=popup.document.createElement('div');container.innerHTML=wordContent;popup.document.body.append(container);await popup.document.fonts.ready;popup.focus();popup.print();
        } catch(e) {popup.close();this.error=this.api.error(e);}finally{this.busy=false;this.cd.markForCheck();}
    }
}

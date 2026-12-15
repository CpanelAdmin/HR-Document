import {SearchAutocompleteDirective} from '../../../shared/autocomplete/search-autocomplete.directive';
import {ActivatedRoute} from '@angular/router';
import {DocumentCatalog} from '../../../core/models/document-catalog.model';
import { Component, inject, ChangeDetectorRef } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Api } from '../../../core/services/api.service';
import { Template } from '../../../core/models/template.model';
import { TEMPLATE_FIELDS as fields } from '../template-fields';
declare const TemplateEngine: any;
@Component({ standalone: true, imports:[SearchAutocompleteDirective,FormsModule,RouterLink], templateUrl: './template-management.component.html' })
export class TemplateManagementComponent {
    cd = inject(ChangeDetectorRef);
    api = inject(Api);
    templates: Template[] = [];
    route=inject(ActivatedRoute);catalog:DocumentCatalog[]=[];catalogId='';
    chooseCatalog(){const item=this.catalog.find(c=>c.id===this.catalogId);if(!item)return;this.title=item.title;this.category=item.category;}

    departments: {
        name: string;
    }[] = [];
    changeType = 'general';
    changeTypes = [{value:'general',label:'เอกสารทั่วไป'},{value:'department',label:'ย้ายแผนก'},{value:'position',label:'ปรับตำแหน่ง'},{value:'salary',label:'ปรับเงินเดือน'}];
    get fields() { const specific:Record<string,string[]> = {department:['oldDepartment','newDepartment'],position:['oldPosition','newPosition'],salary:['oldSalary','newSalary']}; const all=Object.values(specific).flat();return fields.filter(([key])=>all.includes(key)?(specific[this.changeType]||[]).includes(key):['effectiveDate','changeReason'].includes(key)?this.changeType!=='general':true); }
    typeChanged() { for(const m of this.mappings) if(!m.source.startsWith('custom:')&&!this.fields.some(([key])=>key===m.source))m.source='manual'; }

    editingId: string|null=null;
    edit(t:Template) { this.editingId=t.id;this.title=t.title;this.department=t.department;this.category=t.category;this.changeType=t.changeType||'general';this.kind=t.kind;this.available=t.availableToEmployees;this.mappings=JSON.parse(t.mappings);this.file=null;this.error='';this.saved=false;window.scrollTo({top:0,behavior:'smooth'}); }
    cancelEdit() { this.editingId=null;this.title='';this.file=null;this.mappings=[];this.changeType='general'; }
    title = '';
    department = '';
    get categorySuggestions(){return [...new Set([...this.templates,...this.catalog].map(t=>t.category))];}
    category = '';
    available = false;
    file: File | null = null;
    mappings: any[] = [];
    kind = '';
    error = '';
    busy = false;
    saved = false;
    constructor() { this.load(); this.api.get<{
        name: string;
    }[]>('/departments').then(d => this.departments = d).catch(e => this.error = this.api.error(e)); }
    async load() { try {
        [this.templates,this.catalog]=await Promise.all([this.api.get<Template[]>('/templates'),this.api.get<DocumentCatalog[]>('/document-catalog')]);this.catalog=this.catalog.filter(c=>c.active&&c.workflow==='print');if(!this.catalogId&&!this.editingId){this.catalogId=this.route.snapshot.queryParamMap.get('catalog')||'';this.chooseCatalog();}
    }
    catch (e) {
        this.error = this.api.error(e);
    }
    finally {
        this.cd.markForCheck();
    } }
    async analyze(event: Event) { this.error = ''; this.file = (event.target as HTMLInputElement).files?.[0] || null; this.mappings = []; if (!this.file)
        return; if (this.file.size > 10 * 1024 * 1024) {
        this.error = 'ไฟล์ต้องไม่เกิน 10 MB';
        this.file = null;
        return;
    } this.kind = this.file.name.toLowerCase().endsWith('.docx') ? 'docx' : 'pdf'; try {
        const bytes = await this.file.arrayBuffer();
        const result = this.kind === 'docx' ? TemplateEngine.analyzeWord(bytes) : await TemplateEngine.analyzePDF(bytes);
        if (!result.fields.length && this.kind !== 'pdf')
            throw Error('PDF นี้ไม่มีช่องกรอก กรุณาใช้ PDF แบบฟอร์มหรือ Word ที่มีช่อง {{name}}');
        this.mappings = result.fields.map((f: any) => ({ ...f, source: this.fields.some(([key]) => key === f.target) ? f.target : 'manual', label: f.target }));
        if (!this.title)
            this.title = this.file.name.replace(/\.[^.]+$/, '');
    }
    catch (e) {
        this.error = (e as Error).message;
        this.file = null;
    }
    finally {
        this.cd.markForCheck();
    } }
    async save() { this.error = ''; this.saved = false; if (!this.title.trim() || !this.department || !this.category.trim() || (!this.file && !this.editingId)) {
        this.error = 'กรุณากรอกชื่อ แผนก หมวดหมู่ และเลือกไฟล์';
        return;
    } this.busy = true; try {
        if(this.editingId){await this.api.put('/templates/'+this.editingId+'/settings',{changeType:this.changeType,mappings:JSON.stringify(this.mappings)});this.cancelEdit();this.saved=true;await this.load();return;}
        const bytes = new Uint8Array(await this.file!.arrayBuffer());
        let binary = '';
        for (let i = 0; i < bytes.length; i += 8192)
            binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
        const created=await this.api.post<{id:string}>('/templates', { changeType: this.changeType, title: this.title, department: this.department, category: this.category, kind: this.kind, mappings: JSON.stringify(this.mappings), availableToEmployees: this.available, data: btoa(binary) });
        const item=this.catalog.find(c=>c.id===this.catalogId);if(item){try{await this.api.put('/document-catalog/'+item.id,{...item,templateId:created.id});}catch{this.error='นำเข้าแม่แบบแล้ว แต่ผูกรายการไม่สำเร็จ กรุณาเลือกแม่แบบในหน้าจัดการรายการเอกสาร';}}
        this.saved = true;
        this.title = '';
        this.mappings = [];
        this.file = null;
        await this.load();
    }
    catch (e) {
        this.error = this.api.error(e);
    }
    finally {
        this.busy = false;
        this.cd.markForCheck();
    } }
}

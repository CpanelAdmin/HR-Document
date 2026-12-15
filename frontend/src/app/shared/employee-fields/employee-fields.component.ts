import {SearchAutocompleteDirective} from '../autocomplete/search-autocomplete.directive';
import { AutocompleteComponent } from '../autocomplete/autocomplete.component';
import { NATIONALITY_OPTIONS, ETHNICITY_OPTIONS } from './personal-reference-options';
import { Component, Input, inject, ChangeDetectorRef, OnDestroy } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Api } from '../../core/services/api.service';
let nextLookupId = 0;
@Component({ selector: 'app-employee-fields', standalone: true, imports: [SearchAutocompleteDirective,ReactiveFormsModule, AutocompleteComponent], templateUrl: './employee-fields.component.html' })
export class EmployeeFieldsComponent implements OnDestroy {
    @Input() foreignWorker=false;
    @Input({ required: true }) form!: FormGroup;
    @Input() departments: { name: string }[] = [];
    @Input() expanded = false;
    @Input() employeeEmail: string | null = null;
    readonly departmentListId = 'department-options-' + nextLookupId++;
    readonly managerListId = 'manager-options-' + nextLookupId++;
    readonly nationalityListId = 'nationality-options-' + nextLookupId++;
    readonly ethnicityListId = 'ethnicity-options-' + nextLookupId++;
    readonly nationalityOptions = NATIONALITY_OPTIONS;
    readonly ethnicityOptions = ETHNICITY_OPTIONS;
    managers: { name: string }[] = [];
    get managerOptions(){return this.managers.map(m=>m.name);}
    managerLoading = false;
    managerError = '';
    api = inject(Api);
    private cd = inject(ChangeDetectorRef);
    private timer?: ReturnType<typeof setTimeout>;
    private request = 0;
    private destroyed = false;
    get missingDepartment() { const value=this.form.get('department')?.value; return typeof value==='string'&&value!==''&&!this.departments.some(d=>d.name===value)?value:null; }
    today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    get age():number|null {const birth=this.form.get('birth')?.value;if(!birth||this.form.get('birth')?.invalid)return null;const [y,m,d]=String(birth).split('-').map(Number),[ty,tm,td]=this.today.split('-').map(Number);return ty-y-((tm<m||(tm===m&&td<d))?1:0);}
    invalid(name: string) { const c = this.form.get(name); return !!c?.invalid && c.touched; }
    searchManagers(value: string, immediate = false) {
        if (!this.api.user()) return;
        clearTimeout(this.timer);
        const request = ++this.request;
        this.managers = []; this.managerError = ''; this.managerLoading = true;
        this.timer = setTimeout(async () => {
            try {
                const rows = await this.api.get<{ name: string }[]>('/lookups/managers?q=' + encodeURIComponent(value.trim()));
                if (!this.destroyed && request === this.request) this.managers = rows;
            } catch (error) {
                if (!this.destroyed && request === this.request) this.managerError = this.api.error(error);
            } finally {
                if (!this.destroyed && request === this.request) { this.managerLoading = false; this.cd.markForCheck(); }
            }
        }, immediate ? 0 : 250);
    }
    ngOnDestroy() { this.destroyed = true; this.request++; clearTimeout(this.timer); }
}

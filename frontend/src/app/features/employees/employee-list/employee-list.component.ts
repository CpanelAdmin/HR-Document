import {SearchAutocompleteDirective} from '../../../shared/autocomplete/search-autocomplete.directive';
import {nextTableSort} from '../../../shared/table-sort';
import {ListStateService} from '../../../core/services/list-state.service';
import {DestroyRef} from '@angular/core';
import { Component, inject, ChangeDetectorRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../../../core/services/api.service';
import { Employee } from '../../../core/models/employee.model';
@Component({ standalone: true, imports:[SearchAutocompleteDirective,FormsModule, RouterLink], templateUrl: './employee-list.component.html' })
export class EmployeeListComponent {
    api = inject(Api);
    cd = inject(ChangeDetectorRef);
    router = inject(Router);
    sortKey: 'employeeId' | 'name' | 'department' | 'position' | null = null;
    sortDirection: 'asc' | 'desc' = 'asc';
    columns = [{key:'employeeId',label:'รหัสพนักงาน'}, {key:'name',label:'ชื่อ–นามสกุล'}, {key:'department',label:'แผนก'}, {key:'position',label:'ตำแหน่ง'}] as const;
    sort(key: NonNullable<typeof this.sortKey>) {const next=nextTableSort(key,this.sortKey,this.sortDirection==='asc');this.sortKey=next.key;this.sortDirection=next.ascending?'asc':'desc';}
    openEmployee(id: string, event: Event) {
        if ((event.target as HTMLElement).closest('a,button')) return;
        event.preventDefault();
        void this.router.navigate(['/app/employees',id]);
    }
    employees: Employee[] = [];
    query = '';
    department: string | null = null;
    get departments() { return [...new Set(this.employees.map(e => (e.department || '').trim()).filter(Boolean))].sort((a,b) => a.localeCompare(b, 'th')); }
    clearFilters() { this.query = ''; this.department = null; }
    error = '';
    constructor() {inject(ListStateService).bind(this,'/app/employees',["query","department","sortKey","sortDirection"],inject(DestroyRef)); this.api.get<Employee[]>('/employees').then(data => this.employees = data).catch(e => this.error = this.api.error(e)).finally(() => this.cd.markForCheck()); }
    get filtered() { const rows = this.employees.filter(e => (this.department === null || (e.department || '').trim() === this.department) && [e.name, e.employeeId, e.department].join(' ').toLowerCase().includes(this.query.trim().toLowerCase())); const key = this.sortKey; return key === null ? rows : rows.sort((a,b) => (this.sortDirection === 'asc' ? 1 : -1) * (a[key] || '').localeCompare(b[key] || '', 'th', {numeric:true,sensitivity:'base'})); }
}

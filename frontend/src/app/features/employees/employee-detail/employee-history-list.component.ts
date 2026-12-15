import { pageCount, pageItems } from '../../../shared/pagination';
import { Component, Input, Output, EventEmitter, OnChanges, ViewChild, ElementRef, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HistoryRow, isAssessment } from './personal-history.mapper';
@Component({ selector: 'app-employee-history-list', standalone: true, imports: [CommonModule, FormsModule], templateUrl: './employee-history-list.component.html', styleUrl: './employee-history-list.component.css' })
export class EmployeeHistoryListComponent implements OnChanges {
    @Input()
    rows: HistoryRow[] = [];
    @Output()
    recordSelected = new EventEmitter<HistoryRow>();
    showHistory = false;
    kind = '';
    page = 1;
    host = inject<ElementRef<HTMLElement>>(ElementRef);
    cd = inject(ChangeDetectorRef);
    ngOnChanges() { this.page = 1; }
    reset() { this.showHistory = false; this.kind = ''; this.page = 1; }
    get recent() { return this.rows.slice(0, 4); }
    get kinds() { return [...new Set(this.rows.map(r => r.kind))]; }
    get filtered() { return this.rows.filter(r => !this.kind || r.kind === this.kind); }
    get pages() { return pageCount(this.filtered.length, 10); }
    get visible() { return pageItems(this.filtered, this.page, 10); }
    openHistory(kind = '') { this.kind = kind; this.page = 1; this.showHistory = true; this.cd.detectChanges(); const history = this.host.nativeElement.querySelector<HTMLElement>('.history-section'); history?.scrollIntoView({ behavior: 'smooth', block: 'start' }); history?.focus({ preventScroll: true }); }
}

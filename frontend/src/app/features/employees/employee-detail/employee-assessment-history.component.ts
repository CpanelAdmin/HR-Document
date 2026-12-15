import { pageCount, pageItems } from '../../../shared/pagination';
import { Component, Input, Output, EventEmitter, OnChanges, ViewChild, ElementRef, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HistoryRow, isAssessment } from './personal-history.mapper';
@Component({ selector: 'app-employee-assessment-history', standalone: true, imports: [CommonModule], templateUrl: './employee-assessment-history.component.html', styleUrl: './employee-assessment-history.component.css' })
export class EmployeeAssessmentHistoryComponent implements OnChanges {
    @Input()
    rows: HistoryRow[] = [];
    @Output()
    recordSelected = new EventEmitter<HistoryRow>();
    assessmentPage = 1;
    ngOnChanges() { this.assessmentPage = 1; }
    get assessmentRows() { return this.rows.filter(isAssessment); }
    get assessmentPages() { return pageCount(this.assessmentRows.length, 4); }
    get visibleAssessments() { return pageItems(this.assessmentRows, this.assessmentPage, 4); }
}

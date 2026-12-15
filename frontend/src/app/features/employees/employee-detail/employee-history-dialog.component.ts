import { Component, Input, Output, EventEmitter, OnChanges, ViewChild, ElementRef, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HistoryRow, isAssessment } from './personal-history.mapper';
@Component({ selector: 'app-employee-history-dialog', standalone: true, imports: [CommonModule], templateUrl: './employee-history-dialog.component.html', styleUrl: './employee-history-dialog.component.css' })
export class EmployeeHistoryDialogComponent {
    selected: HistoryRow | null = null;
    @ViewChild('dialog')
    dialog?: ElementRef<HTMLDialogElement>;
    cd = inject(ChangeDetectorRef);
    open(row: HistoryRow) { this.selected = row; this.cd.detectChanges(); this.dialog?.nativeElement.showModal(); }
    closeDetail() { this.dialog?.nativeElement.close(); this.selected = null; }
}

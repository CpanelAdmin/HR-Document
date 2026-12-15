import { Component, Input, Output, EventEmitter, OnChanges, ViewChild, ElementRef, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HistoryRow, isAssessment } from './personal-history.mapper';
@Component({ selector: 'app-employee-score-summary', standalone: true, imports: [CommonModule], templateUrl: './employee-score-summary.component.html', styleUrl: './employee-score-summary.component.css' })
export class EmployeeScoreSummaryComponent {
    @Input()
    score: any;
    @Input()
    year = 0;
    @Output()
    historyRequested = new EventEmitter<string>();
    get scoreBreakdown() {
        const s = this.score;
        if (!s)
            return [];
        return [
            { label: 'MEMO ชม', quantity: s.memoItems.filter((m: any) => m.kind === 'positive').length + ' ครั้ง', points: s.memoBonus },
            { label: 'MEMO ตำหนิ', quantity: s.memoItems.filter((m: any) => m.kind === 'negative').length + ' ครั้ง', points: -s.memoPenalty },
            { label: 'เตือนวาจา', quantity: s.verbalCount + ' ครั้ง', points: -s.verbalDeduction },
            { label: 'เตือนเป็นหนังสือ', quantity: s.writtenCount + ' ครั้ง', points: -s.writtenDeduction },
            { label: 'ลากิจ / ลาป่วย', quantity: s.leaveDays + ' วัน', points: -s.leaveDeduction },
            { label: 'ขาดงาน', quantity: (s.absenceDays ?? 0) + ' วัน', points: s.absenceDeduction === null ? null : -s.absenceDeduction },
            { label: 'มาสาย', quantity: (s.lateMinutes ?? (s.attendance?.latenessMonths ?? []).reduce((sum: number, m: any) => sum + (m.minutes ?? 0), 0)) + ' นาที', points: -(s.lateDeduction ?? 0) }
        ];
    }
}

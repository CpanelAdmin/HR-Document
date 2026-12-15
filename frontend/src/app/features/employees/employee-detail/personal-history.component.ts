import { Component, inject, ChangeDetectorRef, Input, OnChanges, ViewChild } from '@angular/core';
import { AdaptiveSelectComponent } from '../../../shared/autocomplete/adaptive-select.component';
import { Api } from '../../../core/services/api.service';
import { EmployeeScoreSummaryComponent } from './employee-score-summary.component';
import { EmployeeAssessmentHistoryComponent } from './employee-assessment-history.component';
import { EmployeeHistoryListComponent } from './employee-history-list.component';
import { EmployeeHistoryDialogComponent } from './employee-history-dialog.component';
import { HistoryRow, mapPersonalHistory } from './personal-history.mapper';
@Component({ selector: 'app-personal-history', standalone: true, imports: [AdaptiveSelectComponent, EmployeeScoreSummaryComponent, EmployeeAssessmentHistoryComponent, EmployeeHistoryListComponent, EmployeeHistoryDialogComponent], templateUrl: './personal-history.component.html', styleUrl: './personal-history.component.css' })
export class PersonalHistoryComponent implements OnChanges {
    @Input()
    employeeId = '';
    @ViewChild(EmployeeHistoryListComponent)
    history?: EmployeeHistoryListComponent;
    @ViewChild(EmployeeHistoryDialogComponent)
    dialog?: EmployeeHistoryDialogComponent;
    api = inject(Api);
    cd = inject(ChangeDetectorRef);
    score: any = null;
    scoreMessage = '';
    rows: HistoryRow[] = [];
    loading = true;
    error = '';
    private requestId = 0;
    year = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Bangkok', year: 'numeric' }).format(new Date()));
    years = Array.from({ length: this.year - 1999 }, (_, i) => this.year - i);
    get isOwn() { return this.employeeId === this.api.user()?.id; }
    get yearOptions() { return this.years.map(y => ({ value: String(y), label: String(y + 543) })); }
    ngOnChanges() { this.dialog?.closeDetail(); this.history?.reset(); this.rows = []; void this.load(); }
    selectYear(value: string) { const year = Number(value); if (!value || !this.years.includes(year) || year === this.year)
        return; this.year = year; void this.load(); }
    async load() { const request = ++this.requestId; this.loading = true; this.error = ''; this.score = null; try {
        const d = await this.api.get<any>('/personal-history?year=' + this.year + '&employeeId=' + encodeURIComponent(this.employeeId));
        if (request !== this.requestId)
            return;
        this.score = d.score;
        this.scoreMessage = d.scoreMessage;
        this.rows = mapPersonalHistory(d);
    }
    catch (e) {
        if (request === this.requestId)
            this.error = this.api.error(e);
    }
    finally {
        if (request === this.requestId) {
            this.loading = false;
            this.cd.markForCheck();
        }
    } }
}

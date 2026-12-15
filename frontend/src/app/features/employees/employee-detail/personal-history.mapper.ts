export interface HistoryRow {
    key: string;
    date: string;
    kind: string;
    text: string;
    fields: any[];
    items: any[];
    reviewers: any[];
    pending: string[];
}
export function parseHistoryJson(value: string) { try {
    return JSON.parse(value);
}
catch {
    return {};
} }
export function isAssessment(row: HistoryRow) { return ['ประเมินประจำปี', 'ประเมินผ่านโปร', 'ประเมินหลังสอน', 'ให้เกรด'].includes(row.kind); }
export function mapPersonalHistory(d: any): HistoryRow[] {
    const rows: any[] = [];
    const add = (key: string, date: string, kind: string, text: string) => { const row = { key, date, kind, text, fields: [] as any[], items: [] as any[], reviewers: [] as any[], pending: [] as string[] }; rows.push(row); return row; };
    for (const m of d.memos)
        add(m.id, m.date, m.kind === 'positive' ? 'MEMO ชม' : 'MEMO ตำหนิ', m.topic + '\n' + m.details);
    for (const w of d.warnings) {
        const m = parseHistoryJson(w.warningJson);
        add(w.id, m.date, 'ใบเตือน', w.number + ' · ' + m.documentType + '\n' + m.rule + ' ' + m.ruleTitle + '\n' + m.detail + (w.receiptStatus === 'cancelled' ? '\nยกเลิกแล้ว' : ''));
    }
    for (const l of d.leaves)
        add(l.id, l.startDate, 'การลาและขาดงาน', l.leaveType + ' · ' + l.startDate + ' – ' + l.endDate + ' · ' + l.totalDays + ' วัน\n' + l.note);
    for (const a of d.attendance)
        add('attendance' + a.month, a.month, 'ข้อมูลรายเดือน', 'มาสาย ' + (a.lateCount ?? 0) + ' ครั้ง · ' + (a.lateMinutes ?? 0) + ' นาที\nขาดงาน ' + (a.absentDays ?? '—') + ' · ลาป่วย ' + (a.sickDays ?? '—') + ' · ลากิจ ' + (a.personalDays ?? '—') + ' วัน');
    for (const a of d.assessments) {
        const r = parseHistoryJson(a.snapshotJson);
        add(a.id, a.endDate, a.assessmentType === 'probation' ? 'ประเมินผ่านโปร' : 'ประเมินประจำปี', a.startDate + ' – ' + a.endDate + '\nคะแนนรวม ' + (r.totalScore ?? '—') + ' · MEMO บวก ' + (r.memoBonus ?? 0) + ' · MEMO หัก ' + (r.memoPenalty ?? 0) + ' · หักอื่น ๆ ' + (r.deductionTotal ?? 0));
    }
    for (const a of d.training) {
        if (a.trainerSavedAt) {
            const r = parseHistoryJson(a.scoreSnapshotJson);
            add(a.id + 'trainer', a.period, 'ประเมินหลังสอน', 'คะแนนรวม ' + (r.totalScore ?? '—') + ' · MEMO บวก ' + (r.memoBonus ?? 0) + ' · MEMO หัก ' + (r.memoPenalty ?? 0) + ' · หักอื่น ๆ ' + (r.deductionTotal ?? 0) + '\n' + a.notes + (a.notesThai ? '\n' + a.notesThai : ''));
        }
        if (a.gradeSavedAt) {
            const r = parseHistoryJson(a.gradeSummaryJson);
            add(a.id + 'grade', a.period, 'ให้เกรด', 'เกรด ' + (r.letter || a.grade || '—') + ' · คะแนน ' + (r.total ?? '—') + '\n' + a.gradeNotes);
        }
    }
    for (const row of rows) {
        const a = d.assessments.find((x: any) => x.id === row.key);
        if (a) {
            const r = parseHistoryJson(a.snapshotJson);
            row.items = r.items ?? [];
            row.reviewers = r.reviewers ?? [];
            row.pending = r.pending ?? [];
            row.fields = [{ label: 'ช่วงประเมิน', value: a.startDate + ' – ' + a.endDate }, { label: 'คะแนนรวม', value: r.totalScore ?? '—' }, { label: 'คะแนนจากผู้ประเมิน', value: r.baseScore ?? '—' }, { label: 'MEMO ชม / ตำหนิ', value: (r.memoBonus ?? 0) + ' / −' + (r.memoPenalty ?? 0) }, { label: 'คะแนนหักอื่น ๆ', value: r.deductionTotal ?? 0 }, { label: 'ความเห็นเพิ่มเติม', value: r.details || '—' }, { label: 'ผู้บันทึก', value: a.recordedByName || '—' }];
        }
        const t = d.training.find((x: any) => row.key === x.id + 'trainer' || row.key === x.id + 'grade');
        if (t) {
            const grade = row.key.endsWith('grade'), topics = parseHistoryJson(grade ? t.gradeCriteriaJson : t.criteriaJson), scores = parseHistoryJson(grade ? t.gradeItemsJson : t.topicScoresJson);
            row.items = (Array.isArray(topics) ? topics : []).map((c: any, i: number) => ({ ...c, scores: [grade ? (Array.isArray(scores) ? scores.find((x: any) => x.criterionId === c.id)?.score : null) : (Array.isArray(scores) ? scores[i] : t.scores?.[i])], details: '' }));
            row.fields = [{ label: 'รอบประเมิน', value: t.period }, { label: grade ? 'หัวหน้างานผู้ให้เกรด' : 'ผู้บันทึกผล', value: grade ? t.gradeEmployeeName : t.recordedByName }, { label: 'ความเห็น', value: (grade ? t.gradeNotes : t.notes) || '—' }];
            if (!grade && t.notesThai)
                row.fields.push({ label: 'คำแปลไทย', value: t.notesThai });
            row.pending = grade ? [] : (parseHistoryJson(t.scoreSnapshotJson).pending ?? []);
        }
        const m = d.memos.find((x: any) => x.id === row.key);
        if (m)
            row.fields = [{ label: 'หัวข้อ', value: m.topic }, { label: 'รายละเอียด', value: m.details || '—' }, { label: 'ผู้บันทึก', value: m.recordedByName || '—' }];
        const w = d.warnings.find((x: any) => x.id === row.key);
        if (w) {
            const v = parseHistoryJson(w.warningJson);
            row.fields = [{ label: 'เลขเอกสาร', value: w.number }, { label: 'ประเภทใบเตือน', value: v.documentType }, { label: 'กฎที่เกี่ยวข้อง', value: (v.rule ?? '') + ' ' + (v.ruleTitle ?? '') }, { label: 'สาเหตุ / ความผิด', value: v.detail || '—' }, { label: 'มาตรการทางวินัย', value: v.penaltyClause || '—' }, { label: 'สถานะ', value: w.receiptStatus === 'cancelled' ? 'ยกเลิกแล้ว' : 'บันทึกแล้ว' }];
        }
        const l = d.leaves.find((x: any) => x.id === row.key);
        if (l)
            row.fields = [{ label: 'ประเภท', value: l.leaveType }, { label: 'ตั้งแต่วันที่', value: l.startDate }, { label: 'ถึงวันที่', value: l.endDate }, { label: 'จำนวนวัน', value: l.totalDays }, { label: 'หมายเหตุ', value: l.note || '—' }];
        const at = d.attendance.find((x: any) => 'attendance' + x.month === row.key);
        if (at)
            row.fields = [{ label: 'เดือน', value: at.month }, { label: 'มาสาย (ครั้ง)', value: at.lateCount ?? 0 }, { label: 'มาสาย (นาที)', value: at.lateMinutes ?? 0 }, ...([['Absent', 'ขาดงาน'], ['Sick', 'ลาป่วย'], ['Personal', 'ลากิจ'], ['Vacation', 'พักร้อน'], ['Unpaid', 'หยุดไม่จ่ายค่าจ้าง'], ['Ordination', 'ลาบวช']].map(([key, label]) => ({ label: label + ' (วัน)', value: at[key[0].toLowerCase() + key.slice(1) + 'Days'] ?? 'ยังไม่มีข้อมูล' })))];
    }
    return rows.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}

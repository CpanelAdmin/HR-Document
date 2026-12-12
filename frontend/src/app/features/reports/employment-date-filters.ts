import {ReportEmployee} from './report-summary';
export interface DateFilters {query:string;department:string;dateField:'startDate'|'resignationDate';from:string;to:string}
export function filterEmploymentDates(employees:ReportEmployee[],filters:DateFilters){const q=filters.query.trim().toLocaleLowerCase();return employees.filter(e=>{const date=e[filters.dateField];return !!date&&(!filters.from||date>=filters.from)&&(!filters.to||date<=filters.to)&&(!filters.department||e.department===filters.department)&&[e.code,e.name].join(' ').toLocaleLowerCase().includes(q);});}

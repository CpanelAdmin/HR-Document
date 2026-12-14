/** Parent routes are explicit: list/menu pages never fall back to Create Documents. */
export function backRouteFor(url:string,canManageEmployees:boolean):string|null {
 const parts=url.split(/[?#]/)[0].split('/').filter(Boolean);
 if(parts[0]!=='app')return null;
 const page=parts[1];
 if(page==='training-assessments'){
  if(parts[2]==='grade')return parts[3]?'/app/training-assessments/grade':null;
  return parts[2]==='learner'&&parts[3]?'/app/training-assessments':null;
 }
 if(page==='employees'&&parts[2]){
  if(parts[3])return '/app/employees/'+parts[2];
  return canManageEmployees?'/app/employees':null;
 }
 if(parts[2]&&['document-tracking','document-archive','permissions','recovery','templates','memos','warnings','leaves','employee-assessments','probation-assessments'].includes(page))return '/app/'+page;
 return null;
}

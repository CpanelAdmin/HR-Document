import JSZip from 'jszip';
const attendanceColumns=[{"key":"absentDays","label":"ขาดงาน"},{"key":"sickDays","label":"ลาป่วย"},{"key":"personalDays","label":"ลากิจ"},{"key":"vacationDays","label":"พักร้อน"},{"key":"unpaidDays","label":"หยุดไม่จ่ายค่าจ้าง"},{"key":"ordinationDays","label":"ลาบวช"}] as const;
export interface ImportRow{employeeCode:string;lateCount:number|null;lateMinutes:number|null;absentDays?:number|null;sickDays?:number|null;personalDays?:number|null;vacationDays?:number|null;unpaidDays?:number|null;ordinationDays?:number|null;}
export async function readLateness(file:File,month:string):Promise<ImportRow[]>{
 if(file.size>5*1024*1024)throw Error('ไฟล์ต้องไม่เกิน 5 MB');if(!file.name.toLowerCase().endsWith('.xlsx'))throw Error('รองรับไฟล์ Excel .xlsx');
 const zip=await JSZip.loadAsync(await file.arrayBuffer());
 const xml=async(path:string)=>{const entry=zip.file(path);if(!entry)throw Error('ไฟล์ Excel ไม่มีชีตข้อมูลที่รองรับ');const str=await entry.async('string');if(str.length>20000000)throw Error('ไฟล์มีข้อมูลมากเกินไป');const doc=new DOMParser().parseFromString(str.replace(/^\uFEFF/,''),'application/xml');if(doc.querySelector('parsererror'))throw Error('ไฟล์ Excel ไม่ถูกต้อง');return doc;};
 const shared=zip.file('xl/sharedStrings.xml')?Array.from((await xml('xl/sharedStrings.xml')).getElementsByTagNameNS('*','si')).map(e=>Array.from(e.getElementsByTagNameNS('*','t')).map(t=>t.textContent||'').join('')):[];
 const book=await xml('xl/workbook.xml'),rel=await xml('xl/_rels/workbook.xml.rels');const sheet=book.getElementsByTagNameNS('*','sheet')[0];const rid=sheet?.getAttribute('r:id');const target=Array.from(rel.getElementsByTagNameNS('*','Relationship')).find(e=>e.getAttribute('Id')===rid)?.getAttribute('Target');if(!target)throw Error('ไม่พบชีตแรก');const path=target.startsWith('/')?target.slice(1):'xl/'+target;
 const doc=await xml(path);const rows=Array.from(doc.getElementsByTagNameNS('*','row'));if(rows.length>10020)throw Error('รองรับสูงสุด 10,000 รายการ');const matrix=rows.map(row=>{const cells: string[]=[];for(const c of Array.from(row.getElementsByTagNameNS('*','c'))){if(c.getElementsByTagNameNS('*','f').length)throw Error('กรุณาใช้ค่าข้อมูล ไม่ใช้สูตรในไฟล์นำเข้า');const letters=(c.getAttribute('r')||'').match(/^[A-Z]+/)?.[0]||'A';let col=0;for(const l of letters)col=col*26+l.charCodeAt(0)-64;const type=c.getAttribute('t');const raw=c.getElementsByTagNameNS('*','v')[0]?.textContent||'';cells[col-1]=type==='s'?shared[Number(raw)]:type==='inlineStr'?Array.from(c.getElementsByTagNameNS('*','t')).map(t=>t.textContent||'').join(''):raw;}return cells;});
 return parseLatenessRows(matrix,month);
}
export function parseLatenessRows(matrix:string[][],month:string):ImportRow[]{
 matrix=matrix.map(r=>r.map(v=>String(v??'').trim()));
 const daily=matrix.findIndex(r=>['รหัส','วันที่','มาสาย'].every(h=>r.includes(h)));
 if(daily>=0)return parseTimeRows(matrix,daily,month);
 const headIndex=matrix.findIndex(r=>r.includes('รหัสพนักงาน')&&r.includes('นาทีมาสาย'));if(headIndex<0)throw Error('ต้องมีหัวคอลัมน์ เดือน, รหัสพนักงาน, จำนวนครั้ง, นาทีมาสาย');const head=matrix[headIndex];const idx=['เดือน','รหัสพนักงาน','จำนวนครั้ง','นาทีมาสาย'].map(x=>head.indexOf(x));if(idx.some(i=>i<0))throw Error('หัวคอลัมน์ไม่ครบ กรุณาใช้ไฟล์ตัวอย่าง');
 const num=(v:string|undefined)=>v!=null&&/^\d+$/.test(v.trim())?Number(v):null;
 return matrix.slice(headIndex+1).filter(r=>r.some(v=>String(v||'').trim())).map((r,i)=>{if(String(r[idx[0]]||'').trim()!==month)throw Error('รายการ '+(i+1)+': เดือนในไฟล์ไม่ตรงกับเดือนที่เลือก ใช้รูปแบบ ค.ศ. YYYY-MM');return {employeeCode:String(r[idx[1]]||'').trim(),lateCount:num(r[idx[2]]),lateMinutes:num(r[idx[3]])};});
}
function parseTimeRows(matrix:string[][],head:number,month:string):ImportRow[]{
 if(!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month))throw Error('กรุณาเลือกเดือนข้อมูล');
 const header=matrix[head],codeIndex=header.indexOf('รหัส'),dateIndex=header.indexOf('วันที่'),lateIndex=header.indexOf('มาสาย');
 const [year,m]=month.split('-').map(Number),from=Date.UTC(year,m-2,21),to=Date.UTC(year,m-1,20);
 const employees=new Map<string,ImportRow>(),seen=new Set<string>();
 for(let i=head+1;i<matrix.length;i++){
  const row=matrix[i];if(!row.some(v=>v))continue;
  const fail=(message:string):never=>{throw Error('แถว '+(i+1)+': '+message);};
  const code=(row[codeIndex]||'').toUpperCase();if(!code)fail('ไม่พบรหัสพนักงาน');
  const date=(row[dateIndex]||'').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if(!date)fail('วันที่ต้องเป็น วัน/เดือน/ปี ค.ศ.');
  const [,day,mon,yr]=date!,stamp=Date.UTC(Number(yr),Number(mon)-1,Number(day)),parsed=new Date(stamp);
  if(parsed.getUTCFullYear()!==Number(yr)||parsed.getUTCMonth()+1!==Number(mon)||parsed.getUTCDate()!==Number(day))fail('วันที่ไม่ถูกต้อง');
  if(stamp<from||stamp>to)fail('วันที่อยู่นอกรอบเดือน '+month+' (วันที่ 21 เดือนก่อน ถึงวันที่ 20 เดือนที่เลือก)');
  const key=code+':'+stamp;if(seen.has(key))fail('พบข้อมูลรหัส '+code+' ในวันที่เดียวกันซ้ำ');seen.add(key);
  const raw=row[lateIndex]||'';
  if(!/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw))fail('ค่ามาสายต้องเป็นจำนวนชั่วโมงตั้งแต่ 0 ขึ้นไป');
  const hours=Number(raw),minutes=Math.round(hours*60);
  if(!Number.isFinite(hours)||hours>24||(hours>0&&minutes===0)||Math.abs(hours*60-minutes)>0.01)fail('ค่าชั่วโมงมาสายไม่ถูกต้องหรือแปลงเป็นนาทีเต็มไม่ได้');
  const employee=employees.get(code)||{employeeCode:code,lateCount:0,lateMinutes:0};
  for(const column of attendanceColumns){const index=header.indexOf(column.label);if(index<0)continue;const value=row[index]||'';if(!/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value)||!Number.isFinite(Number(value))||Number(value)>1)fail(column.label+'ต้องเป็นจำนวนวัน 0–1 ต่อวัน');employee[column.key]=Math.round(((employee[column.key]??0)+Number(value))*10000)/10000;}
  employee.lateCount!+=minutes>0?1:0;employee.lateMinutes!+=minutes;employees.set(code,employee);
 }
 if(!employees.size)throw Error('ไม่พบข้อมูลรายวันในไฟล์');
 return [...employees.values()];
}


const fs=require('fs'),assert=require('assert/strict');
(async()=>{
 const base='http://127.0.0.1:5087/api';const config=JSON.parse(fs.readFileSync('.local/development.json','utf8').replace(/^\uFEFF/,''));
 let response=await fetch(base+'/auth/login',{method:'POST',headers:{'Content-Type':'application/json','X-Docflow-Request':'1'},body:JSON.stringify({employeeId:'ADMIN',password:config.AdminPassword})});assert.equal(response.status,200);
 const headers={'Content-Type':'application/json','X-Docflow-Request':'1',Cookie:response.headers.get('set-cookie').split(';')[0]};
 async function request(path,method='GET',body){const r=await fetch(base+path,{method,headers,...(body?{body:JSON.stringify(body)}:{})});if(!r.ok)throw Error(path+' '+r.status+' '+await r.text());return r.json();}
 const all=await request('/employees');const targets=all.filter(e=>/ตัวอย่าง|สมมติ|ทดสอบ/.test(e.name)&&e.employeeId!=='ADMIN');
 const departments=await request('/departments');const available=departments.map(d=>d.name);assert(available.length);
 const before=all.filter(e=>!targets.some(t=>t.id===e.id));
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const positions={'งานบุคคล':'เจ้าหน้าที่ทรัพยากรบุคคล','งานการเงิน':'เจ้าหน้าที่บัญชีและการเงิน','งานธุรการ':'เจ้าหน้าที่ธุรการ','เทคโนโลยีสารสนเทศ':'เจ้าหน้าที่ IT'};
 let profiles=0,employment=0;
 for(const [i,e] of targets.entries()){
  const department=e.department||available[i%available.length];const position=e.position||positions[department]||'เจ้าหน้าที่ประสานงาน';const salary=e.salary??(18000+i*750);
  if(department!==e.department||position!==e.position||salary!==e.salary){await request('/employees/'+e.id+'/employment-changes','POST',{expectedVersion:e.employmentVersion,department,position,salary,effectiveDate:today,reason:'เติมข้อมูลสมมติสำหรับทดสอบระบบ'});employment++;}
  const female=e.name.startsWith('มินตรา')||i%2===1;const defaults={nick:'ตัวอย่าง '+(i+1),title:female?'นางสาว':'นาย',fullNameEnglish:e.employeeId==='DEMO-HR-001'?'Somchai Jaidee (Demo)':'Demo Employee '+(i+1),gender:female?'หญิง':'ชาย',nationality:'ไทย',ethnicity:'ไทย',religion:'พุทธ',nationalId:'0000000000000',taxId:'0000000000000',maritalStatus:i%3===0?'สมรส':'โสด',childrenCount:i%3===0?1:0,phone:'000-000-0000',address:(i+1)+'/1 ถนนตัวอย่าง ตำบลสมมติ อำเภอเมือง จังหวัดชลบุรี 20000 (ข้อมูลสมมติ)',domicile:(i+1)+'/2 ถนนตัวอย่าง ตำบลสมมติ อำเภอเมือง จังหวัดเชียงใหม่ 50000 (ข้อมูลสมมติ)',start:'2024-'+String(i%12+1).padStart(2,'0')+'-01',birth:(1990+i%10)+'-'+String(i%12+1).padStart(2,'0')+'-15',manager:'หัวหน้างาน ตัวอย่าง',education:'ปริญญาตรี สาขาบริหารธุรกิจ มหาวิทยาลัยตัวอย่าง',emergency:'ผู้ติดต่อ ตัวอย่าง (ญาติ) 000-000-0000',motorcycleLicenseNumber:'DEMO-M-'+String(i+1).padStart(3,'0'),motorcycleLicenseExpiry:'2028-12-31',carLicenseNumber:'DEMO-C-'+String(i+1).padStart(3,'0'),carLicenseExpiry:'2029-12-31',medicalConditions:i%4===0?'ภูมิแพ้ (ข้อมูลสมมติสำหรับทดสอบ)':'ไม่มี (ข้อมูลสมมติสำหรับทดสอบ)',socialSecurityStatus:i%5===0?'uninsured':'insured'};
  const payload={...e,department,position};let changed=false;for(const [key,value]of Object.entries(defaults)){if(e[key]===null||e[key]===undefined||e[key]===''){payload[key]=value;changed=true;}}
  if(e.resignationDate&&!e.resignationCompliance){payload.resignationCompliance='compliant';changed=true;}
  if(changed){await request('/employees/'+e.id,'PUT',payload);profiles++;}
 }
 const after=await request('/employees');for(const e of before)assert.deepEqual(after.find(x=>x.id===e.id),e,'Non-demo employee changed');
 const fields=['department','position','salary','title','fullNameEnglish','nick','gender','birth','nationality','ethnicity','religion','nationalId','taxId','maritalStatus','childrenCount','phone','address','domicile','start','manager','education','emergency','motorcycleLicenseNumber','motorcycleLicenseExpiry','carLicenseNumber','carLicenseExpiry','medicalConditions','socialSecurityStatus'];
 for(const t of targets){const e=after.find(x=>x.id===t.id);for(const key of fields)assert(e[key]!==null&&e[key]!==undefined&&e[key]!=='',t.employeeId+' missing '+key);}
 console.log(JSON.stringify({demoEmployees:targets.length,profilesFilled:profiles,employmentChanges:employment,verifiedFields:fields.length,realAccountsUnchanged:before.length}));
})().catch(e=>{console.error(e.message);process.exitCode=1});

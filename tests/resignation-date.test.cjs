const fs=require('fs'),assert=require('node:assert/strict'),{execFileSync}=require('child_process');
const config=JSON.parse(fs.readFileSync('.local/development.json','utf8').replace(/^\uFEFF/,''));
const sql=q=>execFileSync('C:/Program Files/PostgreSQL/18/bin/psql.exe',['-h','127.0.0.1','-p','55439','-U','docflow','-d','docflow','-v','ON_ERROR_STOP=1','-At','-c',q],{env:{...process.env,PGPASSWORD:config.DatabasePassword},encoding:'utf8'});
async function req(path,body,cookie,method=body?'POST':'GET'){return fetch('http://127.0.0.1:5087/api'+path,{method,headers:{'Content-Type':'application/json','X-Docflow-Request':'1',...(cookie?{Cookie:cookie}:{})},...(body?{body:JSON.stringify(body)}:{})});}
(async()=>{let id;try{
 const a=await req('/auth/login',{employeeId:'ADMIN',password:config.AdminPassword});assert.equal(a.status,200);const ac=a.headers.get('set-cookie').split(';')[0];
 const code='RESIGN-TEST-'+Date.now();assert.equal((await req('/auth/register',{employeeId:code,email:code+'@example.invalid',password:'1',name:'Resignation integration test',resignationDate:'2026-12-31'})).status,201);
 const login=await req('/auth/login',{employeeId:code,password:'1'});let u=await login.json();id=u.id;const uc=login.headers.get('set-cookie').split(';')[0];assert.equal(u.resignationDate,'');
 assert.equal((await req('/employees/'+id,{...u,resignationDate:'2026-12-31'},uc,'PUT')).status,403);
 assert.equal((await req('/employees/'+id,{...u,resignationDate:'2026-02-30'},ac,'PUT')).status,400);
 assert.equal((await req('/employees/'+id,{...u,start:'2026-12-02',resignationDate:'2026-12-01'},ac,'PUT')).status,400);
 let r=await req('/employees/'+id,{...u,start:'2026-01-01',resignationDate:'2026-12-31'},ac,'PUT');assert.equal(r.status,200,await r.clone().text());u=await r.json();assert.equal(u.resignationDate,'2026-12-31');
 assert.equal((await req('/reports/employment',null,uc)).status,403);
 for(const field of ['resignationCompliance','socialSecurityStatus']){assert.equal((await req('/employees/'+id,{...u,[field]:field==='resignationCompliance'?'compliant':'insured'},uc,'PUT')).status,403);assert.equal((await req('/employees/'+id,{...u,[field]:'invalid'},ac,'PUT')).status,400);}
 r=await req('/employees/'+id,{...u,resignationCompliance:'noncompliant',socialSecurityStatus:'uninsured'},ac,'PUT');assert.equal(r.status,200);u=await r.json();assert.equal(u.resignationCompliance,'noncompliant');assert.equal(u.socialSecurityStatus,'uninsured');
 const report=await(await req('/reports/employment',null,ac)).json();const row=report.employees.find(e=>e.id===id);assert.equal(row.startDate,'2026-01-01');assert.equal(row.resignationDate,'2026-12-31');assert.equal(row.resignationCompliance,'noncompliant');assert.equal(row.socialSecurityStatus,'uninsured');

 assert.equal((await(await req('/auth/me',null,uc)).json()).resignationDate,'2026-12-31');
 assert(sql(`SELECT "Changes" FROM "AuditRecord" WHERE "EntityId"='${id}'`).includes('ResignationDate'));
 r=await req('/employees/'+id,{...u,resignationDate:''},ac,'PUT');assert.equal(r.status,200);assert.equal((await r.json()).resignationDate,'');
 console.log('PASS: optional date; registration ignored; manager-only editing; invalid and before-start dates rejected; persistence, audit, clearing; report values, restricted access and status validation.');
 }finally{if(id){assert(/^[a-f0-9-]+$/.test(id));sql(`BEGIN; DELETE FROM "AuditRecord" WHERE "EntityId"='${id}'; DELETE FROM "AspNetUsers" WHERE "Id"='${id}'; COMMIT;`);}}})().catch(e=>{console.error(e);process.exitCode=1});

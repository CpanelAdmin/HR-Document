
const fs=require('fs'),assert=require('assert/strict'),{execFileSync}=require('child_process');
const config=JSON.parse(fs.readFileSync('.local/development.json','utf8').replace(/^\uFEFF/,''));
const base='http://127.0.0.1:5087/api',id=crypto.randomUUID();
async function req(path,body,cookie,method=body?'POST':'GET'){return fetch(base+path,{method,headers:{'Content-Type':'application/json','X-Docflow-Request':'1',...(cookie?{Cookie:cookie}:{})},...(body?{body:JSON.stringify(body)}:{})});}
(async()=>{try{
let r=await req('/auth/login',{employeeId:'ADMIN',password:config.AdminPassword});assert.equal(r.status,200);const cookie=r.headers.get('set-cookie').split(';')[0];
const employees=await(await req('/employees',null,cookie)).json();const employee=employees.find(e=>e.employeeCode==='DEMO-HR-001')||employees[0];
const templates=await(await req('/templates',null,cookie)).json();const pdf=fs.readFileSync('samples/equipment-plain.pdf');
const payload={employeeKey:employee.id,title:'TEST Resume upload',category:templates[0].category,name:'resume.pdf',data:pdf.toString('base64')};
r=await req('/documents/'+id+'/archive',payload,null,'PUT');assert.equal(r.status,401);
r=await req('/documents/'+id+'/archive',{...payload,data:Buffer.from('invalid').toString('base64')},cookie,'PUT');assert.equal(r.status,400);
r=await req('/documents/'+id+'/archive',payload,cookie,'PUT');assert.equal(r.status,200,await r.clone().text());
r=await req('/documents/'+id+'/archive',payload,cookie,'PUT');assert.equal(r.status,200);
r=await req('/documents/'+id+'/archive',{...payload,title:'changed'},cookie,'PUT');assert.equal(r.status,409);
const rows=await(await req('/documents',null,cookie)).json();assert.equal(rows.filter(d=>d.id===id).length,1);
const doc=rows.find(d=>d.id===id);assert.equal(doc.receiptStatus,'stored');assert.equal(doc.status,'complete');assert.equal(doc.printCount,0);assert(doc.storedAt);assert.equal(doc.category,payload.category);
r=await req('/documents/'+id+'/original',null,cookie);assert.equal(r.status,200);assert.deepEqual(Buffer.from(await r.arrayBuffer()),pdf);
const previous=await(await req('/documents/previous?employeeKey='+employee.id,null,cookie)).json();assert(!previous.some(d=>d.id===id));
r=await req('/documents/'+id+'/reprint',{operationId:crypto.randomUUID()},cookie);assert.equal(r.status,200);
const after=await(await req('/documents',null,cookie)).json();assert.equal(after.find(d=>d.id===id).receiptStatus,'stored');assert.equal(after.find(d=>d.id===id).printCount,1);
console.log('PASS: authentication, PDF validation, upload, retry idempotency, immutable payload, stored status, byte-exact preview, excluded from prior print choices, reprint remains archived.');
}finally{execFileSync('C:/Program Files/PostgreSQL/18/bin/psql.exe',['-h','127.0.0.1','-p','55439','-U','docflow','-d','docflow','-v','ON_ERROR_STOP=1','-c',`BEGIN; DELETE FROM "AuditRecord" WHERE "EntityId"='${id}'; DELETE FROM "DocumentPrintEvent" WHERE "DocumentId"='${id}'; DELETE FROM "IssuedDocument" WHERE "Id"='${id}'; COMMIT;`],{env:{...process.env,PGPASSWORD:config.DatabasePassword}});}})().catch(e=>{console.error(e);process.exitCode=1});

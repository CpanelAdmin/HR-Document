const assert=require('node:assert/strict');const fs=require('fs');const {randomUUID}=require('crypto');const {PDFDocument}=require('pdf-lib');
const config=JSON.parse(fs.readFileSync('.local/development.json','utf8').replace(/^\uFEFF/,''));
async function req(path,body,cookie,method=body?'POST':'GET'){return fetch('http://127.0.0.1:5087/api'+path,{method,headers:{'Content-Type':'application/json','X-Docflow-Request':'1',...(cookie?{Cookie:cookie}:{})},...(body?{body:JSON.stringify(body)}:{})});}
(async()=>{const login=await req('/auth/login',{employeeId:'ADMIN',password:config.AdminPassword});assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0],admin=await login.json();
const stamp=Date.now(),code='DRAFT-TEST-'+stamp;assert.equal((await req('/auth/register',{employeeId:code,email:code+'@docflow.local',password:'1',name:'Draft test'})).status,201);
const empLogin=await req('/auth/login',{employeeId:code,password:'1'}),emp=await empLogin.json(),ec=empLogin.headers.get('set-cookie').split(';')[0];
const created=[];const draftId=randomUUID();fs.writeFileSync('.local/draft-test-cleanup.json',JSON.stringify({employeeId:emp.id,draftId,templates:created}));
const pdf=await PDFDocument.create();pdf.addPage();const bytes=await pdf.save();
for(const type of ['salary','position','department']){const r=await req('/templates',{title:'Draft integration '+type,department:'งานบุคคล',category:'integration-test',kind:'pdf',mappings:JSON.stringify([{target:'test',source:type==='salary'?'newSalary':type==='position'?'newPosition':'newDepartment'}]),availableToEmployees:true,data:Buffer.from(bytes).toString('base64'),changeType:type},cookie);assert.equal(r.status,201);created.push((await r.json()).id);fs.writeFileSync('.local/draft-test-cleanup.json',JSON.stringify({employeeId:emp.id,draftId,templates:created}));}

const department=(await (await req('/departments')).json())[0].name;
const input={employeeId:emp.id,templateIds:created,expectedVersion:emp.employmentVersion,newSalary:25000,newPosition:'Team Lead',newDepartment:department,effectiveDate:new Date(Date.now()+7*3600000).toISOString().slice(0,10),reason:'Pending change test'};
const put=async(path,data,c=cookie)=>{const match=path.match(/^\/documents\/([^/]+)\/files\/([^/]+)$/);const r=match?await req('/documents/'+match[1]+'/receipt',{operationId:match[2],status:'signed',reason:'',files:[{id:match[2],...data}]},c):await req(path,data,c,'PUT');assert.equal(r.status,200,await r.clone().text());return r;};
const me=async()=>await(await req('/auth/me',null,ec)).json();
assert.equal((await req('/document-drafts/'+draftId,input,ec,'PUT')).status,403);
await put('/document-drafts/'+draftId,input);
assert.equal((await me()).employmentVersion,emp.employmentVersion);
const data=Buffer.from(bytes).toString('base64'),docs=[];
for(const templateId of created){const id=randomUUID();docs.push(id);await put('/documents/'+id+'/print',{templateId,employeeKey:emp.id,data,operationId:randomUUID(),changeRequestId:draftId});}
assert.equal((await me()).employmentVersion,emp.employmentVersion);
assert.equal((await req('/document-drafts/'+draftId,{...input,newSalary:99000},cookie,'PUT')).status,409);
const receive=async(id,status,reason='',files=[],cookieOverride=cookie)=>await req('/documents/'+id+'/receipt',{operationId:randomUUID(),status,reason,files},cookieOverride);
assert.equal((await receive(docs[0],'refused')).status,200);
assert.equal((await receive(docs[0],'signed')).status,400);
assert.equal((await receive(docs[0],'refused','Employee declined',[],ec)).status,403);
assert.equal((await receive(docs[0],'refused','Employee declined')).status,200);
assert.equal((await me()).employmentVersion,emp.employmentVersion);
let receiptRows=await(await req('/documents',null,cookie)).json();let receipt=receiptRows.find(r=>r.id===docs[0]);assert.equal(receipt.status,'waiting');assert.equal(receipt.receiptStatus,'refused');assert.equal(receipt.files.length,0);assert.equal(receipt.receiptHistory.length,2);
assert.equal((await receive(docs[0],'correction','Incorrect title',[{id:randomUUID(),name:'evidence.pdf',data}])).status,200);
assert.equal((await me()).employmentVersion,emp.employmentVersion);
assert.equal((await req('/documents/'+docs[0]+'/files/'+randomUUID(),{name:'bypass.pdf',data},cookie,'PUT')).status,400);
const file=randomUUID();await put('/documents/'+docs[0]+'/files/'+file,{name:'signed.pdf',data});
assert.equal((await me()).employmentVersion,emp.employmentVersion);
let row=(await(await req('/document-changes',null,cookie)).json()).find(r=>r.id===draftId);assert.equal(row.attached,1);assert.equal(row.status,'waiting');
await put('/documents/'+docs[1]+'/files/'+randomUUID(),{name:'signed.pdf',data});
await put('/documents/'+docs[2]+'/files/'+randomUUID(),{name:'signed.pdf',data});
let after=await me();assert.equal(after.salary,25000);assert.equal(after.position,'Team Lead');assert.equal(after.department,department);assert.equal(after.employmentVersion,emp.employmentVersion+1);
await put('/documents/'+docs[0]+'/files/'+file,{name:'signed.pdf',data});
await put('/documents/'+docs[0]+'/files/'+randomUUID(),{name:'extra.pdf',data});
assert.equal((await me()).employmentVersion,after.employmentVersion);
assert.equal((await(await req('/employees/'+emp.id+'/employment-history',null,cookie)).json()).length,1);
row=(await(await req('/document-changes',null,cookie)).json()).find(r=>r.id===draftId);assert.equal(row.status,'applied');assert(row.appliedAt);assert.equal(row.attached,3);
assert.equal((await receive(docs[0],'refused','Cannot reverse')).status,409);
const cancelledDoc=randomUUID();await put('/documents/'+cancelledDoc+'/print',{templateId:created[0],employeeKey:emp.id,data,operationId:randomUUID()});
assert.equal((await receive(cancelledDoc,'cancelled')).status,200);
assert.equal((await receive(cancelledDoc,'signed','',[{id:randomUUID(),name:'signed.pdf',data}])).status,409);
receiptRows=await(await req('/documents',null,cookie)).json();assert.equal(receiptRows.find(r=>r.id===cancelledDoc).status,'cancelled');
console.log('PASS: refusal without files, correction with evidence, reasons optional, signature requires PDF, permission enforcement, cancellation retained and immutable, legacy upload cannot bypass signature.');
assert.equal((await req('/document-changes',null,ec)).status,403);

for(const scenario of ['scheduled','conflict']){
 const next=randomUUID();const baseline=await me();const date=scenario==='scheduled'?new Date(Date.now()+31*3600000).toISOString().slice(0,10):input.effectiveDate;
 await put('/document-drafts/'+next,{...input,templateIds:[created[0]],expectedVersion:baseline.employmentVersion,newSalary:27000,effectiveDate:date});
 const id=randomUUID();await put('/documents/'+id+'/print',{templateId:created[0],employeeKey:emp.id,data,operationId:randomUUID(),changeRequestId:next});
 if(scenario==='conflict'){const r=await req('/employees/'+emp.id+'/employment-changes',{expectedVersion:baseline.employmentVersion,department:baseline.department,position:'Updated elsewhere',salary:baseline.salary,effectiveDate:input.effectiveDate,reason:'Concurrency test'},cookie);assert.equal(r.status,201,await r.clone().text());}
 await put('/documents/'+id+'/files/'+randomUUID(),{name:'signed.pdf',data});
 const current=(await(await req('/document-changes',null,cookie)).json()).find(r=>r.id===next);assert.equal(current.status,scenario);assert.equal((await me()).salary,25000);
}
console.log('PASS: future effective date waits; concurrent employee changes are not overwritten.');
console.log('PASS: saved and printed changes leave employee unchanged; partial returns stay pending; complete returns apply once with history; repeat uploads do not apply twice; permissions and frozen printed requests enforced.');
})().catch(e=>{console.error(e);process.exitCode=1});

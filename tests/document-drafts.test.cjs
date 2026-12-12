const assert=require('node:assert/strict');const fs=require('fs');const {randomUUID}=require('crypto');const {PDFDocument}=require('pdf-lib');
const config=JSON.parse(fs.readFileSync('.local/development.json','utf8').replace(/^\uFEFF/,''));
async function req(path,body,cookie,method=body?'POST':'GET'){return fetch('http://127.0.0.1:5087/api'+path,{method,headers:{'Content-Type':'application/json','X-Docflow-Request':'1',...(cookie?{Cookie:cookie}:{})},...(body?{body:JSON.stringify(body)}:{})});}
(async()=>{const login=await req('/auth/login',{employeeId:'ADMIN',password:config.AdminPassword});assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0],admin=await login.json();
const stamp=Date.now(),code='DRAFT-TEST-'+stamp;assert.equal((await req('/auth/register',{employeeId:code,email:code+'@docflow.local',password:'1',name:'Draft test'})).status,201);
const empLogin=await req('/auth/login',{employeeId:code,password:'1'}),emp=await empLogin.json(),ec=empLogin.headers.get('set-cookie').split(';')[0];
const created=[];const draftId=randomUUID();fs.writeFileSync('.local/draft-test-cleanup.json',JSON.stringify({employeeId:emp.id,draftId,templates:created}));
const pdf=await PDFDocument.create();pdf.addPage();const bytes=await pdf.save();
for(const type of ['salary','position','department']){const r=await req('/templates',{title:'Draft integration '+type,department:'งานบุคคล',category:'integration-test',kind:'pdf',mappings:JSON.stringify([{target:'test',source:type==='salary'?'newSalary':type==='position'?'newPosition':'newDepartment'}]),availableToEmployees:true,data:Buffer.from(bytes).toString('base64'),changeType:type},cookie);assert.equal(r.status,201);created.push((await r.json()).id);fs.writeFileSync('.local/draft-test-cleanup.json',JSON.stringify({employeeId:emp.id,draftId,templates:created}));}
const types=await (await req('/templates',null,cookie)).json();assert(created.every(id=>types.some(t=>t.id===id&&t.changeType!=='general')));
const visible=await (await req('/templates',null,ec)).json();assert(created.every(id=>!visible.some(t=>t.id===id)));assert.equal((await req('/templates/'+created[0]+'/file',null,ec)).status,403);
const department=(await (await req('/departments')).json())[0].name;
const input={employeeId:emp.id,templateIds:created,expectedVersion:emp.employmentVersion,newSalary:25000,newPosition:'Team Lead',newDepartment:department,effectiveDate:'2027-01-01',reason:'Annual review'};
assert.equal((await req('/document-drafts/'+draftId,input,ec,'PUT')).status,403);
assert.equal((await req('/document-drafts/'+draftId,{...input,newSalary:-1},cookie,'PUT')).status,400);
assert.equal((await req('/document-drafts/'+draftId,{...input,expectedVersion:999},cookie,'PUT')).status,409);
assert.equal((await req('/document-drafts/'+draftId,input,cookie,'PUT')).status,200);
assert.equal((await req('/document-drafts/'+draftId,{...input,newSalary:26000},cookie,'PUT')).status,200);
const drafts=await (await req('/document-drafts',null,cookie)).json();const draft=drafts.find(d=>d.id===draftId);assert(draft.createdAt&&draft.updatedAt);assert.equal(JSON.parse(draft.payload).input.newSalary,26000);assert.equal(drafts.filter(d=>d.id===draftId).length,1);
const after=await (await req('/auth/me',null,ec)).json();for(const k of ['salary','department','position','employmentVersion'])assert.equal(after[k],emp[k]);
assert.equal((await (await req('/employees/'+emp.id+'/employment-history',null,cookie)).json()).length,0);
assert.equal((await req('/document-drafts',null,ec)).status,403);
assert.equal((await req('/templates/'+created[0]+'/settings',{changeType:'general',mappings:JSON.stringify([{target:'test',source:'newSalary'}])},cookie,'PUT')).status,400);
assert.equal((await req('/templates/'+created[0]+'/settings',{changeType:'salary',mappings:'[]'},cookie,'PUT')).status,200);
console.log('PASS: template types, mapping validation, restricted access, combined draft insert/update/read, invalid/stale values rejected, employee and history unchanged.');
})().catch(e=>{console.error(e);process.exitCode=1});

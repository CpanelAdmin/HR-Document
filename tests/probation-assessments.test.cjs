if(process.env.DOCFLOW_PROBATION_TEST!=='1')throw Error('Local test only');
const fs=require('fs'),assert=require('node:assert/strict'),cp=require('child_process');
(async()=>{const cfg=JSON.parse(fs.readFileSync('.local/development.json','utf8').replace(/^\uFEFF/,'')),base='http://127.0.0.1:5087/api';
async function req(path,method='GET',body,cookie=''){const r=await fetch(base+path,{method,headers:{'Content-Type':'application/json','X-Docflow-Request':'1',Cookie:cookie},...(body?{body:JSON.stringify(body)}:{})});const text=await r.text();let data;try{data=JSON.parse(text)}catch{data=text.slice(0,200)}return{status:r.status,data,cookie:r.headers.get('set-cookie')?.split(';')[0]};}
function sql(text){fs.writeFileSync('.local/probation-test.sql',text);cp.execFileSync('C:/Program Files/PostgreSQL/18/bin/psql.exe',['-h','127.0.0.1','-p','55439','-U','docflow','-d','docflow','-v','ON_ERROR_STOP=1','-f','.local/probation-test.sql'],{env:{...process.env,PGPASSWORD:cfg.DatabasePassword,PGCLIENTENCODING:"UTF8"},stdio:['ignore','ignore','pipe']});}
const admin=await req('/auth/login','POST',{employeeId:'ADMIN',password:cfg.AdminPassword});assert.equal(admin.status,200);const a=(p,m,b)=>req(p,m,b,admin.cookie),master=(await a('/employee-assessments/master')).data;const code='PROBATION-TEST-'+Date.now(),id=crypto.randomUUID(),annualId=crypto.randomUUID();let uid='',topicId=0;
try{const password=crypto.randomUUID();assert.equal((await req('/auth/register','POST',{employeeId:code,name:'ทดสอบผ่านโปร',email:code+'@example.invalid',password})).status,201);const user=await req('/auth/login','POST',{employeeId:code,password});uid=user.data.id;assert(uid);
assert.equal((await req('/employees/'+uid+'/probation-status','PUT',{statusId:1,version:0},user.cookie)).status,403);
assert.equal((await a('/employees/'+uid+'/probation-status','PUT',{statusId:999,version:0})).status,400);
sql('UPDATE "AspNetUsers" SET "Position"=\'IT (ยังไม่ผ่านโปร)\' WHERE "Id"=\''+uid+'\';UPDATE "AssessmentMaster" SET "Configured"=true;');
let criteria=(await a('/assessment-criteria?type=probation')).data;if(!criteria.length){const r=await a('/admin/assessment-topics','POST',{type:'probation',name:code,description:'ทดสอบ',maxScore:10});assert.equal(r.status,200);topicId=r.data.id;criteria=(await a('/assessment-criteria?type=probation')).data;}
let body={assessmentType:'probation',employeeId:uid,startDate:'2097-01-01',endDate:'2097-01-31',reviewerIds:[admin.data.id],items:criteria.map(c=>({criterionId:c.id,scores:[c.maxScore],details:'ทดสอบ'})),details:'ทดสอบผ่านโปร',version:0,ruleVersion:(await a('/employee-assessments/configuration')).data.version};
let r=await a('/employee-assessments/calculate','POST',body);assert.equal(r.status,400);assert(r.data.message.includes('ยังไม่ผ่านโปร'));
r=await a('/employees/'+uid+'/probation-status','PUT',{statusId:1,version:0});assert.equal(r.status,200);assert.equal((await a('/employees/'+uid+'/probation-status','PUT',{statusId:2,version:0})).status,409);
sql('UPDATE "AspNetUsers" SET "Position"=\'IT\' WHERE "Id"=\''+uid+'\';');
const profile=(await a('/employees')).data.find(e=>e.id===uid);assert.equal(profile.position,'IT');assert.equal(profile.positionDisplay,'IT (ยังไม่ผ่านโปร)');
r=await a('/employee-assessments/calculate','POST',body);assert.equal(r.status,200,JSON.stringify(r.data));assert.equal(r.data.assessmentType,'probation');assert.equal(r.data.items.length,criteria.length);
r=await a('/employee-assessments/'+id,'PUT',body);assert.equal(r.status,200,JSON.stringify(r.data));assert.equal((await a('/employee-assessments/'+id,'PUT',body)).status,409);
assert((await a('/employee-assessments?type=probation')).data.some(x=>x.id===id));assert(!(await a('/employee-assessments')).data.some(x=>x.id===id));
const annual=(await a('/assessment-criteria')).data;r=await a('/employee-assessments/'+annualId,'PUT',{...body,assessmentType:'annual',items:annual.map(c=>({criterionId:c.id,scores:[c.maxScore]}))});assert.equal(r.status,200,JSON.stringify(r.data));
r=await a('/employees/'+uid+'/probation-status','PUT',{statusId:2,version:1});assert.equal(r.status,200);
assert.equal((await a('/employee-assessments/calculate','POST',body)).status,400);assert.equal((await a('/employee-assessments/'+crypto.randomUUID(),'PUT',{...body,endDate:'2097-02-28'})).status,400);assert.equal((await a('/employee-assessments/'+id)).status,200);
console.log('PASS: status ID eligibility, text cannot bypass, manager permissions, version conflicts, position suffix, probation criteria/calculation, immutable history, annual isolation and same dates, status revalidation at save');
}finally{sql('BEGIN;DELETE FROM "EmployeeAssessment" WHERE "Id" IN (\''+id+'\',\''+annualId+'\');'+(topicId?'DELETE FROM "AssessmentCriterion" WHERE "Id"='+topicId+';':'')+'DELETE FROM "AspNetUsers" WHERE "EmployeeCode"=\''+code+'\';UPDATE "AssessmentMaster" SET "Configured"='+master.configured+';COMMIT;');}
})().catch(e=>{console.error(e);process.exitCode=1});

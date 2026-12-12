const assert=require('node:assert/strict');
const base='http://127.0.0.1:5087/api';
async function req(path,body,cookie,method){return fetch(base+path,{method:method||(body?'POST':'GET'),headers:{'Content-Type':'application/json','X-Docflow-Request':'1',...(cookie?{Cookie:cookie}:{})},...(body?{body:JSON.stringify(body)}:{})});}
(async()=>{
 const account={employeeId:"TEST-HISTORY",email:'history.test@docflow.local',password:'1',name:'พนักงาน ทดสอบประวัติ',department:'งานบุคคล',position:'เจ้าหน้าที่ทดสอบ'};
 assert([201,409].includes((await req('/auth/register',account)).status));
 const login=await req('/auth/login',account);assert.equal(login.status,200);let employee=await login.json();const config=JSON.parse(require('node:fs').readFileSync('.local/development.json'));const managerLogin=await req('/auth/login',{email:config.AdminEmail,password:config.AdminPassword});assert.equal(managerLogin.status,200);const manager=await managerLogin.json();const cookie=managerLogin.headers.get('set-cookie').split(';')[0];const route='/employees/'+employee.id;
 assert.equal((await req(route+'/employment-history')).status,401);
 const oldHistory=await (await req(route+'/employment-history',null,cookie)).json();
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const change={department:employee.department==='งานบุคคล'?'งานธุรการ':'งานบุคคล',position:'ตำแหน่งทดสอบ '+(employee.employmentVersion+1),salary:(employee.salary??24500)+500,effectiveDate:today,reason:'ข้อมูลสมมติสำหรับตรวจการเก็บประวัติ',expectedVersion:employee.employmentVersion};
 assert.equal((await req(route+'/employment-changes',{...change,salary:-1},cookie)).status,400);
 assert.equal((await req(route+'/employment-changes',{...change,reason:''},cookie)).status,400);
 assert.equal((await req(route+'/employment-changes',{...change,effectiveDate:'2099-01-01'},cookie)).status,400);
 const results=await Promise.all([req(route+'/employment-changes',change,cookie),req(route+'/employment-changes',change,cookie)]);
 assert.deepEqual(results.map(r=>r.status).sort(),[201,409]);
 const history=await (await req(route+'/employment-history',null,cookie)).json();assert.equal(history.length,oldHistory.length+1);const row=history[0];assert.equal(row.oldDepartment,employee.department);assert.equal(row.newDepartment,change.department);assert.equal(row.oldPosition,employee.position);assert.equal(row.newPosition,change.position);assert.equal(row.oldSalary,employee.salary);assert.equal(row.newSalary,change.salary);assert.equal(row.recordedByCode,manager.employeeId);assert.equal(row.employeeCode,employee.employeeId);
 const current=(await (await req('/employees',null,cookie)).json()).find(e=>e.id===employee.id);assert.equal(current.salary,change.salary);assert.equal(current.employmentVersion,employee.employmentVersion+1);
 assert.equal((await req(route+'/employment-changes',{...change,expectedVersion:current.employmentVersion},cookie)).status,400);
 assert.equal((await req(route,{...current,department:employee.department},cookie,'PUT')).status,400);
 assert.equal((await req(route+'/employment-changes',{...change,position:'ย้อนหลัง',effectiveDate:'2000-01-01',expectedVersion:current.employmentVersion},cookie)).status,400);
 const secondChange={...change,salary:change.salary+500,reason:'ข้อมูลสมมติ: ตรวจเก็บรอบถัดไปโดยไม่ทับรอบเดิม',expectedVersion:current.employmentVersion};
 assert.equal((await req(route+'/employment-changes',secondChange,cookie)).status,201);
 const allHistory=await (await req(route+'/employment-history',null,cookie)).json();assert.equal(allHistory.length,oldHistory.length+2);
 for(const previous of history)assert.deepEqual(allHistory.find(r=>r.id===previous.id),previous);
 assert.equal(allHistory[0].oldSalary,change.salary);assert.equal(allHistory[0].newSalary,secondChange.salary);
 console.log('PASS: immutable before/after history, employee/actor codes, atomic current profile, concurrent submission conflict, negative/future/empty/no-change rejection, profile bypass and out-of-order dates blocked.');
})().catch(e=>{console.error(e);process.exitCode=1});

const assert=require('node:assert/strict');
const base='http://127.0.0.1:5087/api';
async function post(path,body){return fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json','X-Docflow-Request':'1'},body:JSON.stringify(body)});}
(async()=>{
const stamp=Date.now();const account={employeeId:' test-'+stamp+' ',email:'code.'+stamp+'@docflow.local',password:'1',name:'ทดสอบรหัสพนักงาน',department:'งานบุคคล'};
for(const code of ['', '   ', 'a'.repeat(51)])assert.equal((await post('/auth/register',{...account,employeeId:code})).status,400);
assert.equal((await post('/auth/register',account)).status,201);
const login=await post('/auth/login',account);assert.equal(login.status,200);const employee=await login.json();assert.equal(employee.employeeId,'TEST-'+stamp);
assert.equal((await post('/auth/register',{...account,email:'duplicate.'+stamp+'@docflow.local',employeeId:'TEST-'+stamp})).status,409);
const concurrent={...account,employeeId:'RACE-'+stamp};const results=await Promise.all([post('/auth/register',{...concurrent,email:'race1.'+stamp+'@docflow.local'}),post('/auth/register',{...concurrent,email:'race2.'+stamp+'@docflow.local'})]);assert.deepEqual(results.map(r=>r.status).sort(),[201,409]);
console.log('PASS: required manual employee code, trim/case normalization, persistence, length validation and concurrent duplicate protection.');
})().catch(e=>{console.error(e);process.exitCode=1});

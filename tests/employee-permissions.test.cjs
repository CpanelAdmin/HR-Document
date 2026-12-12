const assert=require('node:assert/strict');const fs=require('node:fs');
const base='http://127.0.0.1:5087/api';async function req(path,body,cookie,method){return fetch(base+path,{method:method||(body?'POST':'GET'),headers:{'Content-Type':'application/json','X-Docflow-Request':'1',...(cookie?{Cookie:cookie}:{})},...(body?{body:JSON.stringify(body)}:{})});}
(async()=>{
const login=await req('/auth/login',{email:'history.test@docflow.local',password:'1'});assert.equal(login.status,200);const employee=await login.json(),cookie=login.headers.get('set-cookie').split(';')[0];
assert.equal((await req('/employees',null,cookie)).status,403);
assert.equal((await req('/auth/me',null,cookie)).status,200);
assert.equal((await req('/employees/'+employee.id,employee,cookie,'PUT')).status,200);
assert.equal((await req('/employees/'+employee.id+'/employment-history',null,cookie)).status,403);
const config=JSON.parse(fs.readFileSync('.local/development.json'));const loginAdmin=await req('/auth/login',{email:config.AdminEmail,password:config.AdminPassword});assert.equal(loginAdmin.status,200);const admin=await loginAdmin.json(),adminCookie=loginAdmin.headers.get('set-cookie').split(';')[0];
assert.equal((await req('/employees/'+admin.id,employee,cookie,'PUT')).status,403);
assert.equal((await req('/employees/'+admin.id+'/activity',null,cookie)).status,403);
assert.equal((await req('/employees/'+employee.id+'/employment-changes',{},cookie)).status,403);
assert.equal((await req('/employees',null,adminCookie)).status,200);
assert.equal((await req('/employees/'+employee.id+'/employment-history',null,adminCookie)).status,200);
assert.equal((await req('/employees')).status,401);
console.log('PASS: own profile allowed, employee directory/other profiles/history/mutations denied, Admin directory and history allowed.');
})().catch(e=>{console.error(e);process.exitCode=1});
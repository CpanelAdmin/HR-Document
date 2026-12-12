const assert=require('node:assert/strict');
const base='http://127.0.0.1:5087/api';
async function req(path,body,cookie,method){return fetch(base+path,{method:method||(body?'POST':'GET'),headers:{'Content-Type':'application/json','X-Docflow-Request':'1',...(cookie?{Cookie:cookie}:{})},...(body?{body:JSON.stringify(body)}:{})});}
(async()=>{
 const account={employeeId:"TEST-AUDIT-"+Date.now(),email:'audit.'+Date.now()+'@docflow.local',password:'1',name:'ทดสอบวันที่และประวัติ',department:'งานบุคคล'};
 assert.equal((await req('/auth/register',account)).status,201);
 const login=await req('/auth/login',account);assert.equal(login.status,200);const employee=await login.json();const cookie=login.headers.get('set-cookie').split(';')[0];const path='/employees/'+employee.id;
 assert(employee.createdAt&&employee.updatedAt);assert(!Number.isNaN(Date.parse(employee.createdAt)));
 assert.equal((await req(path+'/activity')).status,401);
 const update=await req(path,{...employee,nick:'แก้ไขชื่อเล่น',phone:'0800000000',createdAt:'1900-01-01',updatedAt:'1900-01-01'},cookie,'PUT');assert.equal(update.status,200);const saved=await update.json();
 assert.equal(saved.createdAt,employee.createdAt);assert(Date.parse(saved.updatedAt)>=Date.parse(employee.updatedAt));
 const history=await (await req(path+'/activity',null,cookie)).json();const row=history.find(r=>r.action==='update');assert(row);assert.equal(row.actorId,employee.id);assert(row.recordedAt.endsWith('Z'));
 const fields=JSON.parse(row.changes);assert(fields.some(f=>f.field==='Nick'&&f.newValue==='แก้ไขชื่อเล่น'&&f.oldValue===''));assert(fields.some(f=>f.field==='PhoneNumber'&&f.newValue==='0800000000'));
 assert(history.some(r=>r.action==='create'));assert(!JSON.stringify(history).match(/PasswordHash|SecurityStamp|ConcurrencyStamp|AccessToken/));
 const count=history.length;assert.equal((await req(path,saved,cookie,'PUT')).status,200);assert.equal((await (await req(path+'/activity',null,cookie)).json()).length,count);
 console.log('PASS: server timestamps, preserved creation date, dated before/after audit, actor, anonymous denial, no secrets, no duplicate no-op audit.');
})().catch(e=>{console.error(e);process.exitCode=1});

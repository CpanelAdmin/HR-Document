const assert=require('node:assert/strict');
async function req(path,body,cookie){return fetch('http://127.0.0.1:5087/api'+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json','X-Docflow-Request':'1',...(cookie?{Cookie:cookie}:{})},...(body?{body:JSON.stringify(body)}:{})});}
(async()=>{
const adminLogin=await req('/auth/login',{employeeId:'admin',password:'123456'});assert.equal(adminLogin.status,200);const admin=await adminLogin.json();assert(admin.roles.includes('Admin'));assert.equal(admin.employeeId,'ADMIN');const adminCookie=adminLogin.headers.get('set-cookie').split(';')[0];
const stamp=Date.now(),account={employeeId:'RECOVERY-'+stamp,email:'recovery.'+stamp+'@docflow.local',name:'ทดสอบคำขอกู้บัญชี',password:'1'};
assert.equal((await req('/auth/register',account)).status,201);const login=await req('/auth/login',{employeeId:account.employeeId,password:'1'});assert.equal(login.status,200);const employee=await login.json(),cookie=login.headers.get('set-cookie').split(';')[0];
assert.equal((await req('/auth/login',{email:account.email,password:'1'})).status,400);
assert.equal((await req('/auth/recovery-request',{...account,name:'ไม่ตรง'})).status,200);
let rows=await (await req('/admin/recovery-requests',null,adminCookie)).json();assert(!rows.some(r=>r.userId===employee.id));
assert.equal((await req('/auth/recovery-request',account)).status,200);assert.equal((await req('/auth/recovery-request',account)).status,200);
rows=await (await req('/admin/recovery-requests',null,adminCookie)).json();const mine=rows.filter(r=>r.userId===employee.id);assert.equal(mine.length,1);assert(mine[0].createdAt);const route='/admin/recovery-requests/'+mine[0].id+'/review';
assert.equal((await req('/admin/recovery-requests',null,cookie)).status,403);assert.equal((await req(route,{approve:true,password:'2'},cookie)).status,403);assert.equal((await req(route,{approve:true,password:'2'})).status,401);
assert.equal((await req(route,{approve:true,password:'2'},adminCookie)).status,200);assert.equal((await req(route,{approve:true,password:'3'},adminCookie)).status,409);
assert.equal((await req('/auth/me',null,cookie)).status,401);assert.equal((await req('/auth/login',{employeeId:account.employeeId,password:'1'})).status,401);assert.equal((await req('/auth/login',{employeeId:account.employeeId,password:'2'})).status,200);
const result=(await (await req('/admin/recovery-requests',null,adminCookie)).json()).find(r=>r.id===mine[0].id);assert.equal(result.status,'approved');assert(result.reviewedAt);assert.equal(result.reviewedBy,admin.id);
assert.equal((await req('/auth/reset-password',{email:account.email,otp:'123456',password:'4'})).status,404);
console.log('PASS: admin login, employee-code login, matched personal details, duplicate request suppression, Admin-only approval, replay rejection, password change, session revocation, dated review and removed OTP endpoint.');
})().catch(e=>{console.error(e);process.exitCode=1});
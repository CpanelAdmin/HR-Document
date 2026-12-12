const fs=require('fs'),assert=require('node:assert/strict');
async function req(path,body,cookie,method=body?'POST':'GET'){return fetch('http://127.0.0.1:5087/api'+path,{method,headers:{'Content-Type':'application/json','X-Docflow-Request':'1',...(cookie?{Cookie:cookie}:{})},...(body?{body:JSON.stringify(body)}:{})});}
(async()=>{
 const config=JSON.parse(fs.readFileSync('.local/development.json','utf8').replace(/^\uFEFF/,''));
 const adminLogin=await req('/auth/login',{employeeId:'ADMIN',password:config.AdminPassword});assert.equal(adminLogin.status,200);const admin=await adminLogin.json(),ac=adminLogin.headers.get('set-cookie').split(';')[0];
 const code='ACCESS-TEST-'+Date.now();assert.equal((await req('/auth/register',{employeeId:code,name:'Access integration test',email:code+'@example.invalid',password:'1'})).status,201);
 const login=async()=>{const r=await req('/auth/login',{employeeId:code,password:'1'});assert.equal(r.status,200);return {user:await r.json(),cookie:r.headers.get('set-cookie').split(';')[0]};};let session=await login();const id=session.user.id;fs.writeFileSync('.local/access-test-cleanup.json',JSON.stringify({id,code}));
 assert.equal((await req('/admin/access-users')).status,401);assert.equal((await req('/admin/access-users',null,session.cookie)).status,403);
 assert.equal((await req('/admin/access-users/'+id,{role:'Admin',expectedRoles:['Employee']},session.cookie,'PUT')).status,403);
 assert.equal((await req('/admin/access-users/'+id,{role:'Unknown',expectedRoles:['Employee']},ac,'PUT')).status,400);
 assert.equal((await req('/admin/access-users/'+admin.id,{role:'Employee',expectedRoles:admin.roles},ac,'PUT')).status,400);
 let r=await req('/admin/access-users/'+id,{role:'HR',expectedRoles:['Employee']},ac,'PUT');assert.equal(r.status,200,await r.clone().text());
 assert.equal((await req('/auth/me',null,session.cookie)).status,401);session=await login();assert(session.user.roles.includes('HR'));assert.equal((await req('/employees',null,session.cookie)).status,200);assert.equal((await req('/admin/access-users',null,session.cookie)).status,403);
 assert.equal((await req('/admin/access-users/'+id,{role:'Employee',expectedRoles:['Employee']},ac,'PUT')).status,409);
 r=await req('/admin/access-users/'+id,{role:'Employee',expectedRoles:session.user.roles},ac,'PUT');assert.equal(r.status,200,await r.clone().text());
 assert.equal((await req('/employees',null,session.cookie)).status,401);session=await login();assert.deepEqual(session.user.roles,['Employee']);assert.equal((await req('/employees',null,session.cookie)).status,403);
 const detail=await(await req('/admin/access-users/'+id,null,ac)).json();assert.equal(detail.history.length,2);assert(detail.history.every(h=>h.actorName&&h.recordedAt));assert.deepEqual(JSON.parse(detail.history[0].changes).after,['Employee']);
 const list=await(await req('/admin/access-users',null,ac)).json();assert(list.some(u=>u.id===id));assert(!('salary' in list[0]));
 console.log('PASS: admin-only permissions; role grant/revoke enforced; sessions invalidated; stale updates rejected; self-change prevented; audit timestamps preserved.');
})().catch(e=>{console.error(e);process.exitCode=1});

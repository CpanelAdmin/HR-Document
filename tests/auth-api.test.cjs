const assert = require('node:assert/strict');
const fs = require('node:fs');
const engine = require('../template-engine');
const base = 'http://127.0.0.1:5087/api';
async function request(path, data, cookie, method) {
  return fetch(base + path, {method: method || (data ? 'POST' : 'GET'),headers:{'Content-Type':'application/json','X-Docflow-Request':'1',...(cookie?{Cookie:cookie}:{})},...(data?{body:JSON.stringify(data)}:{})});
}
(async()=>{
  assert.equal((await request('/employees')).status,401);
  const account = {employeeId:"TEST-AUTH",name:'พนักงาน ทดสอบ Angular',email:'angular.test@docflow.local',password:'DocflowTest2026',department:'งานบุคคล',position:'เจ้าหน้าที่ทดสอบ',nick:'ทดสอบ',phone:'',address:'',start:'',birth:'',manager:'',education:'',emergency:''};
  const registration = await request('/auth/register',account);assert([201,409].includes(registration.status));
  assert.equal((await request('/auth/register',account)).status,409);
  assert.equal((await request('/auth/register',{...account,email:'bad@docflow.local',password:''})).status,400);
  const simpleAccount={...account,employeeId:"TEST-SIMPLE",email:'simple.password@docflow.local',password:'1',name:'ทดสอบรหัสผ่านแบบสั้น'};
  assert([201,409].includes((await request('/auth/register',simpleAccount)).status));
  assert.equal((await request('/auth/login',simpleAccount)).status,200);
  assert.equal((await request('/auth/login',{email:account.email,password:'wrong'})).status,401);
  const login = await request('/auth/login',account);assert.equal(login.status,200);
  const setCookie=login.headers.get('set-cookie');assert.match(setCookie,/httponly/i);assert.match(setCookie,/samesite=strict/i);const cookie=setCookie.split(';')[0];
  const profile=await login.json();assert.deepEqual(profile.roles,['Employee']);assert.equal(profile.phone,'');
  assert.equal((await request('/auth/me',null,cookie)).status,200);
  assert.equal((await request('/templates',{title:'not permitted'},cookie)).status,403);
  assert.equal((await fetch(base+'/auth/logout',{method:'POST',headers:{Cookie:cookie}})).status,403);
  assert.equal((await request('/employees/'+profile.id,{...account,address:''},cookie,'PUT')).status,200);
  const credentials=JSON.parse(fs.readFileSync('.local/development.json'));
  const admin=await request('/auth/login',{email:credentials.AdminEmail,password:credentials.AdminPassword});assert.equal(admin.status,200);const adminCookie=admin.headers.get('set-cookie').split(';')[0];
  const templates=await (await request('/templates',null,adminCookie)).json();
  for(const [filename,title,kind] of [['employee-template.docx','แบบข้อมูลพนักงานใหม่','docx'],['employee-form.pdf','ใบข้อมูลพนักงาน — PDF','pdf']]) {
    if(templates.some(t=>t.title===title))continue;
    const bytes=fs.readFileSync('samples/'+filename);const analysis=kind==='docx'?engine.analyzeWord(bytes):await engine.analyzePDF(bytes);
    const known=['name','employeeId','position','department','startDate','email','phone','address','date'];
    const mappings=analysis.fields.map(f=>({...f,label:f.target,source:known.includes(f.target)?f.target:'manual'}));
    const saved=await request('/templates',{title,department:'งานบุคคล',category:'พนักงานใหม่',kind,mappings:JSON.stringify(mappings),availableToEmployees:true,data:bytes.toString('base64')},adminCookie);assert.equal(saved.status,201);
  }
  const visible=await (await request('/templates',null,cookie)).json();assert(visible.length>=2);
  assert.equal((await request('/templates/'+visible[0].id+'/file',null,cookie)).status,200);
  assert.equal((await request('/auth/logout',{},cookie)).status,204);
  console.log('PASS: register, duplicate/empty-password rejection, single-character numeric password acceptance, login, HttpOnly session, employee persistence, CSRF header, server admin permission, sample template upload and authorized download.');
})().catch(e=>{console.error(e);process.exitCode=1;});

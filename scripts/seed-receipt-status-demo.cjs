const fs=require('fs');const assert=require('node:assert/strict');
process.chdir(require('path').resolve(__dirname,'..'));
async function req(path,body,cookie,method=body?'POST':'GET'){
 const r=await fetch('http://127.0.0.1:5087/api'+path,{method,headers:{'Content-Type':'application/json','X-Docflow-Request':'1',...(cookie?{Cookie:cookie}:{})},...(body?{body:JSON.stringify(body)}:{})});
 if(!r.ok)throw Error(path+' '+r.status+' '+await r.text());const text=await r.text();return text?JSON.parse(text):null;
}
(async()=>{
 const config=JSON.parse(fs.readFileSync('.local/development.json','utf8').replace(/^\uFEFF/,''));
 const login=await fetch('http://127.0.0.1:5087/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json','X-Docflow-Request':'1'},body:JSON.stringify({employeeId:'ADMIN',password:config.AdminPassword})});assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];
 const employee=(await req('/employees',null,cookie)).find(e=>e.employeeId==='DEMO-HR-001');assert(employee,'Missing demo employee');
 const templates=await req('/templates',null,cookie);const existing=await req('/documents',null,cookie);
 const specs=[
 {id:'e1de9086-f043-492d-81c1-3ed5a4321001',print:'e1de9086-f043-492d-81c1-3ed5a4321011',receipt:'e1de9086-f043-492d-81c1-3ed5a4321021',status:'refused',type:'salary',title:'[ตัวอย่าง] หนังสือปรับเงินเดือน',reason:'ตัวอย่าง: พนักงานไม่ยอมลงนามในหนังสือปรับเงินเดือน',files:[]},
 {id:'e1de9086-f043-492d-81c1-3ed5a4321002',print:'e1de9086-f043-492d-81c1-3ed5a4321012',receipt:'e1de9086-f043-492d-81c1-3ed5a4321022',status:'cancelled',type:'position',title:'[ตัวอย่าง] หนังสือปรับตำแหน่ง',reason:'ตัวอย่าง: ยกเลิกเอกสารเนื่องจากข้อมูลตำแหน่งไม่ถูกต้อง',files:[{id:'e1de9086-f043-492d-81c1-3ed5a4321032',name:'ตัวอย่างเอกสารที่ต้องแก้ไข-ยังไม่ได้ลงนาม.pdf'}]}
 ];
 for(const spec of specs){
  const template=templates.find(t=>t.title===spec.title&&t.changeType===spec.type);assert(template,'Missing template '+spec.title);
  const data=fs.readFileSync('samples/employment-changes/'+spec.type+'-example.pdf').toString('base64');
  const found=existing.find(d=>d.id===spec.id);
  if(!found)await req('/documents/'+spec.id+'/print',{templateId:template.id,employeeKey:employee.id,data,operationId:spec.print},cookie,'PUT');
  // Never overwrite a later user action when the seed is run again.
  if(!found||found.receiptStatus==='waiting'&&!found.receiptHistory.length)await req('/documents/'+spec.id+'/receipt',{operationId:spec.receipt,status:spec.status,reason:spec.reason,files:spec.files.map(f=>({...f,data}))},cookie);
 }
 const rows=(await req('/documents',null,cookie)).filter(d=>specs.some(s=>s.id===d.id));assert.equal(rows.length,2);
 const after=(await req('/employees',null,cookie)).find(e=>e.id===employee.id);
 for(const key of ['department','position','salary','employmentVersion'])assert.equal(after[key],employee[key]);
 console.log(JSON.stringify({employeeCode:employee.employeeId,name:employee.name,url:'http://localhost:4200/app/document-tracking/'+employee.id+'?from=tracking',documents:rows.map(d=>({number:d.number,title:d.title,status:d.receiptStatus,trackingStatus:d.status,files:d.files.length,history:d.receiptHistory.length}))},null,2));
})().catch(e=>{console.error(e);process.exitCode=1});

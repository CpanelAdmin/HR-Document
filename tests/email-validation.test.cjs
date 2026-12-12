const assert=require('node:assert/strict');
async function post(path,data){return fetch('http://127.0.0.1:5087/api'+path,{method:'POST',headers:{'Content-Type':'application/json','X-Docflow-Request':'1'},body:JSON.stringify(data)});}
(async()=>{
assert.equal((await post('/auth/check-email',{email:'invalid'})).status,400);
const used=await post('/auth/check-email',{email:' HISTORY.TEST@docflow.local '});assert.equal(used.status,200);assert.deepEqual(await used.json(),{available:false});
const stamp=Date.now(),email='email.check.'+stamp+'@docflow.local';assert.deepEqual(await (await post('/auth/check-email',{email})).json(),{available:true});
const data={email,password:'1',name:'ทดสอบอีเมลซ้ำ',employeeId:'EMAIL-'+stamp};const results=await Promise.all([post('/auth/register',data),post('/auth/register',{...data,email:email.toUpperCase(),employeeId:'EMAIL2-'+stamp})]);assert.deepEqual(results.map(r=>r.status).sort(),[201,409]);assert.equal((await results.find(r=>r.status===409).json()).code,'email_taken');
assert.deepEqual(await (await post('/auth/check-email',{email})).json(),{available:false});
console.log('PASS: invalid email, existing email, trim/case handling, available email, concurrent duplicate rejection.');
})().catch(e=>{console.error(e);process.exitCode=1});
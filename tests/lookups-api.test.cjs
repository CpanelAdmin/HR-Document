const assert=require('node:assert/strict');
(async()=>{
 const base='http://127.0.0.1:5087/api';
 assert.equal((await fetch(base+'/lookups/managers')).status,401);
 const departments=await (await fetch(base+'/departments')).json();assert(departments.some(d=>d.name==='งานบุคคล'));
 const response=await fetch(base+'/auth/login',{method:'POST',headers:{'Content-Type':'application/json','X-Docflow-Request':'1'},body:JSON.stringify({email:'ui.test@docflow.local',password:'DocflowTest2026'})});assert.equal(response.status,200);const cookie=response.headers.get('set-cookie').split(';')[0];
 const result=await fetch(base+'/lookups/managers?q='+encodeURIComponent('มินตรา'),{headers:{Cookie:cookie}});assert.equal(result.status,200);const rows=await result.json();assert(rows.length>0);assert(rows.length<=30);for(const row of rows){assert.deepEqual(Object.keys(row),['name']);assert(row.name.includes('มินตรา'));}
 const empty=await (await fetch(base+'/lookups/managers?q=nonexistent_74acfa',{headers:{Cookie:cookie}})).json();assert.deepEqual(empty,[]);
 console.log('PASS: departments from database, authenticated filtered manager names, empty search results, no profile/contact exposure, anonymous lookup blocked.');
})().catch(e=>{console.error(e);process.exitCode=1});

const fs=require('fs'),assert=require('assert/strict'),{execFileSync}=require('child_process');
(async()=>{
 const config=JSON.parse(fs.readFileSync('.local/development.json','utf8').replace(/^\uFEFF/,''));
 const base='http://127.0.0.1:5087/api';
 const auth=await fetch(base+'/auth/login',{method:'POST',headers:{'Content-Type':'application/json','X-Docflow-Request':'1'},body:JSON.stringify({employeeId:'ADMIN',password:config.AdminPassword})});assert.equal(auth.status,200);
 const headers={'Content-Type':'application/json','X-Docflow-Request':'1',Cookie:auth.headers.get('set-cookie').split(';')[0]};
 const get=async p=>{const r=await fetch(base+p,{headers});assert.equal(r.status,200);return r.json();};
 const put=(id,data)=>fetch(base+'/memos/'+id,{method:'PUT',headers,body:JSON.stringify(data)});
 const topics=await get('/memos/topics');assert.equal(topics.length,8);assert.equal(topics.find(t=>t.id===2).evaluationTopics.split('|').length,2);
 const employee=(await get('/employees')).find(e=>e.employeeId==='DEMO-HR-001');assert.ok(employee);
 const id=crypto.randomUUID(),input={employeeId:employee.id,date:'2026-12-09',kind:'positive',topicId:2,details:'',version:0};
 try{
 assert.equal((await fetch(base+'/memos')).status,401);
 assert.equal((await put(id,{...input,topicId:999})).status,400);
 assert.equal((await put(id,{...input,date:'2026-02-30'})).status,400);
 assert.equal((await put(id,{...input,kind:'other'})).status,400);
 assert.equal((await put(id,{...input,details:'x'.repeat(4001)})).status,400);
 const result=await put(id,input);assert.equal(result.status,200,await result.clone().text());const row=await result.json();assert.ok(row.createdAt&&row.recordedByName);
 assert.equal((await put(id,{...input,details:null})).status,200);
 assert.equal((await put(id,{...input,details:'  '})).status,200);
 let rows=await get('/memos');assert.equal(rows.filter(r=>r.id===id).length,1);assert.equal(rows.find(r=>r.id===id).evaluationTopics,topics.find(t=>t.id===2).evaluationTopics);
 let report=await get('/reports/employment');assert.equal(report.rows.filter(r=>r.id===id).length,1);assert.deepEqual(report.rows.find(r=>r.id===id).types,['positive']);
 assert.equal((await put(id,{...input,version:row.version,kind:'negative',details:'แก้ไขข้อมูลทดสอบ'})).status,200);
 assert.equal((await put(id,{...input,version:row.version})).status,409);
 report=await get('/reports/employment');assert.deepEqual(report.rows.find(r=>r.id===id).types,['negative']);
 console.log('PASS: 8 topics and assessment mappings, validation, auth, persistence, retry deduplication, edit concurrency and report counts');
 }finally{execFileSync('C:/Program Files/PostgreSQL/18/bin/psql.exe',['-h','127.0.0.1','-p','55439','-U','docflow','-d','docflow','-v','ON_ERROR_STOP=1'],{env:{...process.env,PGPASSWORD:config.DatabasePassword},input:'DELETE FROM "MemoRecord" WHERE "Id" = '+"'"+id+"';",stdio:['pipe','pipe','pipe']});}
})().catch(e=>{console.error(e);process.exitCode=1});

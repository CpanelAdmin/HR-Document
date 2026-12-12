const assert=require('node:assert/strict'),fs=require('fs'),ts=require('typescript'),vm=require('vm');
const source=fs.readFileSync('frontend/src/app/core/services/list-state.service.ts','utf8');
const start=source.indexOf('export class ListStateStore'),end=source.indexOf('@Injectable');
const js=ts.transpileModule(source.slice(start,end).replace('export class','class')+'\nglobalThis.Store=ListStateStore;',{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;
const ctx={structuredClone};vm.runInNewContext(js,ctx);const store=new ctx.Store();
const roots=['employees','memos','employee-assessments','document-tracking','document-archive','permissions','assessment-topics','document-catalog'].map(x=>'/app/'+x);
for(const root of roots){
 const state={query:'สมชาย',filters:{department:'HR'},page:3,size:25,sort:'name'};
 store.save(root,state);state.filters.department='changed';
 store.leave(root+'/some-id?view=detail');assert.equal(store.read(root).filters.department,'HR');
 const restored=store.read(root);restored.page=9;assert.equal(store.read(root).page,3);
 store.leave(root);assert.equal(store.read(root).query,'สมชาย');
 store.leave('/app/another-menu');assert.equal(store.read(root),undefined);
}
store.save('/app/document-tracking',{query:'old'});store.leave('/app/document-archive');assert.equal(store.read('/app/document-tracking'),undefined);
store.save('/app/employees',{query:'old'});store.leave('/login');assert.equal(store.read('/app/employees'),undefined);
assert.equal(store.belongs('/app/employees-other','/app/employees'),false);
console.log('PASS: all list families preserve filters/paging through detail and back, clone state, clear on another menu/logout, isolate tracking/archive');

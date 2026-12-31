'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
require('../dist/model.js');
require('../dist/engine.js');
const root=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const sample=(type,changes={})=>RL.score({...RL.sample(type),...changes});
test('all seven example routes',()=>{
 for(const [type,route] of Object.entries({swap:1,clean:0,empty:1,verify:2,wear:1,claim:3,parts:1})){
   const r=sample(type);
   assert.equal(r.route,route);
   assert.ok(r.p>=0&&r.p<=1&&r.signals.length>0);
 }
});
test('unknown, missing, weight boundaries, soft and hard checks',()=>{
 const base=RL.sample('clean');
 assert.equal(sample('clean',{back:null}).gap,null);
 assert.equal(sample('clean',{back:null}).route,2);
 assert.equal(sample('clean',{sent:500,back:400}).route,1);
 assert.equal(sample('clean',{sim:.649}).route,2);
 assert.equal(sample('clean',{observed:''}).serial,'Unknown');
 assert.equal(sample('clean',{observed:'  '+base.original.toLowerCase()+' '}).serial,'Match');
 assert.equal(sample('clean',{seal:'Broken',unit:'Unclear'}).route,1);
 assert.equal(sample('swap',{reason:'Empty box delivered'}).route,3);
});
test('marketplace and amount do not affect score',()=>{
 const r=sample('clean');
 for(const channel of RL.channels)assert.equal(sample('clean',{amount:10,channel}).p,r.p);
});
test('history excludes later evidence, current case, unrelated aliases and demonstration rows',()=>{
 const t=100*86400000,day=86400000;
 function row(id,created,at,customer='test',demo=false){
   return {id,created,input:{customer},demo,events:[{at,title:'Issue confirmed'}]};
 }
 const rows=[row('old',t-20*day,t-8*day),row('recent',t-2*day,t+1),
             row('future',t+day,t+day),row('editing',t-2,t-1),row('demo',t-2,t-1,'test',true),
             row('other',t-4,t-2,'alice')];
 assert.deepEqual(RL.lookup(rows,' TEST ',t,'editing'),{week:1,returns:2,issues:1});
 assert.deepEqual(RL.lookup(rows,'',t),{week:0,returns:0,issues:0});
});
test('descriptor rejects blank frames and distinguishes dark and tan foreground on white',()=>{
 const img=rgb=>{
    const data=new Uint8ClampedArray(96*96*4).fill(245);
    if(rgb) for(let y=28;y<68;y++)for(let x=28;x<68;x++)data.set(rgb,4*(y*96+x));
    return RL.describe(data);
 };
 const dark=img([15,16,38]),tan=img([218,152,94]);
 assert.equal(RL.similarity(dark,dark),1);
 assert.equal(RL.similarity(img(),dark),null);
 assert.ok(RL.similarity(dark,tan)<.65);
});
test('data tables and UI model agree with the Python exports',()=>{
 assert.deepEqual(E,JSON.parse(read('reports/evaluation.json')));
 assert.deepEqual(M,JSON.parse(read('reports/model.json')));
 assert.equal(M.features.length,11);
 for(const model of Object.values(E.models)){
   assert.equal(model.found.length,21);
   assert.equal(model.fixed.found,model.found[10]);
   assert.equal(model.fixed.found+model.fixed.missed,E.positives);
   assert.equal(model.fixed.found+model.fixed.matches_held,500);
   assert.ok(model.found.every((x,i,a)=>x<=Math.min(E.positives,i*50)&&(!i||x>=a[i-1])));
 }
});
test('demo IDs, history consistency and demo anchor',()=>{
 const now=1798060000000,rows=RL.seed(now);
 assert.equal(rows.length,new Set(rows.map(x=>x.id)).size);
 assert.ok(rows.every(x=>x.created<=now&&x.input.week<=x.input.returns&&x.input.returns<=x.input.orders));
 assert.deepEqual(rows[0],RL.seed(now)[0]);
});
test('offline bundle embeds current local sources and parses all scripts',()=>{
 const file=read('Open_ReturnLens.html');
 assert.doesNotMatch(file,/<script src=|<link rel="stylesheet"/);
 for(const f of ['clip.js','app.js','forms.js','model.js','style.css','store.js','engine.js','art.js'])
   assert.ok(file.includes(read('dist/'+f)),f+' has stale content');
 const parts=Array.from(file.matchAll(/<script>([\s\S]*?)<\/script>/g),m=>m[1]);
 assert.equal(parts.length,7);
 new vm.Script(parts.join('\n'));
});
test('CSV preserves quoted text, neutralizes formula prefixes, omits labels and personal fields',async()=>{
 let content;
 const context=vm.createContext({
  window:{addEventListener(){}},document:{querySelector(){},addEventListener(){},
   createElement(){return {click(){},remove(){}}},body:{append(){}}},
  URL:{createObjectURL(blob){content=blob;return 'local'}},Blob,setTimeout(){},RL,M,E
 });
 vm.runInContext(read('dist/app.js'),context);
 const x=RL.seed()[0];
 x.input.product='=RUN("question")';x.input.customer='PRIVATE_ALIAS';
 x.input.pack='SECRET_PHOTO';
 context.exportCases([x]);
 const value=await content.text();
 assert.ok(value.includes("'=RUN(\"\"question\"\")"));
 assert.ok(value.includes('Warehouse QC'));
 for(const data of ['PRIVATE_ALIAS','SECRET_PHOTO',x.input.original])assert.ok(!value.includes(data));
});
test('PIN context uses only earlier completed manual reviews and cannot change risk',()=>{
 const t=100*86400000;
 const row=(title,at=t-2,note='Checked',pincode='380001')=>({
  created:t-1000,id:'RL-12345',demo:false,input:{pincode},events:[{at,title,note}]});
 const a=[row('Refund approved'),row('Issue confirmed'),row('Issue confirmed',t+3),
          row('Refund approved',t-5,'Simulated approval. No payment sent.'),row('Review reopened'),
          {...row('Issue confirmed'),demo:true},row('Issue confirmed',t-3,'Checked','400001'),
          {...row('Issue confirmed'),created:0}];
 assert.deepEqual(RL.area(a,'380001',t),{inspected:2,issues:1});
 assert.equal(sample('clean',{pincode:'380001'}).p,sample('clean').p);
});
test('offline video example is byte-identical to the WebM fixture',()=>{
 require('../dist/clip.js');
 const raw=Buffer.from(PACKING_WEBM,'base64');
 assert.deepEqual(raw,fs.readFileSync(path.join(root,'samples/packing.webm')));
 assert.equal(raw.subarray(0,4).toString('hex'),'1a45dfa3');
});

// Numeric inputs in the training export's order. Independent of the UI and storage.
(function(g){
'use strict';
const routes=['Fast refund','Warehouse QC','Verify pickup','Delivery review'];
const statuses=['Open','Refund approved','Issue confirmed','Inconclusive'];
const channels=['Amazon','Flipkart','Myntra','Meesho','Other'];
const reasons=['Defective product','Size or fit','Not as expected','Changed mind','Wrong item delivered','Empty box delivered','Damaged product','Other'];
const products=[
 ['Studio wireless headphones','Audio',5499,510,'headphones'],
 ['Pulse smart watch','Wearables',3499,286,'watch'],
 ['Orbit Bluetooth speaker','Audio',2699,1240,'speaker'],
 ['Core wireless mouse','Computing',1299,198,'mouse'],
 ['Flex running shoes','Fashion',3299,870,'shoe'],
 ['Air wireless earbuds','Audio',2199,162,'earbuds'],
 ['Nova smartphone','Mobile',21999,437,'phone'],
 ['Classic cotton tee','Fashion',899,257,'tee']
];
const norm=s=>String(s||'').trim().toUpperCase();
function score(d){
 const a=norm(d.original),b=norm(d.observed),absent=d.unit==='Absent';
 const serial=!a||!b||absent?'Unknown':a===b?'Match':'Different';
 const gap=d.sent>0&&d.back!=null?Math.abs(d.sent-d.back)/d.sent:null;
 const raw=[d.orders,d.orders?d.returns/d.orders:0,+!d.orders,d.week,d.issues,+(serial==='Different'),+(serial==='Unknown'),+absent,gap,d.sim,+(d.sim==null)];
 const v=raw.map((n,i)=>n??M.median[i]),factors=v.map((n,i)=>(n-M.median[i])*M.weights[i]);
 const z=v.reduce((s,n,i)=>s+n*M.weights[i],M.intercept),p=1/(1+Math.exp(-z));
 const complaint=[reasons[4],reasons[5]].includes(d.reason);
 const hard=[absent&&'Main unit absent',serial==='Different'&&'Serial mismatch',d.seal==='Broken'&&'Broken seal',d.accessories==='Missing'&&'Missing accessories',d.condition==='Concern'&&'Condition concern',gap!=null&&gap>=.20&&'Weight gap ≥ 20%'].filter(Boolean);
 const soft=[d.sim!=null&&d.sim<.65&&'Low visual similarity',d.unit==='Unclear'&&'Unit unclear',serial==='Unknown'&&!absent&&d.category!=='Fashion'&&'Serial unverified',gap===null&&'Weight missing',d.quality==='Poor'&&'Unclear photo'].filter(Boolean);
 const route=complaint?3:hard.length?1:soft.length?2:p>=M.threshold?1:0;
 const signals=[complaint&&'Delivery complaint',...hard,...soft,d.issues>0&&'Previous discrepancy',d.week>=3&&'Recent returns'].filter(Boolean);
 if(!signals.length)signals.push(route?'Model threshold reached':'Checks clear');
 return {route,p,gap,serial,signals,factors};
}
function fresh(){
 return {product:'',customer:'',pincode:'',category:'Audio',channel:'Other',amount:0,reason:reasons[0],unit:'Present',sent:null,back:null,orders:0,returns:0,issues:0,week:0,original:'',observed:'',sim:null,accessories:'Complete',condition:'Clear',seal:'Intact',quality:'None',pack:'',pickup:'',art:'box'};
}
function sample(type,pi,sn='704824'){
 pi=pi??({swap:0,empty:2,clean:3,claim:6,verify:1,wear:4,parts:5}[type]??0);
 const [product,category,amount,sent,art]=products[pi],original=category==='Fashion'?'':'RL'+sn;
 const d={...fresh(),product,category,amount,sent,art,channel:channels[pi%4],original,observed:original,orders:18,returns:2,week:1,back:Math.round(sent*.98),sim:.91,quality:'Sample'};
 if(type==='swap')Object.assign(d,{observed:original+'B',orders:24,returns:9,week:3,issues:1,back:Math.round(sent*.92),sim:.84});
 if(type==='empty')Object.assign(d,{unit:'Absent',observed:'',back:Math.round(sent*.18),sim:null});
 if(type==='claim')Object.assign(d,{reason:reasons[4],observed:original+'E',sim:.39,back:Math.round(sent*.75)});
 if(type==='verify')Object.assign(d,{observed:'',sim:null,quality:'Poor'});
 if(type==='wear')Object.assign(d,{condition:'Concern',reason:reasons[1],sim:.86});
 if(type==='parts')Object.assign(d,{accessories:'Missing',back:Math.round(sent*.86),sim:.73});
 return d;
}
function seed(anchor=Date.now()){
 let state=349,rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
 let rows=[],count=0;
 const nums=[32,26,38,31,24,35,29,20,32,26,35,19,25,18,26,20,24,28,21,18,23,31,29,16,22,14,21,19,25,24];
 for(let day=0;day<60;day++){
   const n=nums[day]||12+Math.floor(17*rand());
   const start=new Date(anchor);start.setDate(start.getDate()-day);start.setHours(0,0,0,0);
   const span=day===0?anchor-start:86400000;
   for(let i=0;i<n;i++){
    let r=rand(),type=r<.044?'claim':r<.087?'empty':r<.157?'swap':r<.196?'wear':r<.244?'parts':r<.36?'verify':'clean';
    const fixed=day===0&&i<7;
    if(fixed)type=['swap','empty','verify','clean','claim','wear','parts'][i];
    let pi=type==='wear'?(rand()<.6?4:7):[0,1,2,3,5,6][Math.floor(rand()*6)];
    if(type==='clean'&&rand()<.35)pi=rand()<.6?4:7;
    if(fixed)pi=[0,2,1,3,6,4,5][i];
    const d=sample(type,pi,821623-count);
    d.channel=pi===4||pi===7?(rand()<.55?'Myntra':'Meesho'):channels[[0,1,3][Math.floor(rand()*3)]];
    if(fixed)d.channel=['Flipkart','Amazon','Meesho','Flipkart','Amazon','Myntra','Meesho'][i];
    if(!fixed){
      d.orders=4+Math.floor(rand()*32);d.returns=Math.floor(d.orders*rand()*.55);
      d.week=Math.min(d.returns,Math.floor(rand()*3));d.issues=Math.min(d.returns,rand()<.08?1:0);
      if(d.sim!=null)d.sim=+(Math.min(.99,d.sim+(rand()-.65)*.19)).toFixed(3);
      d.back+=Math.round((rand()-.5)*d.sent*.048);
      if(type==='clean')d.reason=reasons[Math.floor(rand()*4)];
      if(type==='swap')d.week=Math.min(d.returns,Math.floor(rand()*4));
    }
    const created=Math.floor(+start+span*(1-(i+.24)/n)),result=score(d);
    const id='RL-'+(28761-count++);
    let status=0;
    if(result.route===0)status=1;
    else if(day>6||(!fixed&&rand()<.72))status=rand()<({swap:.79,empty:.89,claim:.32}[type]||.09)?2:1;
    const events=[{at:created,title:'Pickup assessed',note:routes[result.route]}];
    if(status)events.push({at:Math.min(anchor,created+(result.route===0?4000:1100000)),title:statuses[status],note:status===1?'Simulation only. No payment sent.':'Simulated warehouse finding. Investigate the handoffs.'});
    rows.push({id,created,input:d,events,status,rev:0,demo:true,result});
   }
 }
 return rows;
}
function lookup(rows,key,asOf,exclude){
 const ref=norm(key);
 const matches=ref?rows.filter(r=>!r.demo&&r.id!==exclude&&r.created<asOf&&norm(r.input.customer)===ref):[];
 const issues=matches.filter(r=>r.events.filter(e=>e.at<asOf).at(-1)?.title==='Issue confirmed').length;
 return {returns:matches.length,week:matches.filter(r=>r.created>=asOf-7*86400000).length,issues};
}
// Review evidence for a delivery area. Exclude auto-approvals and later outcomes.
function area(rows,pin,asOf,exclude){
 let inspected=0,issues=0;
 if(/^[1-9][0-9]{5}$/.test(pin||''))for(const row of rows){
  if(row.demo||row.id===exclude||row.input.pincode!==pin||row.created>=asOf||row.created<asOf-30*86400000)continue;
  const events=row.events.filter(e=>e.at<asOf),last=events.at(-1);
  if(!last||last.note==='Simulated approval. No payment sent.'||!['Issue confirmed','Refund approved'].includes(last.title))continue;
  inspected++;if(last.title==='Issue confirmed')issues++;
 }
 return {inspected,issues};
}
// Downweight uniform backgrounds, compare a colour histogram, luma grid and edge layout.
function describe(rgba,n=96){
 const hist=new Float64Array(512),fg=new Float64Array(512),grid=new Float64Array(64),edge=new Float64Array(64),luma=new Float64Array(n*n);
 let v=0,u=0,mag=0,area=0;
 const corners=[0,n-1,n*(n-1),n*n-1],bg=[0,1,2].map(c=>corners.reduce((s,j)=>s+rgba[4*j+c]/4,0));
 const solid=corners.every(i=>bg.every((x,c)=>Math.abs(x-rgba[4*i+c])<15));
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const k=y*n+x,j=k*4,r=rgba[j],g=rgba[j+1],b=rgba[j+2];
   const cell=Math.floor(y*8/n)*8+Math.floor(x*8/n),l=(.299*r+.587*g+.114*b)/255;
   const bin=(r>>5)*64+(g>>5)*8+(b>>5);hist[bin]++;
   if(solid&&Math.hypot(r-bg[0],g-bg[1],b-bg[2])>46){fg[bin]++;area++}
   luma[k]=l;grid[cell]+=l;v+=l;u+=l*l;
   if(x&&y){let a=Math.abs(l-luma[k-1])+Math.abs(l-luma[k-n]);edge[cell]+=a;mag+=a;}
 }
 const avg=v/(n*n),sd=Math.sqrt(Math.max(0,u/(n*n)-avg*avg));
 return {hist:(area>n*n*.075&&area<n*n*.87?fg:hist).map(Math.sqrt),grid,edge,poor:sd<.032||mag/(n*n)<.009};
}
function cosine(a,b){
 let dot=0,x=0,y=0;
 for(let i=0;i<a.length;i++){dot+=a[i]*b[i];x+=a[i]**2;y+=b[i]**2}
 return Math.min(1,Math.max(0,dot/Math.sqrt(x*y||1)));
}
function similarity(a,b){
 if(a.poor||b.poor)return null;
 return +(.52*cosine(a.hist,b.hist)+.2*cosine(a.grid,b.grid)+.28*cosine(a.edge,b.edge)).toFixed(4);
}
g.RL={routes,statuses,channels,reasons,products,score,fresh,sample,seed,lookup,area,describe,similarity};
})(globalThis);

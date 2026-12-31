'use strict';
const $=q=>document.querySelector(q),html=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
 fmt=n=>Number(n).toLocaleString('en-IN',{maximumFractionDigits:2}),money=n=>'₹'+fmt(n),
 date=(t,time=false)=>new Date(t).toLocaleString('en-GB',{day:'numeric',month:'short',...(time?{hour:'2-digit',minute:'2-digit'}:{})}),
 pct=n=>n>0&&n<.001?'&lt;0.1%':(n*100).toFixed(1)+'%', panel=$('#panel'),popup=$('#popup'),
 B=(act,label,icon='',cls='',arg='',extra='')=>`<button type="button" class="btn ${cls}" data-act="${act}" data-arg="${arg}" ${extra}>${icon?ic(icon,17):''}${label}</button>`,
 iconBtn=(a,ico,t)=>B(a,'',ico,'ghost','',`aria-label="${t}" title="${t}"`),
 opt=(arr,x='')=>arr.map(row=>{let [v,l]=Array.isArray(row)?row:[row,row];return `<option value="${html(v)}" ${String(v)===String(x)?'selected':''}>${html(l)}</option>`}).join(''),
 kv=(k,v)=>`<div class="kv"><span>${k}</span><b>${v}</b></div>`,
 colors=['#3861ef','#f09a3b','#805bda','#14ae9a'],
 labels={overview:'Overview',returns:'All returns',reviews:'Review queue',history:'Activity log',model:'Model lab',guide:'Project guide'};
let db=[],view='overview',days=14,page=0,query='',route='',statusFilter='',order='new',period=0,mine=false,current='';
const rows=()=>mine?db.filter(r=>!r.demo):db,find=id=>db.find(r=>r.id===id);
function since(n){let d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-n+1);return +d}
function nav(v,c={}){
 view=v;page=0;query='';route=c.route??'';statusFilter='';order='new';period=c.period||0;
 panel.close();popup.close();document.body.classList.remove('slide');render();window.scrollTo(0,0)
}
function render(){
 let open=rows().filter(r=>!r.status).length;
 const link=(k,icon)=>`<button data-act="nav" data-arg="${k}" class="nav ${view===k?'on':''}">${ic(icon,19)}${labels[k]}${k==='reviews'?'<b class="counter">'+open+'</b>':''}</button>`;
 $('#side').innerHTML=`<button class="brand" data-act="nav" data-arg="overview">${logo}<span>Return<em>Lens</em></span></button><div class="group">Workspace</div>${link('overview','overview')}${link('returns','box')}${link('reviews','qc')}${link('history','history')}<div class="group">Analysis</div>${link('model','model')}${link('guide','guide')}<div class="spacer"></div>
 <div class="source"><label class="flex">${ic('db',16)} <b>Sample data</b><input aria-label="Include sample data" id="sample" type="checkbox" ${mine?'':'checked'}></label><small>${mine?'My returns only.':'Demo cases included.'}</small></div>
 <div class="owner"><b>AK</b><div>Aman Kumar<small>Project workspace</small></div></div>`;
 $('#bar').innerHTML=`<button id="menu" data-act="menu" aria-label="Navigation">${ic('menu')}</button><div class="crumb"><span>Workspace</span>${ic('next',14)}<b>${labels[view]}</b></div>
 <button data-act="search" class="search">${ic('search',17)}<span>Search returns</span><kbd>Ctrl K</kbd></button>
 <span class="dbmode">${ic('db',15)}${Store.mode}</span>${iconBtn('guide','info','About the project')}`;
 document.title=labels[view]+' · ReturnLens';
 $('#main').innerHTML=(Store.mode==='Session only'?'<p class="notice">Device storage unavailable. Changes last for this tab only.</p>':'')+
 (view==='overview'?overview():view==='history'?historyPage():view==='model'?lab():view==='guide'?guide():queue());
 if(view==='overview')draw();if(view==='model')compare()
}
const create=()=>B('new','New return','plus','primary');
const heading=(title,p,actions='')=>`<div class="pagehead"><div><h1>${title}</h1>${p?'<p>'+p+'</p>':''}</div><div class="flex wrap">${actions}</div></div>`;
function groups(){
 const a=Array.from({length:days},()=>[]);
 for(let x of rows()){
  let i=Math.round((new Date(x.created).setHours(0,0,0,0)-since(days))/86400000);
  if(a[i])a[i].push(x)
 }
 return a;
}
function curve(pts){
 let line='M'+pts[0].join(',');
 for(let j=1;j<pts.length;j++){
  const a=pts[j-1],b=pts[j],k=(b[0]-a[0])*.41;
  line+=` C${a[0]+k},${a[1]} ${b[0]-k},${b[1]} ${b[0]},${b[1]}`
 }
 return line
}
function spark(a,i){
 const hi=Math.max(1,...a),lo=Math.min(...a),d=curve(a.map((v,j)=>[2+j*94/(a.length-1),29-24*(v-lo)/(hi-lo||1)]));
 return `<svg viewBox="0 0 98 36" class="spark" aria-hidden="true"><defs><linearGradient id="g${i}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${colors[i]}" stop-opacity=".22"/><stop offset="1" stop-color="${colors[i]}" stop-opacity=".01"/></linearGradient></defs><path d="${d} L96 36H2Z" fill="url(#g${i})"/><path d="${d}" fill="none" stroke="${colors[i]}" stroke-width="2.2" stroke-linecap="round"/></svg>`
}
function overview(){
 const grouped=groups(),list=grouped.flat(),prev=rows().filter(r=>r.created<since(days)&&r.created>=since(2*days)),pending=list.filter(r=>!r.status);
 const counts=RL.routes.map((_,i)=>list.filter(r=>r.result.route===i).length);
 const metrics=[['Total returns','box',0,a=>a.length],['Open reviews','qc',1,a=>a.filter(r=>!r.status).length],['Fast refunds','fast',3,a=>a.filter(r=>!r.result.route).length],['Value in review','rupee',2,a=>a.reduce((v,r)=>v+(r.status?0:r.input.amount),0)]];
 let cards=metrics.map(([t,ico,i,fn],j)=>{
 const n=fn(list),prior=fn(prev),delta=prior?(n-prior)/prior:0;
 const note=j===1?`<b>${pct(n/(list.length||1))}</b> of returns`:j===3?`<b>${money(Math.round(n/(pending.length||1)))}</b> avg. per case`:`<b class="${delta>0?'positive':''}">${prior?(delta>0?'+':'')+pct(delta):'—'}</b> vs prior ${days} days`;
 return `<button class="card metric" data-act="metric" data-arg="${j}"><div class="flex"><span class="tint c${i}">${ic(ico)}</span>${t}</div><div class="between"><strong>${j===3?money(n):fmt(n)}</strong>${spark(grouped.map(fn),i)}</div><div class="delta">${note}</div></button>`
 }).join('');
 let at=0;
 const seg=counts.map((n,i)=>{let l=n/(list.length||1)*100;
 const s=l?`<circle cx="62" cy="62" r="50" stroke="${colors[i]}" pathLength="100" stroke-dasharray="${l===100?l:Math.max(.08,l-.65)} 100" stroke-dashoffset="-${at}"/>`:'';at+=l;return s}).join('');
 return heading('Returns overview','',`<label class="calendar">${ic('cal',17)}<select id="days" aria-label="Date range">${opt([7,14,30].map(i=>[i,'Last '+i+' days']),days)}</select></label>${create()}`)+
 `<div class="metrics">${cards}</div><div class="charts">
 <section class="card"><div class="head"><h2>Return volume</h2><div class="legend"><i class="dot c0"></i>Total <i class="dot c1"></i>Flagged</div></div>
 <div id="plot" role="img" aria-label="Daily return counts and requests requiring a check"></div></section>
 <section class="card"><div class="head"><h2>Pickup decisions</h2>${iconBtn('guide','info','How routing works')}</div>
 <div class="dist"><div class="ring"><svg viewBox="0 0 124 124" fill="none" stroke-width="14"><circle cx="62" cy="62" r="50" stroke="#f0f3f9"/>${seg}</svg><div><b>${fmt(list.length)}</b><small>Returns</small></div></div>
 <div class="breakdown">${RL.routes.map((t,i)=>`<button data-act="slice" data-arg="${i}" title="${counts[i]} returns"><i class="dot c${i}"></i>${t}<b>${pct(counts[i]/(list.length||1))}</b></button>`).join('')}</div></div></section></div>
 <section class="card"><div class="head"><h2>Awaiting review <span class="count">${pending.length}</span></h2>${B('openqueue','View queue','','text')}</div>${table(pending.sort((a,b)=>b.created-a.created).slice(0,6),true)}</section>`;
}
function draw(){
 const el=$('#plot');if(!el)return;
 const a=groups(),vals=[a.map(g=>g.length),a.map(g=>g.filter(x=>x.result.route).length)];
 const w=Math.max(220,el.clientWidth),h=el.clientHeight,l=28,r=w-21,b=h-30,step=Math.max(1,Math.ceil(Math.max(...vals[0])/20)*5),dx=(r-l)/(days-1);
 let s=`<svg width="100%" height="100%" viewBox="0 0 ${w} ${h}"><defs><linearGradient id="vol" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#4774fc" stop-opacity=".22"/><stop offset="1" stop-color="#4774fc" stop-opacity=".015"/></linearGradient></defs>`;
 for(let i=0;i<5;i++){let y=b-(b-12)*i/4;s+=`<text x="1" y="${y+4}">${step*i}</text><path d="M${l} ${y}H${r}" stroke="#e5eaf2" stroke-dasharray="4 4"/>`}
 const ticks=Math.min(days,Math.max(3,Math.floor((w-42)/80))),stamp=i=>{let d=new Date(since(days));d.setDate(d.getDate()+i);return date(d)};
 for(let t=0;t<ticks;t++){let i=Math.round(t*(days-1)/(ticks-1));s+=`<text text-anchor="middle" x="${l+i*dx}" y="${h-6}">${stamp(i)}</text>`}
 vals.forEach((v,k)=>{
 const pts=v.map((n,i)=>[l+i*dx,b-(b-12)*n/(4*step)]),path=curve(pts);
 if(!k)s+=`<path fill="url(#vol)" d="${path}L${r},${b}H${l}Z"/>`;
 s+=`<path fill="none" stroke="${colors[k]}" stroke-width="${k?2.2:2.6}" stroke-linecap="round" d="${path}"/>`;
 if(days<=14)s+=pts.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3.25" stroke="white" stroke-width="1.4" fill="${colors[k]}"/>`).join('');
 });
 el.innerHTML=s+'</svg><div id="tip" hidden></div>';
 el.onpointermove=e=>{const t=$('#tip'),x=e.clientX-el.getBoundingClientRect().left,i=Math.max(0,Math.min(days-1,Math.round((x-l)/dx)));t.innerHTML=`<b>${stamp(i)}</b><br>${vals[0][i]} returns<br>${vals[1][i]} flagged`;t.hidden=false;t.style.left=Math.min(w-122,Math.max(0,x-55))+'px'};
 el.onpointerleave=()=>$('#tip').hidden=true;
}
window.addEventListener('resize',draw);
const badge=i=>`<span class="badge c${i}">${RL.routes[i]}</span>`,state=i=>`<span class="badge c${[1,3,2,0][i]}">${RL.statuses[i]}</span>`;
function table(a,short=false){
 if(!a.length)return `<div class="empty"><h3>${short?'No pending reviews in this period':'No matching returns'}</h3>${short?create():B('reset','Clear filters')}</div>`;
 return `<div class="scroll"><table class="cases"><thead><tr><th>Return ID</th><th>Product</th><th>Value</th><th>Risk score</th><th>${short?'Main signal':'Decision'}</th><th>${short?'Decision':'Status'}</th><th></th></tr></thead><tbody>${a.map(x=>{
 let d=x.input,r=x.result,p=r.p,n=Math.round(100*p);
 return `<tr data-act="open" data-arg="${x.id}"><td><button class="rid">${x.id}</button><small>${date(x.created,true)}</small></td><td><div class="productcell"><span class="tile">${art(d.art)}</span><div><b>${html(d.product)}</b><small>${html(d.channel)}${x.demo?'':' · My return'}</small></div></div></td><td>${money(d.amount)}</td><td><span class="risk ${p>=.5?'red':p>=M.threshold?'amber':'green'}"><span><i style="width:${Math.max(n,2)}%"></i></span>${p<.01?'&lt;1':n}%</span></td><td>${short?html(r.signals[0]):badge(r.route)}</td><td>${short?badge(r.route):state(x.status)}</td><td>${ic('next',16)}</td></tr>`}).join('')}</tbody></table></div>`;
}
function filtered(){
 const a=rows().filter(x=>(view!=='reviews'||!x.status)&&(route===''||x.result.route===+route)&&(statusFilter===''||x.status===+statusFilter)&&(!period||x.created>=since(period))&&[x.id,x.input.product,x.input.customer,x.input.reason,x.input.channel,x.input.category,...x.result.signals].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
 return order==='risk'?a.sort((x,y)=>y.result.p-x.result.p):order==='value'?a.sort((x,y)=>y.input.amount-x.input.amount):order==='old'?a.reverse():a;
}
const pager=(n,size=10)=>`<div class="pager"><span>${n?page*size+1:0}–${Math.min((page+1)*size,n)} of ${fmt(n)}</span><div class="flex">${B('previous','Previous','','mini','',!page?'disabled':'')}${B('next','Next','','mini','',(page+1)*size>=n?'disabled':'')}</div></div>`;
function results(){
 let a=filtered();page=Math.max(0,Math.min(page,Math.ceil(a.length/10)-1));return table(a.slice(page*10,page*10+10))+pager(a.length)
}
function queue(){
 return heading(labels[view],view==='reviews'?'Open cases awaiting a human decision.':'Search, filter and inspect your return history.',B('export','Export CSV','export')+create())+
 `<section class="card"><div class="tools"><label class="inputsearch">${ic('search',17)}<input id="query" placeholder="Search ID, product or signal" aria-label="Search returns" value="${html(query)}"></label>
 <select id="route" aria-label="Decision">${opt([['','All decisions'],...RL.routes.map((e,i)=>[i,e])],route)}</select>
 ${view==='reviews'?'':'<select id="outcome" aria-label="Status">'+opt([['','All statuses'],...RL.statuses.map((e,i)=>[i,e])],statusFilter)+'</select>'}
 <select id="period" aria-label="Period">${opt([[0,'All time'],[7,'Last 7 days'],[14,'Last 14 days'],[30,'Last 30 days']],period)}</select>
 <select id="sort" aria-label="Sort by">${opt([['new','Newest first'],['risk','Highest risk'],['value','Highest value'],['old','Oldest first']],order)}</select>${B('reset','Reset','','mini')}</div><div id="results">${results()}</div></section>`
}
function events(){return rows().flatMap(x=>x.events.map(e=>({...e,id:x.id,product:x.input.product}))).sort((a,b)=>b.at-a.at)}
function historyPage(){
 const a=events();
 return heading('Activity log','Review decisions and changes, newest first.',B('eventcsv','Export activity','export'))+
 `<section class="card">${a.slice(page*12,page*12+12).map(e=>`<button class="event" data-act="open" data-arg="${e.id}"><span class="tint c0">${ic('history',17)}</span><div><b>${html(e.title)} · ${e.id}</b><small>${html(e.product)} · ${html(e.note)}</small></div><small>${date(e.at,true)}</small>${ic('next',16)}</button>`).join('')||'<p class="empty">No activities yet.</p>'}${pager(a.length,12)}</section>`
}

function lab(){
 return heading('Model lab','Compare methods on the same 10,000 simulated test returns.',B('report','Export benchmark','export'))+
 `<div class="two"><section class="card pad"><h2>Review capacity</h2><p class="sub">200 confirmed discrepancies in this test batch.</p>
 <label>Ranking method<select id="method">${opt(Object.keys(E.models),'All inputs')}</select></label>
 <label><span class="between">Warehouse checks <b id="capnum"></b></span><input type="range" id="cap" min="0" max="1000" step="50" value="500"></label>
 <div class="grid"><label>Benefit per hit (₹)<input id="benefit" type="number" min="0" max="10000000" value="1000"></label><label>Cost per check (₹)<input type="number" min="0" max="10000000" id="cost" value="50"></label></div>
 <small>Hypothetical benefit compared with reviewing none.</small>
 </section><section class="card pad" id="impact" aria-live="polite"></section></div>
 <section class="card"><div class="head"><h2>Ranking comparison</h2><small id="budget"></small></div><div class="scroll" id="benchmark"></div></section>
 <section class="card pad reading top"><h2>What the numbers mean</h2>
 <p>The app uses calibrated logistic regression with 11 inputs. Training used 30,000 simulated returns and 10,000 each for calibration, validation and testing. The model estimates whether the main unit is missing or different. It cannot determine intent.</p>
 <p><b>Individual pickups</b> use a 5% threshold plus physical verification and complaint rules. The threshold alone sent ${E.frozen.reviews} test cases to QC and found ${E.frozen.found} discrepancies. The table ranks a batch at fixed capacity. The slider leaves saved decisions unchanged.</p>
 <p><b>Limitations</b> · Training uses simulated photo similarity. Uploaded photos use an approximation based on colour, brightness and edges. Actual performance on marketplace photos is unknown. Demo cases are separate from the benchmark.</p>
 <p><b>Why logistic regression?</b> Random forest has higher average precision (AP) in this simulation. Logistic regression provides small, interpretable parameters and consistent scores in both Python and the browser.</p></section>`
}
function benchmarks(){
 const k=+$('#cap').value;
 return Object.entries(E.models).map(([m,v])=>{let hit=v.found[k/50];return {m,k,hit,fp:k-hit,fn:E.positives-hit,precision:k?(hit*100/k).toFixed(1)+'%':'—',recall:(hit*100/E.positives).toFixed(1)+'%',ap:v.ap.toFixed(3)}})
}
function compare(){
 const a=benchmarks(),r=a.find(e=>e.m===$('#method').value),net=r.hit*$('#benefit').value-r.k*$('#cost').value;
 $('#capnum').textContent=fmt(r.k);$('#budget').textContent=fmt(r.k)+' checks';
 $('#impact').innerHTML=`<h2>Review outcomes</h2>${kv('Issues found',r.hit)}${kv('Issues missed',r.fn)}${kv('Matching units held',r.fp)}${kv('Precision',r.precision)}${kv('Recall',r.recall)}<div class="net between"><span>Estimated net benefit</span><b>${['#benefit','#cost'].every(i=>$(i).value&&$(i).validity.valid)?money(net):'Check inputs'}</b></div>`;
 $('#benchmark').innerHTML='<table><thead><tr><th>Method</th><th>Found</th><th>Missed</th><th>Matches held</th><th>Precision</th><th>Recall</th><th>AP</th></tr></thead><tbody>'+a.map(i=>`<tr class="${i.m===r.m?'highlight':''}"><td>${i.m}</td><td>${i.hit}</td><td>${i.fn}</td><td>${i.fp}</td><td>${i.precision}</td><td>${i.recall}</td><td>${i.ap}</td></tr>`).join('')+'</tbody></table>';
}
function guide(){
 return heading('Project guide','From packing to warehouse resolution.',create())+
 `<section class="card pad reading"><h2>Try a sample case</h2><p>Open the headphones case. Compare the two serial numbers, then try matching the pickup ID to the original. Save an assessment and record the warehouse finding.</p>
 <div class="examples">${[['swap','Item swap','headphones'],['empty','Empty box','speaker'],['clean','Matching unit','mouse'],['claim','Wrong delivery','phone']].map(([k,s,a])=>`<button data-act="try" data-arg="${k}">${art(a)}${s}</button>`).join('')}</div></section>
 <div class="two top"><section class="card pad reading"><h2>Workflow</h2>
 <h3>Dispatch and request</h3><p>Enter the product, original serial and weight. Select the reason reported by the customer. Use a test alias to count earlier returns in your own records. Enter prior delivered orders separately. The optional delivery PIN shows previously inspected personal returns in the same area. It never changes the score.</p>
 <h3>Reverse pickup</h3><p>Inspect the unit, accessories and seal. Take clear images at matching angles. Pause packing video on a frame just before sealing the box.</p>
 <h3>Assessment</h3><p>Policy checks can override model risk. Save the pickup result. Fast refunds create a simulated approval. The app sends no money.</p>
 <h3>Warehouse and follow-up</h3><p>Open a case to record a note and optional photo. Confirm a match, refer a discrepancy for investigation or record an inconclusive result. Reopen a review for correction. Notes appear in the activity log.</p></section>
 <section class="card pad reading"><h2>Routing rules, in order</h2>
 ${[[3,'Wrong or empty delivery claims need a delivery investigation.'],[1,'A missing or different unit, broken seal, missing accessory, condition concern or weight gap of at least 20% triggers a physical check.'],[2,'Missing weight, an unknown device serial, unclear evidence or visual similarity below 65% calls for a recheck. A unit ID is optional for fashion.'],[1,'Otherwise, a score of at least 5% triggers warehouse QC.'],[0,'Other eligible returns receive a simulated approval.']].map(([i,t])=>`<p>${badge(i)} ${t}</p>`).join('')}
 <p>These demonstration thresholds need independent validation. A QC flag never establishes buyer misconduct.</p></section></div>
 <section class="card pad reading"><h2>Data and privacy</h2><p>All sample returns are fictional. Marketplace names are illustrative. Hide demo data with the sidebar switch. Use test IDs and product-only photos. Avoid faces and addresses. The private and offline editions save changes in this browser. The Python edition uses local SQLite. CSV summaries omit photos and unit IDs. Delete personal cases from their detail view.</p><p>Aman Kumar · MCA · IIIT Vadodara</p></section>`
}
function csv(name,rows){
 const f=v=>{let s=String(v??'');if(typeof v==='string'&&/^\s*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
 const file=new Blob(['\ufeff'+rows.map(row=>row.map(f).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8;'});
 const url=URL.createObjectURL(file),a=document.createElement('a');a.download='ReturnLens_'+name+'.csv';a.href=url;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);
}
function exportCases(a){
 csv('returns',[['id','source','created_utc','product','category','marketplace','value_inr','reason','sent_g','pickup_g','serial_check','visual_similarity','risk_probability','decision','signals','status','latest_note'],...a.map(x=>{
 let d=x.input,r=x.result;return [x.id,x.demo?'Simulated':'User input',new Date(x.created).toISOString(),d.product,d.category,d.channel,d.amount,d.reason,d.sent,d.back,r.serial,d.sim,r.p,RL.routes[r.route],r.signals.join(' | '),RL.statuses[x.status],x.events.at(-1).note];
 })])
}
function globalSearch(){nav('returns');$('#query').focus()}
document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-act]');if(!el)return;
 const {act:a,arg:k}=el.dataset;
 try{
 switch(a){
 case 'menu':document.body.classList.toggle('slide');break;
 case 'nav':nav(k);break;
 case 'guide':nav('guide');break;
 case 'search':globalSearch();break;
 case 'new':assessment();break;
 case 'try':assessment(k);break;
 case 'edit':assessment('',find(current));break;
 case 'open':showCase(k);break;
 case 'openqueue':nav('reviews',{period:days});break;
 case 'metric':nav(+k%2?'reviews':'returns',{period:days,route:k==='2'?0:''});break;
 case 'slice':nav('returns',{period:days,route:k});break;
 case 'close':panel.close();break;
 case 'back':popup.close();break;
 case 'previous':case 'next':page+=a==='next'?1:-1;render();window.scrollTo(0,0);break;
 case 'reset':nav(view);break;
 case 'resolve':outcome(false);break;
 case 'reopen':outcome(true);break;
 case 'export':exportCases(filtered());break;
 case 'onecsv':exportCases([find(current)]);break;
 case 'eventcsv':csv('activity',[['id','time_utc','event','note'],...events().map(q=>[q.id,new Date(q.at).toISOString(),q.title,q.note])]);break;
 case 'report':csv('benchmark',[['model','checks','found','matches_held','missed','precision','recall','AP'],...benchmarks().map(r=>Object.values(r))]);break;
 case 'delete':pop('Delete '+current+'?',`<p class="sub">This permanently removes this local case, evidence and history.</p><div class="flex">${B('back','Cancel')}${B('confirmdelete','Delete record','','danger')}</div>`);break;
 case 'confirmdelete':if(!find(current).demo){await Store.clear(current);db=db.filter(o=>o.id!==current);popup.close();panel.close();render()}break
 }
 }catch(error){alert(error.message)}
});
document.addEventListener('change',e=>{
 const id=e.target.id,v=e.target.value;
 if(id==='days'){days=+v;render()}
 if(id==='sample'){mine=!e.target.checked;nav(view)}
 if(['route','outcome','sort','period'].includes(id)){
  if(id==='route')route=v;if(id==='outcome')statusFilter=v;if(id==='sort')order=v;if(id==='period')period=+v;
  page=0;$('#results').innerHTML=results()
 }
 if(id==='method')compare()
});
document.addEventListener('input',e=>{
 if(e.target.id==='query'){query=e.target.value;page=0;$('#results').innerHTML=results()}
 if(['cap','cost','benefit'].includes(e.target.id))compare()
});
document.addEventListener('keydown',e=>{
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!panel.open&&!popup.open){e.preventDefault();globalSearch()}
 if(e.key==='Escape')document.body.classList.remove('slide')
});
window.addEventListener('DOMContentLoaded',async()=>{
 try{db=await Store.open();render()}catch(e){$('#main').innerHTML=`<h2>Unable to load returns</h2><p>${html(e.message)}</p><button class="btn" onclick="location.reload()">Retry</button>`}
});

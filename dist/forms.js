'use strict';
function drawer(title,subtitle,content){
 panel.innerHTML=`<div class="head"><div><h2 id="heading">${html(title)}</h2><small>${html(subtitle)}</small></div>${iconBtn('close','close','Close panel')}</div>${content}`;
 if(!panel.open)panel.showModal()
}
function pop(title,content){
 popup.innerHTML=`<div class="head"><h2 id="ptitle">${html(title)}</h2>${iconBtn('back','close','Close dialog')}</div><div class="pad">${content}</div>`;
 if(!popup.open)popup.showModal()
}
async function save(x){
 let saved=await Store.save(x),i=db.findIndex(r=>r.id===x.id);
 if(i<0)db.unshift(saved);else db[i]=saved;
 render();popup.close();showCase(x.id,true)
}
const preview=(src,label)=>src&&/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(src)?`<img alt="${label}" src="${src}">`:'';
function scoreCard(d){
 const r=RL.score(d),names=['Past orders','Prior return ratio','No history','Requests in 7 days','Previous issues','Serial differs','Unknown serial','Unit absent','Weight gap','Visual similarity','No photo pair'];
 const why=['Eligible for a simulated refund. No payment is sent.','Inspect the parcel before deciding on the refund.','Get a clearer reading or recheck the pickup evidence.','Check dispatch and delivery records before assessing responsibility.'][r.route];
 return `<div class="recommend c${r.route}"><div class="between"><h3>${RL.routes[r.route]}</h3><b>${pct(r.p)} risk</b></div><p>${why}</p><div class="tags">${r.signals.map(s=>'<span>'+html(s)+'</span>').join('')}</div></div>
 <details><summary>How this score was calculated</summary>
 <p>Estimated chance of a missing or different unit under the simulated model. Contributions to log-odds versus median inputs are shown below. Positive values raise the score. Policy checks also affect routing.</p>
 ${r.factors.map((v,i)=>[v,names[i]]).filter(([v])=>Math.abs(v)>=.001).sort((a,b)=>Math.abs(b[0])-Math.abs(a[0])).map(([v,t])=>kv(t,(v>0?'+':'')+v.toFixed(3))).join('')}
 <small>Log-odds at median inputs ${(M.intercept+M.weights.reduce((acc,v,i)=>acc+v*M.median[i],0)).toFixed(3)}. Missing comparisons use training medians.</small></details>`
}
function showCase(id,saved=false){
 const x=find(id);if(!x)return; current=id;
 const d=x.input,r=x.result;
 const photo=(key,t)=>`<div><div class="photo">${preview(d[key],t)||(d.quality==='Sample'?art(key==='pickup'&&d.unit==='Absent'?'box':d.art):ic('photo',28))}</div><small>${t}${!d[key]?(d.quality==='Sample'?' · Illustration':' · No image'):''}</small></div>`;
 const log=x.events.slice().reverse().map(e=>`<div class="log"><b>${html(e.title)}</b><small>${date(e.at,true)}</small><p>${html(e.note)}</p>${preview(e.photo,'Warehouse evidence')}</div>`).join('');
 drawer(id,(saved?'Saved · ':'')+(x.demo?'Simulated case':'My return')+' · '+date(x.created,true),`<div class="body"><div class="hero"><span class="tile">${art(d.art)}</span><div><h3>${html(d.product)}</h3><small>${html(d.channel)} · ${money(d.amount)}</small></div>${state(x.status)}</div>
 <h3>Pickup recommendation</h3>${scoreCard(d)}
 <h3>Evidence</h3><div class="grid">${photo('pack','Packing')}${photo('pickup','Pickup')}</div>
 ${kv('Return reason',html(d.reason))}${kv('Unit at pickup',html(d.unit))}${kv('Dispatch ID',html(d.original||'—'))}${kv('Pickup ID',html(d.observed||'—'))}${kv('Serial check',r.serial)}${kv('Visual similarity',d.sim==null?'Unavailable':pct(d.sim)+(d.quality==='Sample'?' · Sample':''))}${kv('Dispatch weight',d.sent==null?'—':d.sent+' g')}${kv('Pickup weight',d.back==null?'—':d.back+' g')}${kv('Weight gap',r.gap==null?'Unknown':pct(r.gap))}${kv('Accessories',html(d.accessories))}${kv('Condition',html(d.condition))}${kv('Seal',html(d.seal))}
 <h3>Previous activity</h3>${d.pincode?kv('Delivery PIN · context only',html(d.pincode)):''}${d.customer?kv('Customer alias',html(d.customer)):''}${kv('Returns / orders',d.orders?d.returns+' / '+d.orders:'New customer')}${kv('Requests in 7 days',d.week)}${kv('Verified issues',d.issues)}
 <h3>Case history</h3>${log}
 <div class="flex wrap">${B('onecsv','Export case','export','mini')}${!x.demo?B('delete','Delete record','','mini danger'):''}</div></div>
 <div class="foot">${x.status?B('reopen','Reopen case','history'):B('edit','Update evidence','edit')}${x.status?B('close','Done','check','primary'):B('resolve','Record outcome','qc','primary')}</div>`)
}
function outcome(reopen){
 const x=find(current);
 pop(reopen?'Reopen review':'Warehouse outcome',`<form id="decision"><p class="sub">${html(x.input.product)} · ${x.id}</p>
 ${reopen?'':`<label>Inspection result<select required name="decision"><option value="">Select result</option><option value="1">Verified match · Approve refund</option><option value="2">Confirmed discrepancy · Investigate</option><option value="3">Inconclusive · Record for follow-up</option></select></label>`}
 <label>${reopen?'Reason for reopening':'Inspection note'}<textarea required maxlength="500" minlength="3" name="note" rows="3" placeholder="Record what you verified"></textarea></label>
 ${reopen?'':'<label>Warehouse photo (optional)<input type="file" id="warehouse" accept="image/jpeg,image/webp,image/png"></label>'}
 <small>Decisions stay in this project. No payments are issued.</small>
 <button class="btn primary top">${reopen?'Reopen review':'Save outcome'}</button></form>`);
 $('#decision').onsubmit=async e=>{
  e.preventDefault();const f=e.target,info=new FormData(f),note=info.get('note').trim();
  if(note.length<3){alert('Please include a short observation.');return}
  f.querySelector('button').disabled=true;
  try{
   const file=$('#warehouse')?.files[0],photo=file?await convert(file):'';
   const status=reopen?0:+info.get('decision');
   await save({...x,status,events:[...x.events,{at:Date.now(),title:reopen?'Review reopened':RL.statuses[status],note,photo}]})
  }catch(err){alert(err.message)}finally{f.querySelector('button').disabled=false}
 };
}
function jpeg(source,side=760){
 const w=source.videoWidth||source.naturalWidth,h=source.videoHeight||source.naturalHeight;
 if(!w||!h||w*h>42000000)throw Error('Choose a clear image under 42 megapixels.');
 const f=Math.min(1,side/Math.max(w,h)),c=document.createElement('canvas');
 c.width=Math.max(1,Math.round(w*f));c.height=Math.max(1,Math.round(h*f));
 const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(source,0,0,c.width,c.height);
 return c.toDataURL('image/jpeg',.84)
}
function loadPhoto(url){return new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(Error('Unable to read image. Try JPG, PNG or WebP.'));i.src=url})}
async function convert(file,side=760){
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>12582912)throw Error('Use a JPG, PNG or WebP image up to 12 MB.');
 const u=URL.createObjectURL(file);
 try{return jpeg(await loadPhoto(u),side)}finally{URL.revokeObjectURL(u)}
}
async function describe(src){
 const img=await loadPhoto(src),c=document.createElement('canvas');c.width=c.height=96;
 const ctx=c.getContext('2d'),w=img.naturalWidth,h=img.naturalHeight;
 ctx.drawImage(img,w*.05,h*.05,w*.9,h*.9,0,0,96,96);
 const features=RL.describe(ctx.getImageData(0,0,96,96).data);
 if(Math.min(w,h)<64)features.poor=true;
 return features
}
function videoPick(file){
 if(file.size>85000000)throw Error('Select a short clip under 85 MB.');
 return new Promise((ok,no)=>{
  const url=URL.createObjectURL(file);
  pop('Select a video frame',`<p class="sub">Pause at the clearest product view. Only this frame will be stored.</p><video id="capture" controls muted playsinline preload="auto"></video><button id="frame" class="btn primary top" disabled>Use current frame</button>`);
  const v=$('#capture'),b=$('#frame');let chosen=null,problem='';
  popup.addEventListener('close',()=>{v.onerror=null;v.pause();v.removeAttribute('src');v.load();URL.revokeObjectURL(url);if(problem)no(Error(problem));else ok(chosen)},{once:true});
  v.onloadeddata=()=>b.disabled=false;v.onseeking=()=>b.disabled=true;v.onseeked=()=>b.disabled=false;
  v.onerror=()=>{problem='Cannot decode clip. Try MP4 or WebM.';popup.close()};
  b.onclick=()=>{try{v.pause();chosen=jpeg(v)}catch(e){problem=e.message}popup.close()};
  v.src=url
 })
}
async function scanID(file){
 const image=await convert(file,1400);
 if('BarcodeDetector' in window)try{
  const a=await new BarcodeDetector().detect(await loadPhoto(image));
  if(a.length&&/^[A-Za-z0-9_.-]{3,48}$/.test(a[0].rawValue))return a[0].rawValue
 }catch(_){}
 if(window.RETURN_API)return (await Store.api('ocr','POST',{image})).text;
 throw Error('No supported barcode read. Type the ID manually. The Python version also supports optional Tesseract OCR.')
}
function assessment(key='',existing=null){
 let d=existing?{...existing.input}:key?RL.sample(key):RL.fresh(),stage=0,form,lock=false;
 const input=(name,t,type='text',attr='')=>`<label>${t}<input name="${name}" type="${type}" value="${html(d[name])}" ${attr}></label>`,
 num=(name,t,attr)=>input(name,t,'number','step="1" '+attr),
 select=(name,t,a)=>`<label>${t}<select name="${name}">${opt(a,d[name])}</select></label>`,
 media=(name,t)=>`<div class="capture"><b>${t}</b><div class="photo" id="img${name}"></div><label class="file">${ic('upload',16)} Select photo or video<input type="file" data-media="${name}" accept="image/png,image/jpeg,image/webp,video/mp4,video/webm,video/quicktime"></label><button class="text" data-rm="${name}" type="button">Remove</button></div>`,
 serial=(name,t)=>`<div>${input(name,t,'text','maxlength="48" placeholder="Unknown if blank"')}<label class="file scan">${ic('scan',16)} Scan label<input type="file" data-scan="${name}" accept="image/png,image/jpeg,image/webp"></label></div>`;
 function fill(){
  drawer(existing?'Update evidence':'New return',existing?existing.id:'Assessment · No real refund is issued',`<form id="assessment"><div class="steps">${['Return details','Pickup checks','Assessment'].map((t,i)=>`<span><b>${i+1}</b>${t}</span>`).join('')}</div>
  <div class="body"><section class="stage">
  ${!existing?`<div class="starter"><label>Load a sample or enter your own return<select id="presets">${opt([['','Custom return'],['swap','Item swap · Headphones'],['empty','Empty box · Speaker'],['clean','Matching unit · Mouse'],['claim','Wrong delivery · Phone'],['verify','Unreadable ID · Watch'],['parts','Missing accessory · Earbuds'],['wear','Visible wear · Shoes']],key)}</select></label></div>`:''}
  <h3>Order details</h3>${input('product','Product name','text','maxlength="90" placeholder="e.g. Studio wireless headphones" required')}
  <div class="grid">${select('channel','Marketplace',RL.channels)}${select('category','Category',['Audio','Computing','Wearables','Mobile','Fashion','Other'])}
  ${num('amount','Refund value (₹)','min="1" max="10000000" required')}${select('reason','Return reason',RL.reasons)}</div>
  <h3>History before pickup</h3><small>Use zero for new customers. Exclude this request.</small>
  ${input('customer','Customer alias (optional)','text','maxlength="32" pattern="[A-Za-z0-9_]{1,32}" placeholder="Demo ID only, e.g. BUYER_27"')}
  <button id="lookup" type="button" class="text">Look up earlier returns</button><small id="prior"></small>
  <div class="grid">${[['orders','Previous orders'],['returns','Previous returns'],['week','Returns in 7 days'],['issues','Verified issues']].map(([n,t])=>num(n,t,'min="0" max="100000" required')).join('')}</div>
  ${input('pincode','Delivery PIN (optional)','text','maxlength="6" inputmode="numeric" pattern="[1-9][0-9]{5}" placeholder="Six-digit test area"')}
  <small id="pininfo"></small></section>
  <section class="stage" hidden><h3>Physical verification</h3>
   <div class="grid">${num('sent','Dispatch weight (g)','min="1" max="1000000" placeholder="Optional"')}${num('back','Pickup weight (g)','min="0" max="1000000" placeholder="Optional"')}
   ${select('unit','Main unit',['Present','Absent','Unclear'])}${select('accessories','Accessories',['Complete','Missing','Unknown'])}
   ${select('condition','Visible condition',['Clear','Concern','Unknown'])}${select('seal','Seal at handoff',['Intact','Broken','Unknown'])}
   ${serial('original','Original unit ID')}${serial('observed','Returned unit ID')}</div>
   <small>Use test IDs. Verify scanned values before continuing. A blank field means unknown. Barcode support depends on your browser.</small>
   <h3>Packing and pickup views</h3><small>Optional · Use the same angle. Avoid personal details. JPG, PNG or WebP up to 12 MB, video up to 85 MB.</small>
   <div class="grid top">${media('pack','Packing evidence')}${media('pickup','Pickup evidence')}</div>
   <div class="flex wrap"><button type="button" class="btn mini" data-pair="same">Try matching views</button><button type="button" class="btn mini" data-pair="other">Try item vs box</button><button type="button" class="btn mini" id="clipdemo">Try packing clip</button></div>
   <small>These examples replace both views. The clip shows headphones followed by a box. Compare a frame with the headphones at pickup.</small><p id="simline" class="notice"></p></section>
  <section class="stage" hidden id="response"></section></div>
  <div class="foot"><button type="button" id="last" class="btn">Cancel</button><button type="submit" class="btn primary" id="advance">Continue</button></div></form>`);
  form=$('#assessment');
  if(!existing)$('#presets').onchange=e=>{key=e.target.value;d=key?RL.sample(key):RL.fresh();fill()};
  const updateArea=()=>{
   const pin=form.elements.pincode.value.trim(),v=RL.area(db,pin,existing?.created||Date.now(),existing?.id);
   $('#pininfo').textContent=(pin.length===6?'Last 30 days · '+v.issues+' discrepancies in '+v.inspected+' completed manual checks for this PIN. ':'')+'Area context only. Excluded from individual risk scores.';
  };
  form.elements.pincode.oninput=updateArea;updateArea();
  $('#lookup').onclick=()=>{
   const alias=form.elements.customer.value.trim(),txt=$('#prior');
   if(!alias||!form.elements.customer.reportValidity()){txt.textContent='Enter a test alias first.';return}
   const counts=RL.lookup(db,alias,existing?.created||Date.now(),existing?.id);
   if(!counts.returns){txt.textContent='No earlier cases for this alias. You can enter counts below.';return}
   for(const k of Object.keys(counts))form.elements[k].value=counts[k];
   txt.textContent='Filled from '+counts.returns+' earlier return(s). Enter prior delivered orders separately.';
  };
  form.querySelectorAll('[data-pair]').forEach(b=>b.onclick=async()=>{
    if(lock)return;
    busy(true);
    try{
      const make=async kind=>jpeg(await loadPhoto('data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="360" height="360" viewBox="0 0 80 80"><rect width="80" height="80" fill="#e7ebf1"/>'+productsSVG[kind]+'</svg>')));
      const kind=RL.products.find(x=>x[0]===form.elements.product.value.trim())?.[4]||'headphones';
      d.pack=await make(kind);d.pickup=await make(b.dataset.pair==='same'?kind:'box');await updatePhotos()
    }catch(e){alert(e.message)}finally{busy(false)}
  });
  $('#clipdemo').onclick=async()=>{
    if(lock)return;
    busy(true);
    try{
      const file=new Blob([Uint8Array.from(atob(PACKING_WEBM),c=>c.charCodeAt(0))],{type:'video/webm'});
      const frame=await videoPick(file);
      if(frame){
       const ref=await loadPhoto('data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="360" height="360" viewBox="0 0 80 80"><rect width="80" height="80" fill="#e7ebf1"/>'+productsSVG.headphones+'</svg>'));
       d.pack=frame;d.pickup=jpeg(ref);await updatePhotos();
      }
    }catch(e){alert(e.message)}finally{busy(false)}
  };
  form.addEventListener('change',onFile);
  form.addEventListener('click',e=>{if(e.target.dataset.rm&&!lock){d[e.target.dataset.rm]='';updatePhotos()}});
  form.addEventListener('submit',next);
  $('#last').onclick=()=>{if(stage)go(stage-1);else if(existing)showCase(existing.id);else panel.close()};
  if(!d.amount)form.elements.amount.value='';
  renderMedia();go(0)
 }
 function busy(v){lock=v;form.querySelectorAll('button,input[type=file]').forEach(i=>i.disabled=v)}
 function unitState(){
   const off=form.elements.unit.value==='Absent';
   form.elements.observed.disabled=off||stage!==1;if(off)form.elements.observed.value='';
   form.querySelector('[data-scan="observed"]').parentElement.hidden=off;
 }
 function renderMedia(){
   for(let k of ['pack','pickup']){
    form.querySelector('#img'+k).innerHTML=preview(d[k],k)||ic('photo',26);
    form.querySelector('[data-rm="'+k+'"]').hidden=!d[k]
   }
   form.querySelector('#simline').textContent=d.quality==='Sample'?'Sample values supplied. Upload a pair to replace them.':d.quality==='Poor'?'Unclear view. Try another photo.':d.sim!=null?'Visual similarity · '+(d.sim*100).toFixed(1)+'%':'Two clear photos enable a comparison of colour, brightness and edges.'
 }
 async function updatePhotos(){
  d.sim=null;d.quality='None';busy(true);
  try{
    if(d.pack&&d.pickup){d.sim=RL.similarity(...await Promise.all([describe(d.pack),describe(d.pickup)]));d.quality=d.sim===null?'Poor':'Measured'}
    else if((d.pack||d.pickup)&&(await describe(d.pack||d.pickup)).poor)d.quality='Poor';
    renderMedia()
  }finally{busy(false)}
 }
 async function onFile(e){
  const src=e.target;
  if(src.name==='unit')unitState();
  if(src.type!=='file'||!src.files[0]||lock)return;
  const file=src.files[0];busy(true);
  try{
    if(src.dataset.media){
     const image=file.type.startsWith('video/')?await videoPick(file):await convert(file);
     if(image){d[src.dataset.media]=image;await updatePhotos()}
    }else if(src.dataset.scan){
     const val=await scanID(file);
     if(val&&confirm('Verify this ID against the product before using it.\n'+val))form.elements[src.dataset.scan].value=val;
    }
  }catch(e){alert(e.message)}finally{src.value='';busy(false)}
 }
 function go(n){
  stage=n;form.querySelector('.body').scrollTop=0;
  form.querySelectorAll('.stage').forEach((s,i)=>{s.hidden=i!==n;s.querySelectorAll('input,select').forEach(el=>el.disabled=i!==n)});
  unitState();form.querySelectorAll('.steps span').forEach((s,i)=>s.className=i===n?'now':'');
  $('#last').textContent=n?'Back':existing?'Cancel edit':'Cancel';
  $('#advance').textContent=['Continue','Assess return',existing?'Save update':'Save return'][n];
  if(n===2){
    const r=RL.score(d);
    $('#response').innerHTML=`<div class="hero"><span class="tile">${art(d.art)}</span><div><h3>${html(d.product)}</h3><small>${d.channel} · ${money(d.amount)}</small></div></div>
    ${scoreCard(d)}<h3>Pickup summary</h3>
    ${kv('Unit',d.unit)}${kv('Serial',r.serial)}${kv('Weight gap',r.gap===null?'Unknown':pct(r.gap))}${kv('Visual similarity',d.sim===null?'Unavailable':pct(d.sim)+(d.quality==='Sample'?' · Sample':''))}${kv('Past returns',d.orders?d.returns+' of '+d.orders:'No history')}${kv('7-day requests',d.week)}
    <p class="notice">${r.route===0?'Saving simulates a refund approval.':'Saving sends this return to the review queue.'} The score cannot establish misconduct.</p>`;
  }
 }
 async function next(e){
  e.preventDefault();if(lock)return;
  for(let n of ['customer','pincode','product','channel','category','reason','unit','accessories','condition','seal','original','observed'])d[n]=form.elements[n].value.trim();
  for(let n of ['amount','sent','back','orders','returns','week','issues']){
    const v=form.elements[n].value;d[n]=v===''?null:Number(v)
  }
  d.art=RL.products.find(a=>a[0]===d.product)?.[4]||({Wearables:'watch',Mobile:'phone',Audio:'headphones',Computing:'mouse',Fashion:'tee'}[d.category]||'box');
  if(!d.product){form.elements.product.focus();return}
  if(d.returns>d.orders||d.week>d.returns||d.issues>d.returns){alert('Returns cannot exceed orders. Recent returns and verified issues cannot exceed previous returns.');return}
  if(stage<2){go(stage+1);return}
  const at=Date.now(),r=RL.score(d),status=r.route===0?1:0;
  const event={at,title:existing?'Evidence updated':'Pickup assessed',note:RL.routes[r.route]+' · '+(r.p*100).toFixed(1)+'% risk · '+r.signals.join(', ')+(key?' · Sample scenario':'')};
  const events=[...(existing?.events||[]),event];
  if(status)events.push({at,title:'Refund approved',note:'Simulated approval. No payment sent.'});
  busy(true);
  try{await save({id:existing?.id||'RL-'+at.toString(36).toUpperCase(),created:existing?.created||at,input:d,status,events,rev:existing?.rev||0,demo:existing?.demo||false})}
  catch(e){busy(false);alert(e.message)}
 }
 fill()
}

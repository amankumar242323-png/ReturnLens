const Store=(()=>{
 let db,mode=window.RETURN_API?'SQLite':'This browser';
 const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
 async function api(url,method='GET',data){
  const r=await fetch('/api/'+url,{method,headers:{'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined});
  if(!r.ok){let msg=await r.json().catch(()=>({}));throw Error(typeof msg.detail==='string'?msg.detail:'Check your inputs or reload the app.')}
  return r.json();
 }
 async function open(){
  let saved=[],anchor=Date.now();
  if(window.RETURN_API)saved=(await api('cases')).cases;
  else try{
   let con=indexedDB.open('ReturnLensDB2',1);
   con.onupgradeneeded=()=>con.result.createObjectStore('records',{keyPath:'id'});
   db=await req(con);
   const all=await req(db.transaction('records').objectStore('records').getAll());
   const meta=all.find(v=>v.id==='_settings');
   saved=all.filter(v=>v.id!=='_settings');
   if(meta&&new Date(meta.anchor).toDateString()===new Date().toDateString())anchor=meta.anchor;
   else await req(db.transaction('records','readwrite').objectStore('records').put({id:'_settings',anchor}));
  }catch(_){mode='Session only';db=null}
  const map=new Map(RL.seed(anchor).map(x=>[x.id,x]));
  saved.forEach(a=>map.set(a.id,{...a,result:RL.score(a.input)}));
  return Array.from(map.values()).sort((a,b)=>b.created-a.created);
 }
 async function save(item){
  const {result,...data}=item;
  let next={...data,rev:item.rev+1};
  if(window.RETURN_API)next=await api('cases','POST',data);
  else if(db)await new Promise((resolve,reject)=>{
   const tx=db.transaction('records','readwrite'),st=tx.objectStore('records'),read=st.get(data.id);
   tx.oncomplete=resolve;tx.onabort=()=>reject(Error('Cannot save. Check device storage.'));
   read.onsuccess=()=>{if((read.result?.rev??0)!==data.rev){reject(Error('Another tab edited this return. Reload the page.'));tx.abort();return}st.put(next)};
  });
  return {...next,result:RL.score(next.input)};
 }
 async function clear(id){
  if(window.RETURN_API)await api('cases/'+encodeURIComponent(id),'DELETE');
  else if(db)await req(db.transaction('records','readwrite').objectStore('records').delete(id));
 }
 return {open,save,clear,api,get mode(){return mode}};
})();

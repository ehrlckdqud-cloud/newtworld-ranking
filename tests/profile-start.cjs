const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const html=fs.readFileSync('profile.html','utf8');
for(const match of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g))new vm.Script(match[1]);
const cut=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const src=cut('function jsonp(action','let gemHistoryRequest')+cut('function show(id)',"$('closeBtn').onclick")+cut('const rosterKey','async function copyAuthPhrase');
const ok={ok:true,requestId:'PR-ABCD234567',code:'NW-ABC234',reused:true};
async function run(answers,mode=''){
 const calls=[],reports=[],progress=[],values=new Map(),nodes={};
 function $(id){
   assert(html.includes('id="'+id+'"'),id);
   const hidden=new Set();
   return nodes[id]??={dataset:{},value:id==='nickname'?'sample-user':'',children:[],events:{},addEventListener(k,f){(this.events[k]??=[]).push(f)},setAttribute(){},removeAttribute(){},appendChild(x){this.children.push(x)},replaceChildren(){this.children=[]},focus(){document.activeElement=this},dispatchEvent(e){this.events[e.type].forEach(f=>f(e))},
     classList:{toggle:(k,on)=>on?hidden.add(k):hidden.delete(k),add:k=>hidden.add(k),remove:k=>hidden.delete(k),contains:k=>hidden.has(k)},
     set textContent(v){this.text=v;if(id==='authStatus')progress.push(v)},get textContent(){return this.text}};
 }
 const win={addEventListener(){}},document={createElement:()=>({remove(){},setAttribute(){},scrollIntoView(){}})};
 const routes=[];
 document.head={appendChild(script){
   if(mode!=='sheet')return script.onerror();
   const cb=script.src.match(/responseHandler:(nwRosterReply[0-9]+)/)[1];
   routes.push('sheet');
   win[cb]({table:{cols:[{id:'E',label:'현재 닉네임'},{id:'H',label:'회원상태'}],rows:['[IH]','쏨','TEST','test','Mixed & (A)','<a>','퇴장자'].map(n=>({c:[{v:n},{v:n==='퇴장자'?'퇴장':'재실'}]}))}});
 }};
 async function fetch(url,opts){
   assert.equal(opts.method,'POST');assert.equal(opts.credentials,'omit');
   assert(!url.includes('?'));assert(!html.includes('chatgpt.site'));
   const q=JSON.parse(typeof opts.body==='string'?opts.body:opts.body.get('payload'));
   assert(['direct','form'].includes(q.route));
   if(q.action==='profileStartReport'){reports.push(q);return Response.json({ok:true});}
   if(q.action==='profileCandidates'||q.action==='ranking'){
     routes.push(q.action+'-'+q.route);
     if(mode==='sheet'||mode==='none'||(mode==='form'&&q.route==='direct'))throw Error();
     return Response.json({ok:true,members:['J','IH','쏨','TEST','test','Mixed & (A)','<a>'].map(nickname=>({nickname,available:true}))});
   }
   if(q.action==='profileStatus')return q.route==='direct'?Response.json({ok:false,transport:'network'}):Response.json({ok:true,status:'awaiting_admin'});
   assert.equal(q.action,'profileStart');calls.push(q);
   const next=answers.shift();
   if(next==='lost')throw Error();
   if(next==='delay')return new Promise((res,rej)=>opts.signal.addEventListener('abort',()=>rej(Error())));
   return Response.json(next);
 }
 const c={fetch,AbortController,Event,APP:mode==='config'?'':'https://script.google.com/macros/s/example/exec',window:win,document,$,URLSearchParams,crypto:require('node:crypto').webcrypto,
   setTimeout:(f,t)=>setTimeout(f,0),clearTimeout,navigator:{onLine:mode!=='offline'},loadProfile(){c.loaded=true;},
   localStorage:{getItem:k=>values.get(k),setItem:(k,v)=>{if(mode==='storage')throw Error();values.set(k,v)},removeItem:k=>values.delete(k)}};
 vm.runInNewContext(src,c);
 win.NWAuthDirect={async post(url,action,params,route,ms){
  if(!url)return {ok:false,transport:'config'};
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),0);
  try{return await (await fetch(url,{method:'POST',credentials:'omit',body:JSON.stringify({...params,action,route}),signal:controller.signal})).json();}
  catch(_){return {ok:false,transport:controller.signal.aborted?'timeout':'network'};}
  finally{clearTimeout(timer);}
 }};
 if(['none','form','roster','sheet'].includes(mode)){
  document.activeElement=$('nickname');
  if(mode==='none')values.set('nwPublicRoster2',JSON.stringify({at:Date.now(),names:['J','IH']}));
  await c.loadCandidates();
  return {c,$,calls,progress,values,routes};
 }
 if(mode==='storage'||mode==='config')await c.start();else await Promise.all([c.start(),c.start()]);
 assert.equal($('startBtn').disabled,false);
 assert.equal($('nickname').disabled,false);
 return {calls,reports,progress,values,c,$};
}
(async()=>{
 const fallback=await run([ok],'config');
 assert.equal(fallback.calls.length,0);assert.match(fallback.progress.at(-1),/설정/);
 for(const mode of ['none','form','roster','sheet']){
  const {c,$,routes,values,calls}=await run([ok],mode);
  const f=$('nickname'),list=$('memberList');
  const type=s=>{f.value=s;f.dispatchEvent(new Event('input'));return list.children.map(r=>r.textContent)};
  assert.deepEqual(type('iH'),['IH']);list.children[0].onclick();assert.equal(f.value,'IH');
  assert.deepEqual(type('test'),[]);
  if(mode==='none'){
   assert.match($('rosterState').textContent,/최근/);
   values.set('nwPublicRoster2',JSON.stringify({at:1,names:['IH']}));
   await c.loadCandidates();assert.deepEqual(type('IH'),[]);
   assert.match($('rosterState').textContent,/직접 입력/);
  }else{
   assert.deepEqual(type('쏨'),['쏨']);assert.deepEqual(type('&'),['Mixed & (A)']);assert.deepEqual(type('<a>'),['<a>']);
  }
  if(mode==='sheet'){assert(routes.includes('sheet')&&!routes.includes('ranking-form'));assert.deepEqual(type('퇴장자'),[]);assert.match($('rosterState').textContent,/공개 랭킹/);}

  if(mode==='form')assert.match($('rosterState').textContent,/예비 연결 정상/);
  f.value='직접 입력';await c.start();assert.equal(calls[0].nickname,'직접 입력');
  assert.equal(calls[0].route,mode==='form'?'form':'direct');
 }
 const st=await run([ok],'roster');assert.equal((await st.c.authRead('profileStatus',{})).status,'awaiting_admin');
 const lost=await run(['lost','delay',{ok:false,retryable:true,reason:'busy'},ok]);
 assert.deepEqual(lost.calls.map(q=>q.previous),['','network','timeout','busy']);
 assert.deepEqual(lost.calls.map(q=>q.route),['direct','form','direct','form']);assert.equal(new Set(lost.calls.map(q=>q.device)).size,1);
 assert.equal(new Set(lost.calls.map(q=>q.trace)).size,1);
 assert.equal(lost.values.get('nwProfileCode'),ok.code);
 assert(lost.progress.some(s=>s.includes('자동 재시도 3/3')));
 assert(lost.$('pendingStatus').textContent.includes('이미 발급'));
 for(const mode of ['network','offline','storage','bad']){
   const a=await run([...Array(4).fill(mode==='bad'?{ok:true}:'lost'),ok],mode);
   assert.equal(a.calls.length,mode==='storage'?0:4);
   assert.equal(a.$('startBtn').textContent,'다시 시도');
   assert(a.progress.at(-1).includes('문의 번호'));
   assert.equal(a.reports.length,1);
   for(const report of a.reports)assert(!/sample-user|device|nickname|token|code/i.test(JSON.stringify(report)));
   if(mode==='network'){await a.c.start();assert.equal(a.calls.length,5);assert.equal(a.values.get('nwProfileCode'),ok.code);}
 }
 for(const reason of ['ambiguous','not_found','quota_exceeded']){
   const a=await run([{ok:false,reason,error:'중단'}]);assert.equal(a.calls.length,1);assert(a.progress.at(-1).includes('중단'));
 }
 const confirmed=await run([{...ok,confirmed:true}]);assert(confirmed.$('authCodeBox').classList.contains('hidden'));
 const recovered=await run([{ok:true,authenticated:true,token:'sample'}]);assert(recovered.c.loaded);assert.equal(recovered.values.get('nwProfileToken'),'sample');
 console.log('PASS retry limits, timeout, network, busy, storage, invalid reply, manual retry, reuse, privacy, approval and recovery');
})().catch(err=>{console.error(err);process.exitCode=1});

const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const html=fs.readFileSync('profile.html','utf8');
for(const match of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g))new vm.Script(match[1]);
const cut=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const src=cut('function jsonp(action','let gemHistoryRequest')+cut('function show(id)',"$('closeBtn').onclick")+cut('const authRetryLimit','async function copyAuthPhrase');
const ok={ok:true,requestId:'PR-ABCD234567',code:'NW-ABC234',reused:true};
async function run(answers,mode=''){
 const calls=[],reports=[],progress=[],values=new Map(),nodes={};
 function $(id){
   assert(html.includes('id="'+id+'"'),id);
   const hidden=new Set();
   return nodes[id]??={dataset:{},value:id==='nickname'?'sample-user':'',addEventListener(){},
     classList:{toggle:(k,on)=>on?hidden.add(k):hidden.delete(k),add:k=>hidden.add(k),remove:k=>hidden.delete(k),contains:k=>hidden.has(k)},
     set textContent(v){this.text=v;if(id==='authStatus')progress.push(v)},get textContent(){return this.text}};
 }
 const win={},document={createElement:()=>({remove(){}}),body:{appendChild(el){
   const q=Object.fromEntries(new URL(el.src).searchParams);
   if(q.action==='profileStartReport'){reports.push(q);return win[q.callback]({ok:true});}
   assert.equal(q.action,'profileStart');calls.push(q);
   const next=answers.shift();
   if(next==='lost')el.onerror();else if(next!=='delay')win[q.callback](next);
 }}};
 const c={APP:mode==='config'?'':'https://api.example',window:win,document,$,URLSearchParams,crypto:require('node:crypto').webcrypto,
   setTimeout:(f,t)=>setTimeout(f,0),clearTimeout,navigator:{onLine:mode!=='offline'},loadProfile(){c.loaded=true;},
   localStorage:{getItem:k=>values.get(k),setItem:(k,v)=>{if(mode==='storage')throw Error();values.set(k,v)},removeItem:k=>values.delete(k)}};
 vm.runInNewContext(src,c);
 if(mode==='storage'||mode==='config')await c.start();else await Promise.all([c.start(),c.start()]);
 assert.equal($('startBtn').disabled,false);
 assert.equal($('nickname').disabled,false);
 return {calls,reports,progress,values,c,$};
}
(async()=>{
 const lost=await run(['lost','delay',{ok:false,retryable:true,reason:'busy'},ok]);
 assert.deepEqual(lost.calls.map(q=>q.previous),['','network','timeout','busy']);
 assert.equal(new Set(lost.calls.map(q=>q.device)).size,1);
 assert.equal(new Set(lost.calls.map(q=>q.trace)).size,1);
 assert.equal(lost.values.get('nwProfileCode'),ok.code);
 assert(lost.progress.some(s=>s.includes('자동 재시도 3/3')));
 assert(lost.$('pendingStatus').textContent.includes('이미 발급'));
 for(const mode of ['network','offline','storage','config','bad']){
   const a=await run([...Array(4).fill(mode==='bad'?{ok:true}:'lost'),ok],mode);
   assert.equal(a.calls.length,['storage','config'].includes(mode)?0:4);
   assert.equal(a.$('startBtn').textContent,mode==='config'?'새로고침':'다시 시도');
   assert(a.progress.at(-1).includes('문의 번호'));
   assert.equal(a.reports.length,mode==='config'?0:1);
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

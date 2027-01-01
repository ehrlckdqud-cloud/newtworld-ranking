const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const profile=fs.readFileSync('profile.html','utf8'),admin=fs.readFileSync('content-admin.html','utf8');
const nodes={},events={},calls=[],values=new Map(),hash=s=>crypto.createHash('sha256').update(s).digest('hex');
function element(){
 return {children:[],value:'',hidden:false,disabled:false,addEventListener(){},setAttribute(){},remove(){},
  append(...children){this.children.push(...children);},replaceChildren(){this.children=[]},classList:{contains:()=>false,add(){}}};
}
function $(id){
 assert((profile+admin).includes('id="'+id+'"'),id);
 return nodes[id]??=element();
}
const APP='https://script.google.com/macros/s/test/exec',member={id:'NW0003',name:'테스트',version:'',unique:true,first:'2026-12-31'};
let codeHash,proof,loaded=false,accepted=false;
function reply(q){
 calls.push(q);
 switch(q.action){
  case 'manualFind':return {ok:true,members:[member],total:1};
  case 'manualIssue':
   assert.equal(q.adminToken,'admin');assert(!q.code&&q.verified);
   if(codeHash)assert.equal(q.digest,codeHash);
   codeHash=q.digest;
   return {ok:true,state:'발급',expiresMs:Date.now()+600000,version:'ma-1'};
  case 'manualConsume':
   assert.equal(hash('NWMANUAL|'+q.code),codeHash);
   if(proof)assert.equal(proof,q.sessionHash);
   assert(!q.adminToken&&!q.token);
   accepted=true;proof=q.sessionHash;return {ok:true,auth:true,connected:true};
  default:throw Error('wrong action');
 }
}
const win={NW_CONFIG:{appScriptUrl:APP},addEventListener:(k,f)=>events[k]=f,removeEventListener:k=>delete events[k]};
const document={getElementById:$,createElement:element,body:{append(frame,form){
 form.submit=()=>{
  const p=JSON.parse(form.children[0].value);
  assert.equal(form.action,APP);assert.equal(form.method,'POST');
  const nonce=p.frameNonce,origin='https://test-script.googleusercontent.com';
  const source={parent:frame.contentWindow={},postMessage(req,dest){
   assert.equal(req.nonce,nonce);assert.equal(dest,origin);
   events.message({origin,source,data:{nonce,channel:'nw-auth-reply',result:reply(p)}});
  }};
  const ready={source,origin,data:{nonce,channel:'nw-auth-ready'}};
  events.message({...ready,origin:'https://invalid.example'});
  events.message({...ready,source:{parent:null}});
  events.message({...ready,data:{nonce:'other',channel:'nw-auth-reply',result:{ok:false}}});
  events.message(ready);
 };
}}};
const c={APP,document,window:win,$,navigator:{onLine:true},location:{search:'',hash:''},confirm:()=>true,
 sessionStorage:{getItem:()=> 'admin'},MutationObserver:class{observe(){}},
 crypto:crypto.webcrypto,URLSearchParams,AbortController,TextEncoder,clearTimeout,
 setTimeout:(f,ms)=>setTimeout(f,ms>500000?ms:500).unref(),
 localStorage:{getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)},
 device:()=>values.get('nwProfileDevice'),authStatusJob:null,routePreference:'direct',otherPath:()=> 'form',
 postAuth:(...args)=>win.NWAuthDirect.post(APP,...args),clearCoreCache(){},show(){},loadProfile:()=>{loaded=true},
 fetch:async(url,opts)=>{
  assert.equal(url,APP);assert.equal(opts.credentials,'omit');
  const q=JSON.parse(opts.body.get('payload')),d=reply(q);
  if(q.action==='manualFind')return Response.json(d);
  throw Error('lost response');
 }};
vm.runInNewContext(fs.readFileSync('assets/auth-direct.js','utf8'),c);
vm.runInNewContext(fs.readFileSync('assets/manual-approval.js','utf8'),c);
const tick=()=>new Promise(resolve=>setTimeout(resolve,15));
(async()=>{
 $('maQuery').value='테스트';$('maSearch').onsubmit({preventDefault(){}});await tick();
 $('maResults').children[0].onclick();assert($('maIssue').disabled);
 $('maVerified').checked=true;$('maVerified').onchange();assert(!$('maIssue').disabled);
 await $('maIssue').onclick();
 const code=$('maCode').textContent;assert.match(code,/^NA(-[0-9A-F]{4}){8}$/);
 $('maHide').onclick();assert.equal($('maCode').textContent,'');
 vm.runInNewContext(profile.slice(profile.indexOf('  let manualAttempt='),profile.indexOf("  $('createLinkCodeBtn').onclick")),c);
 values.set('nwProfileDevice','sample-device-id');$('enterConnectionCode').value=code;
 c.navigator.onLine=false;await c.consumeConnectionCode();assert(!accepted);
 c.navigator.onLine=true;events.online();await tick();await tick();
 assert(loaded&&accepted);assert.equal(hash('NWTOK|'+values.get('nwProfileToken')),proof);
 assert(!JSON.stringify([...values]).includes('NA-'));assert.equal($('enterConnectionCode').value,'');
 assert.deepEqual(calls.map(x=>x.route),['direct','direct','form','direct','form']);
 console.log('PASS verified issue, lost replies, form origin and source checks, offline resume, registration, no saved code');
})().catch(e=>{console.error(e);process.exitCode=1});

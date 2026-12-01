/* Profile-compatible status reads; all mutations use POST plus receipt polling. */
(function(){
 'use strict';
 const base=new URL('../',document.currentScript.src);let configJob,lastStatus;
 function device(){let d=localStorage.getItem('nwProfileDevice');if(!d){d=crypto.randomUUID();localStorage.setItem('nwProfileDevice',d);}return d;}
 function credentials(){return {token:localStorage.getItem('nwProfileToken')||'',device:device(),guestToken:localStorage.getItem('nwCustomerToken')||'',adminToken:sessionStorage.getItem('nwAdminToken')||''};}
 function endpoint(){return configJob??=new Promise((resolve,reject)=>{function done(){const u=new URL(window.NW_CONFIG.appScriptUrl);if(u.hostname!=='script.google.com'||u.protocol!=='https:')return reject(Error('서버 주소 오류'));resolve(u.href);}if(window.NW_CONFIG)return done();const s=document.createElement('script');s.src=new URL('site-config.js',base);s.onload=done;s.onerror=()=>reject(Error('서버 설정을 불러오지 못했습니다.'));document.head.append(s);});}
 let gameAdminToken='';
 async function call(action,params={}){const url=await endpoint();if(action==='contentStatus'||action==='socialConfig')return readStatus(url,params,action);return new Promise((resolve,reject)=>{
  const nonce=crypto.randomUUID(),payload=JSON.stringify({...credentials(),...params,action,nonce});let done=false,pollTimer,script,callback,frame,form;
  const cleanup=()=>{clearTimeout(timer);clearTimeout(pollTimer);script?.remove();if(callback)delete window[callback];window.removeEventListener('message',receive);frame?.remove();form?.remove();};
  const finish=r=>{if(done)return;done=true;cleanup();resolve(r);};
  function receive(e){const parentRelay=e.origin===location.origin&&e.source===window.parent;if(!parentRelay&&!/^https:\/\/([a-z0-9-]+\.)?googleusercontent\.com$/.test(e.origin)&&e.origin!=='https://script.google.com')return;if(e.data?.channel==='nw-content'&&e.data.nonce===nonce)finish(e.data.result);}
  function poll(){if(done)return;script?.remove();if(callback)delete window[callback];callback='nwReceipt_'+crypto.randomUUID().replace(/-/g,'');script=document.createElement('script');script.referrerPolicy='no-referrer';window[callback]=r=>{if(r.done)finish(r.result);else pollTimer=setTimeout(poll,1500);};script.onerror=()=>{pollTimer=setTimeout(poll,1500);};script.src=url+'?'+new URLSearchParams({action:'contentReceipt',nonce,callback,_:Date.now()});document.head.append(script);}
  function fallback(){if(done||form)return;frame=document.createElement('iframe');frame.name='nwContent'+nonce;frame.hidden=true;form=document.createElement('form');form.hidden=true;form.method='POST';form.action=url;form.target=frame.name;const input=document.createElement('input');input.name='payload';input.value=payload;form.append(input);document.body.append(frame,form);form.submit();}
  const timer=setTimeout(()=>{if(done)return;done=true;cleanup();reject(Error('응답이 지연됩니다. 같은 요청으로 다시 확인해주세요.'));},45000);
  window.addEventListener('message',receive);
  fallback();
  pollTimer=setTimeout(poll,1000);
 });}
 function readStatus(url,params,action='contentStatus'){return new Promise((resolve,reject)=>{const cb='nwContentRead_'+crypto.randomUUID().replace(/-/g,''),script=document.createElement('script');let done=false;const clean=()=>{clearTimeout(timer);script.remove();delete window[cb];};window[cb]=r=>{if(done)return;done=true;clean();resolve(r);};script.onerror=()=>{if(done)return;done=true;clean();reject(Error('회원 확인 서버에 연결하지 못했습니다.'));};const timer=setTimeout(()=>{if(done)return;done=true;clean();reject(Error('회원 확인 응답이 지연됩니다. 다시 확인해주세요.'));},30000);script.referrerPolicy='no-referrer';const query=action==='drawMemberAccess'?{...params,action,callback:cb,_:Date.now()}:action==='socialConfig'?{action,callback:cb,_:Date.now()}:{...credentials(),...params,adminToken:'',action,callback:cb,_:Date.now()};script.src=url+'?'+new URLSearchParams(query);document.head.append(script);});}
 let statusJob=null,statusScope='';
 async function status(){const scope=JSON.stringify([credentials(),gameAdminToken]);if(statusJob&&scope===statusScope)return statusJob;statusScope=scope;const job=(async()=>{lastStatus=await call('contentStatus',{adminToken:'',...(gameAdminToken?{gameAdminToken,guestToken:''}:{})});if(!lastStatus.ok&&gameAdminToken){gameAdminToken='';window.dispatchEvent(new Event('nw-game-mode'));}window.dispatchEvent(new Event('nw-content-status'));return lastStatus;})();statusJob=job;try{return await job;}finally{if(statusJob===job)statusJob=null;}}
 function courseKey(game,course){return game+':'+(course??(game==='marble'?String(Number(document.getElementById('map')?.value)||0):game==='factory'?'4':game==='pond'&&['90','120'].includes(document.getElementById('pondDuration')?.value)?document.getElementById('pondDuration').value:'default'));}
 async function drawAccess(){
  const {token,device,guestToken}=credentials();
  if(!token && guestToken)return status();
  const error='내 페이지에서 회원식별을 완료한 뒤 이용해주세요.';
  if(!token||!device)return {ok:false,error};
  const member=await readStatus(await endpoint(),{token,device},'drawMemberAccess');
  const current=credentials();
  if(current.token!==token||current.device!==device||!member?.ok||member.auth!==true||!member.memberId)return {ok:false,error};
  lastStatus={...member,kind:'member'};
  return lastStatus;
 }
 let starting=false;
 async function start(game,adminToken='',course=null){
  if(starting)return false;starting=true;
  try{
   const s=await drawAccess();
   if(!s.ok)throw Error(s.error);
   if(s.kind==='member')return true;
   if(s.kind!=='guest')throw Error('회원식별이 필요합니다.');
   course=courseKey(game,course).split(':')[1];
   const key='nwPendingRun:'+ [s.memberId,s.kind,game,course].join(':');
   let id=sessionStorage.getItem(key);
   if(!id){
    if(!await window.NWUI.confirm({title:'추첨 시작',message:s.customer.mode==='uses'?'이용권 1회를 사용할까요?':'추첨을 시작할까요?'}))return false;
    id=crypto.randomUUID();sessionStorage.setItem(key,id);
   }
   const r=await call('contentStart',{game,course,requestId:id,adminToken:''});
   if(!r.ok){sessionStorage.removeItem(key);throw Error(r.error);}sessionStorage.removeItem(key);window.dispatchEvent(new CustomEvent('nw-wallet-updated'));return true;
  }catch(e){alert(e.message);return false;}finally{starting=false;}
 }
 function rankingCredentials(){
  const {token,device,guestToken}=credentials();
  return {token,device,guestToken:gameAdminToken?'':guestToken,gameAdminToken};
 }
 window.NWContent={call,status,start,credentials,rankingCredentials,base,get account(){return lastStatus?.memberId||'unknown';},async access(){try{return await drawAccess();}catch(e){return {ok:false,error:e.message};}}};
 document.addEventListener('DOMContentLoaded',()=>{

  if(location.pathname.includes('/draw/')){const footer=document.createElement('div');footer.style.cssText='position:fixed;bottom:8px;right:12px;font-size:12px;z-index:30;color:#a9c8ba';call('contentStatus',{adminToken:''}).then(r=>{if(r.ok&&r.config?.contact){footer.textContent='이용 문의: '+r.config.contact;document.body.append(footer);}}).catch(()=>{});}
 });
})();


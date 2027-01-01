(()=>{
 'use strict';
 const $=id=>document.getElementById(id),box=$('manualApproval'),body=$('adminBody');
 const api=window.NWAuthDirect,query=$('maQuery'),results=$('maResults'),verified=$('maVerified'),issue=$('maIssue'),cancel=$('maCancel');
 let selected=null,busy=false,timer,epoch=0;
 const say=s=>$('maStatus').textContent=s;
 function hide(){
  clearTimeout(timer);$('maCode').textContent='';$('maSecret').hidden=true;
 }
 function refresh(){
  const live=selected?.state==='발급'&&selected.expiresMs>Date.now();
  $('maMember').hidden=!selected;
  if(selected){
   $('maName').textContent=selected.name+' · '+selected.id+' · 최초 입장 '+(selected.first||'미확인');
   $('maState').textContent=!selected.unique?'동일한 이름이나 회원ID가 있어 발급할 수 없습니다.':
    live?'미사용 · '+selected.expiresAt+'까지 (한국 시간)':selected.state==='발급'?'만료':selected.state?'최근 코드 · '+selected.state:'발급 이력 없음';
  }
  query.disabled=$('maFind').disabled=busy;
  for(const b of results.children)b.disabled=busy;
  verified.disabled=busy||!selected?.unique;
  issue.disabled=verified.disabled||!verified.checked;
  issue.textContent=live?'승인 및 코드 재발급':'수동 승인 및 코드 발급';
  cancel.hidden=!live;cancel.disabled=busy;
 }
 function reset(){
  epoch++;busy=false;hide();selected=null;verified.checked=false;results.replaceChildren();say('');refresh();
 }
 async function send(action,params,success){
  if(busy||body.hidden)return;
  const id=epoch;
  busy=true;refresh();say('확인 중…');
  try{
   const adminToken=sessionStorage.getItem('nwAdminToken');
   if(!adminToken)throw Error();
   for(const route of ['direct','form']){
    if(id!==epoch||body.hidden||sessionStorage.getItem('nwAdminToken')!==adminToken)return;
    if(route==='form')say('Google에 다른 방식으로 같은 요청을 확인 중입니다…');
    const r=await api.post(window.NW_CONFIG.appScriptUrl,action,{...params,adminToken},route,18000);
    if(id!==epoch||body.hidden||sessionStorage.getItem('nwAdminToken')!==adminToken)return;
    if(r.transport||r.retryable)continue;
    if(!r.ok){say(r.error||'회원 정보를 다시 확인해 주세요.');return;}
    success(r);return;
   }
   throw Error();
  }catch(_){if(id===epoch)say('처리 결과를 받지 못했습니다. 연결을 확인하고 다시 검색해 발급 상태를 확인하세요.');}
  finally{if(id===epoch){busy=false;refresh();}}
 }
 query.oninput=reset;
 $('maSearch').onsubmit=e=>{
  e.preventDefault();if(busy||!query.value.trim())return;
  reset();send('manualFind',{query:query.value.trim()},r=>{
   say(r.total?(r.total>20?'처음 20명만 표시합니다. 검색어를 더 입력하세요.':'본인 확인을 마친 회원을 선택하세요.'):'일치하는 재실 회원이 없습니다. 최신 집계와 닉네임을 확인하세요.');
   for(const m of r.members){
    const b=document.createElement('button');b.type='button';
    b.textContent=m.name+' · '+m.id+(m.first?' · '+m.first:'')+(m.unique?'':' · 중복');
    b.onclick=()=>{
     hide();selected=m;verified.checked=false;say('');
     for(const item of results.children)item.setAttribute('aria-pressed',String(item===b));
     refresh();
    };
    results.append(b);
   }
  });
 };
 verified.onchange=refresh;
 issue.onclick=async()=>{
  const m=selected;
  if(busy||!m?.unique||!verified.checked||!confirm(m.name+' ('+m.id+') 회원의 내 페이지 연결을 승인할까요? 이전 미사용 관리자 코드는 무효가 됩니다.'))return;
  hide();verified.checked=false;refresh();
  try{
   const raw='NA'+api.random(16).toUpperCase(),digest=await api.digest('NWMANUAL|'+raw);
   if(m!==selected||busy)return;
   await send('manualIssue',{id:m.id,name:m.name,version:m.version,verified:true,digest},r=>{
    Object.assign(m,r);
    $('maCode').textContent='NA-'+raw.slice(2).match(/.{4}/g).join('-');$('maSecret').hidden=false;
    say('발급했습니다. 단체 채팅방에 올리지 마세요.');
    timer=setTimeout(()=>{hide();refresh();say('코드 표시가 종료되었습니다. 다시 검색해 사용 여부를 확인하세요.');},Math.max(0,Math.min(600000,r.expiresMs-Date.now())));
   });
  }catch(_){say('코드를 만들 수 없습니다. 최신 브라우저에서 다시 시도해 주세요.');}
 };
 cancel.onclick=()=>{
  const m=selected;
  if(!m||busy||!confirm(m.name+' ('+m.id+') 회원의 미사용 코드를 취소할까요?'))return;
  hide();verified.checked=false;
  send('manualCancel',{id:m.id,version:m.version},()=>{m.state='취소';say('미사용 코드를 취소했습니다.');});
 };
 $('maCopy').onclick=async()=>{
  if(!$('maCode').textContent)return;
  try{await navigator.clipboard.writeText($('maCode').textContent);say('코드를 복사했습니다. 본인에게만 1대1로 전달하세요.');}catch(_){say('코드를 길게 눌러 복사하세요.');}
 };
 $('maShare').onclick=async()=>{
  try{await navigator.clipboard.writeText(new URL('profile.html?connect=1',location.href).href);say('입력 링크를 복사했습니다. 코드는 별도로 전달하세요.');}catch(_){say('연결 코드 입력 화면 링크를 길게 눌러 복사하세요.');}
 };
 $('maHide').onclick=()=>{hide();say('코드를 숨겼습니다. 발급 상태는 그대로 유지됩니다.');};
 window.addEventListener('pagehide',reset);
 new MutationObserver(()=>{if(body.hidden)reset();else if(location.hash==='#manualApproval')box.scrollIntoView();}).observe(body,{attributes:true,attributeFilter:['hidden']});
 reset();
})();

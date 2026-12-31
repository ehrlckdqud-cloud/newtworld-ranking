(()=>{
 const admin=document.getElementById('adminBody'),section=document.getElementById('rankingPeriod');
 const text=id=>section.querySelector('#'+id);
 const button=text('periodToggle'),refresh=text('periodReload'),message=text('periodMessage');
 let state=null,busy=false;
 function label(value){
  const [y,m]=value.split('-');
  return y+'년 '+Number(m)+'월';
 }
 function interval(start,end){return label(start)+(start===end?'':' ~ '+label(end));}
 function describe(r){
  text('periodNow').textContent=interval(r.start,r.month);
  text('periodNext').textContent=r.reserved?'연장 예약됨':'새 시즌 시작';
  text('periodNext').classList.toggle('extended',r.reserved);
  text('periodPlan').textContent=r.reserved
    ?label(r.next)+' 첫 집계부터 '+interval(r.start,r.next)+' 활동을 합산합니다.'
    :label(r.next)+' 첫 집계부터 '+label(r.next)+' 활동만 반영합니다.';
  button.textContent=r.reserved?'연장 예약 취소':label(r.next)+'까지 연장';
 }
 async function update(write=false){
  if(busy||write&&!state)return;
  const current=state;
  if(write&&!window.confirm(current.reserved?
    label(current.next)+'부터 새 시즌을 시작할까요? 현재 집계된 점수는 바뀌지 않습니다.':
    interval(current.start,current.next)+' 점수를 합산할까요? 다음 달 첫 집계 전까지 취소할 수 있습니다.'))return;
  busy=true;
  button.disabled=refresh.disabled=true;
  message.textContent=write?'저장하고 있습니다…':'최근 집계월을 확인하고 있습니다…';
  try{
   const payload=write?{month:current.month,start:current.start,next:current.next,
      reserved:current.reserved,enabled:!current.reserved}:{};
   const r=await NWContent.call(write?'contentEventScheduleSet':'contentEventSchedule',payload);
   if(!r?.ok||typeof r.reserved!=='boolean'||![r.start,r.month,r.next].every(s=>/^20\d\d-(0[1-9]|1[0-2])$/.test(s))
       ||r.start>r.month||r.month>=r.next)throw Error(r?.error||'집계월을 확인하지 못했습니다.');
   state=r;
   describe(r);
   button.disabled=false;
   message.textContent=write?(r.reserved?'한 달 연장을 예약했습니다.':'연장 예약을 취소했습니다.'):'';
  }catch(error){
   state=null;
   text('periodNow').textContent='확인 필요';
   text('periodNext').textContent='';text('periodPlan').textContent='';
   button.textContent='연장 설정';
   message.textContent=error.message+' 새로고침으로 예약 상태를 확인하세요.';
  }finally{busy=false;refresh.disabled=false;}
 }
 button.onclick=()=>update(true);
 refresh.onclick=()=>update();
 function open(){
  if(location.hash==='#rankingPeriod')section.scrollIntoView({block:'start'});
  update();
 }
 if(!admin.hidden){open();return;}
 const watcher=new MutationObserver(()=>{if(!admin.hidden){watcher.disconnect();open();}});
 watcher.observe(admin,{attributes:true,attributeFilter:['hidden']});
})();

(function(){let config,customers=[],members=[],selectedMembers=new Set(),pendingAdjustment=null,usageGeneration=0,usageMember=null;const status=document.getElementById('status'),form=document.getElementById('customer');
 async function load(){const r=await NWContent.call('contentAdminList',{guestToken:''});if(!r.ok)throw Error(r.error);config=r.config;customers=r.customers;members=(r.members||[]).slice().sort((a,b)=>b.balance-a.balance||a.name.localeCompare(b.name,'ko')||a.id.localeCompare(b.id));renderGemMembers();document.getElementById('adminBody').hidden=false;const f=document.getElementById('settings');for(const [k,v]of Object.entries({enabled:config.enabled,welcome:config.welcome,price:config.games.marble.price,public:config.games.marble.public,contact:config.contact}))f.elements[k].value=String(v);const prices=document.getElementById('coursePrices');prices.replaceChildren();const titles={coopCoin:'협동전 코인 1개',...r.arcadeTitles};
 for(const [id,title] of Object.entries(titles)){
  const label=document.createElement('label'),input=document.createElement('input');
  label.textContent=title+' (젬)';
  input.type='number';input.min='0';input.max='100000';input.step='1';input.required=true;
  input.dataset.arcadePrice=id;input.value=config.arcadePrices[id];
  label.append(input);prices.append(label);
 }
 renderAdjustMembers();
 const select=form.elements.id;select.replaceChildren(new Option('새 고객 등록',''));const body=document.getElementById('customers');body.replaceChildren();for(const c of customers){select.add(new Option(c.name+' · '+c.email,c.id));const tr=document.createElement('tr'),name=document.createElement('td'),license=document.createElement('td'),actions=document.createElement('td');name.textContent=c.name+' / '+c.email;license.textContent=c.suspended?'정지':c.mode==='days'?new Date(c.expires).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}):c.remaining+'회';for(const [label,op]of [['초대 링크','invite'],[c.suspended?'정지 해제':'이용 정지','suspend']]){const b=document.createElement('button');b.textContent=label;b.onclick=()=>mutate({operation:op,id:c.id,suspended:!c.suspended},b);actions.append(b);}tr.append(name,license,actions);body.append(tr);}}
 function matches(m,q){return (m.name+' '+m.id).toLocaleLowerCase('ko-KR').includes(q.trim().toLocaleLowerCase('ko-KR'));}
 function renderGemMembers(){const body=document.getElementById('gemMembers'),q=document.getElementById('gemSearch').value;body.replaceChildren();let rank=0,count=0;members.forEach((m,i)=>{if(i===0||m.balance!==members[i-1].balance)rank=i+1;if(!matches(m,q))return;count++;const tr=document.createElement('tr');for(const value of [rank+'위',Number(m.balance).toLocaleString()+'젬',m.name+' · '+m.id]){const td=document.createElement('td');td.textContent=value;tr.append(td);}const used=document.createElement('td'),button=document.createElement('button'),total=document.createElement('td');button.type='button';button.textContent=Number(m.used||0).toLocaleString()+'젬';button.setAttribute('aria-label',m.name+' 게임 이용 내역 보기');button.onclick=()=>openUsage(m);used.append(button);total.textContent=(Number(m.balance)+Number(m.used||0)).toLocaleString()+'젬';tr.append(used,total);body.append(tr);});document.getElementById('gemMembersCount').textContent='전체 '+members.length+'명 중 '+count+'명 · 현재 뉴트젬 많은 순';}
 function renderAdjustMembers(){const box=document.getElementById('adjustMembers'),q=document.getElementById('adjustSearch').value;box.replaceChildren();const visible=members.slice().sort((a,b)=>a.name.localeCompare(b.name,'ko')||a.id.localeCompare(b.id)).filter(m=>matches(m,q));for(const m of visible){const label=document.createElement('label'),input=document.createElement('input'),name=document.createElement('span');input.type='checkbox';input.checked=selectedMembers.has(m.id);input.disabled=!!pendingAdjustment;input.onchange=()=>{if(input.checked)selectedMembers.add(m.id);else selectedMembers.delete(m.id);showBalance();};name.textContent=m.name+' · '+m.id+' · '+Number(m.balance).toLocaleString()+'젬';label.append(input,name);box.append(label);}if(!visible.length)box.textContent='검색 결과가 없습니다.';showBalance();}
 async function openUsage(m){usageMember=m;const dialog=document.getElementById('usageDialog');if(!dialog.open)dialog.showModal();const generation=++usageGeneration;document.getElementById('usageTitle').textContent=m.name+' · 게임 이용 내역';const list=document.getElementById('usageList'),message=document.getElementById('usageStatus');list.replaceChildren();message.textContent='불러오는 중…';document.getElementById('usageRetry').hidden=true;try{const r=await NWContent.call('contentAdminList',{guestToken:'',historyAccount:'member:'+m.id});if(generation!==usageGeneration||!dialog.open)return;if(!r.ok)throw Error(r.error);const history=r.history||[];message.textContent=history.length?'최근 '+history.length+'건 (최대 50건)':'게임 이용 내역이 없습니다.';for(const h of history){const li=document.createElement('li');li.textContent=new Date(h.at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})+' · '+h.note+' · '+Number(h.amount).toLocaleString()+'젬';list.append(li);}}catch(e){if(generation!==usageGeneration||!dialog.open)return;message.textContent=e.message;document.getElementById('usageRetry').hidden=false;}}
 document.getElementById('gemSearch').oninput=renderGemMembers;document.getElementById('adjustSearch').oninput=renderAdjustMembers;document.getElementById('clearSelection').onclick=()=>{if(pendingAdjustment)return;selectedMembers.clear();renderAdjustMembers();};document.getElementById('usageClose').onclick=()=>document.getElementById('usageDialog').close();document.getElementById('usageDialog').addEventListener('close',()=>{usageGeneration++;document.getElementById('usageList').replaceChildren();});document.getElementById('usageRetry').onclick=()=>openUsage(usageMember);
 const recentDialog=document.getElementById('recentUsageDialog');
 const recentPager=document.getElementById('recentPager');
 let recentGeneration=0,recentSnapshot=null;
 function renderRecentPager(page,pages){
  recentPager.replaceChildren();
  if(pages<=1)return;
  function add(label,target,current=false){
   const button=document.createElement('button');
   button.type='button';button.textContent=label;
   button.disabled=current||target<1||target>pages;
   if(current)button.setAttribute('aria-current','page');
   button.onclick=()=>loadRecentPage(target);
   recentPager.append(button);
  }
  add('이전',page-1);
  const visible=[...new Set([1,page-1,page,page+1,pages])].filter(n=>n>=1&&n<=pages).sort((a,b)=>a-b);
  visible.forEach((n,i)=>{
   if(i&&n>visible[i-1]+1)recentPager.append(' … ');
   add(String(n),n,n===page);
  });
  add('다음',page+1);
 }
 async function loadRecentPage(page){
  const generation=++recentGeneration;
  const message=document.getElementById('recentStatus'),table=document.getElementById('recentTable');
  const body=document.getElementById('recentRows'),retry=document.getElementById('recentRetry');
  recentPager.replaceChildren();body.replaceChildren();table.hidden=true;retry.hidden=true;
  recentDialog.scrollTop=0;message.textContent='사용내역을 불러오는 중…';
  try{
   const r=await NWContent.call('contentAdminList',{guestToken:'',usagePage:page,snapshot:recentSnapshot});
   if(generation!==recentGeneration||!recentDialog.open)return;
   if(!r.ok||!Array.isArray(r.history)||!Number.isInteger(r.total))throw Error(r.error||'전체 사용내역을 불러올 수 없습니다.');
   recentSnapshot=r.snapshot;
   const pages=Math.ceil(r.total/50);
   message.textContent=r.total?'전체 '+r.total.toLocaleString('ko-KR')+'건 · '+page+' / '+pages+'페이지':'뉴트젬 사용내역이 없습니다.';
   for(const h of r.history){
    const row=document.createElement('tr');
    const member=h.name===h.memberId?h.memberId:h.name+' · '+h.memberId;
    for(const value of [member,new Date(h.at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}),h.place,Number(h.cost).toLocaleString('ko-KR')+'젬']){
     const cell=document.createElement('td');cell.textContent=value;row.append(cell);
    }
    body.append(row);
   }
   table.hidden=!r.history.length;renderRecentPager(page,pages);
  }catch(e){
   if(generation!==recentGeneration||!recentDialog.open)return;
   message.textContent=e.message;retry.hidden=false;retry.onclick=()=>loadRecentPage(page);
  }
 }
 document.getElementById('recentUsage').onclick=()=>{
  recentSnapshot=null;recentDialog.showModal();loadRecentPage(1);
 };
 document.getElementById('recentClose').onclick=()=>recentDialog.close();
 recentDialog.addEventListener('close',()=>{recentGeneration++;});
 async function mutate(data,button){button.disabled=true;const key=button.dataset.requestId||(button.dataset.requestId=crypto.randomUUID());try{const r=await NWContent.call('contentAdminSave',{...data,guestToken:'',requestId:key});if(!r.ok){delete button.dataset.requestId;throw Error(r.error);}delete button.dataset.requestId;await load();status.textContent=r.invite?'등록된 고객 이메일로 이 링크를 전달하세요:\n'+r.invite:r.replayed?'이미 처리된 요청입니다.':r.balance!=null?'처리 완료 · '+Number(r.before).toLocaleString()+'젬 → '+Number(r.balance).toLocaleString()+'젬':'저장했습니다.';}catch(e){status.textContent=e.message;}finally{button.disabled=false;}}
 document.getElementById('settings').onsubmit=e=>{e.preventDefault();const f=e.target;mutate({operation:'config',config:{...config,arcadePrices:Object.fromEntries([...f.querySelectorAll('[data-arcade-price]')].map(x=>[x.dataset.arcadePrice,Number(x.value)])),enabled:f.elements.enabled.value==='true',welcome:Number(f.elements.welcome.value),contact:f.elements.contact.value,games:{...config.games,marble:{price:Number(f.elements.price.value),public:f.elements.public.value==='true'}}}},f.querySelector('button'));};
 form.elements.id.onchange=()=>{const c=customers.find(x=>x.id===form.elements.id.value);form.elements.name.value=c?.name||'';form.elements.email.value=c?.email||'';form.elements.mode.value=c?.mode||'days';};
 form.onsubmit=e=>{e.preventDefault();const f=e.target;if(!confirm('입금을 확인했고 해당 이용권을 등록 또는 연장할까요?'))return;mutate({operation:'customer',id:f.elements.id.value,name:f.elements.name.value,email:f.elements.email.value,mode:f.elements.mode.value,quantity:Number(f.elements.quantity.value),games:['marble']},f.querySelector('button'));};
 function showBalance(){const chosen=members.filter(m=>selectedMembers.has(m.id));document.getElementById('adjustSelected').textContent='선택 '+chosen.length+'명'+(chosen.length?' · '+chosen.map(m=>m.name).join(', '):'');document.getElementById('memberBalance').textContent=chosen.length===1?'현재 뉴트젬: '+Number(chosen[0].balance).toLocaleString()+'젬':'';}
 const adjustmentForm=document.getElementById('adjust');
 adjustmentForm.querySelector('legend').textContent='회원 뉴트젬 정정 / 협동전 코인 지급';
 adjustmentForm.elements.direction.add(new Option('협동전 코인 지급 (+)','coins'));
 adjustmentForm.elements.direction.onchange=()=>{
   const coins=adjustmentForm.elements.direction.value==='coins';
   const reasonLabel=adjustmentForm.elements.reason.parentElement.firstChild;
   reasonLabel.textContent=coins?'코인 지급 사유':'사유 (해당 회원의 이용 내역에 표시됩니다)';
   document.getElementById('adjustSubmit').textContent=coins?'선택 회원에게 코인 지급':'선택 회원 지급 / 회수';
 };
 async function grantCoins(request){
   const response=await fetch('https://newtworld-ms3-coop-5p.ehrlckdqud.chatgpt.site/api/admin-coins',{
     method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',
     body:JSON.stringify({...request,adminToken:sessionStorage.getItem('nwAdminToken')||''})
   });
   return response.json();
 }
 document.getElementById('adjust').onsubmit=async e=>{e.preventDefault();const f=e.target,button=document.getElementById('adjustSubmit');if(button.disabled)return;
 if(!pendingAdjustment){const coins=f.elements.direction.value==='coins',unit=coins?'코인':'젬',accounts=[...selectedMembers].sort().map(id=>coins?id:'member:'+id),amount=(coins?1:Number(f.elements.direction.value))*Number(f.elements.amount.value),reason=f.elements.reason.value.trim();if(!accounts.length){status.textContent='회원을 선택해주세요.';return;}if(!confirm(accounts.length+'명에게 각각 '+amount.toLocaleString() +unit+' (합계 '+(amount*accounts.length).toLocaleString()+unit+')을 적용할까요?'))return;pendingAdjustment={operation:coins?'grantCoins':'adjustMany',accounts,amount,reason,requestId:crypto.randomUUID()};}
 button.disabled=true;for(const input of f.querySelectorAll('input,select'))input.disabled=true;renderAdjustMembers();
 try{const r=pendingAdjustment.operation==='grantCoins'?await grantCoins(pendingAdjustment):await NWContent.call('contentAdminSave',{...pendingAdjustment,guestToken:''});if(!r.ok){if(r.unchanged){pendingAdjustment=null;adjustmentForm.elements.direction.onchange();}throw Error(r.error||'처리 결과를 확인하지 못했습니다.');}const count=pendingAdjustment.accounts.length;pendingAdjustment=null;adjustmentForm.elements.direction.onchange();status.textContent=count+'명 처리 완료'+(r.replayed?' (중복 없이 확인)':'');try{await load();}catch(e){status.textContent+=' · 목록 갱신 실패: '+e.message;}}
 catch(e){status.textContent=e.message+(pendingAdjustment?' 입력한 요청을 유지했습니다. 같은 요청 재확인을 눌러주세요.':'');if(pendingAdjustment)button.textContent='같은 요청 재확인';}
 finally{button.disabled=false;for(const input of f.querySelectorAll('input,select'))input.disabled=!!pendingAdjustment;renderAdjustMembers();}
 };
 NWAdminAccess.initialize({load,status,body:document.getElementById('adminBody'),retry:document.getElementById('adminRetry')});
})();

const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8');
const c={OPERATOR_ROLES:{}};
vm.runInNewContext(html.slice(html.indexOf('function num('),html.indexOf('function setStatus(')),c);
const head=['회원ID','현재닉네임','채팅','시즌총점','누적점수','전월누적점수','행사이월점수','행사집계기간'];
const period='2026-12~2027-01';
const rows=c.sheetRowsToData([head,['a','A',100,100,100,0,0,period],['b','B',2,302,802,800,300,period],['c','C',9,'','',30,10,period]]);
assert.equal(rows[0].memberId,'b');assert.equal(rows[0].eventCarry,300);assert.equal(rows[0].seasonTotal,302);
assert.equal(rows[0].eventPeriod,period);assert.equal(rows[2].lifetimeTotal,39);assert.equal(rows[2].seasonTotal,19);
const nodes={},node=id=>nodes[id]??={classList:{toggle(){}},querySelector:s=>node(s.slice(1))};
const record={ok:true,month:'2026-12',start:'2026-12',next:'2027-01',reserved:false};
let calls=0,confirm=true,fail=false;
vm.runInNewContext(fs.readFileSync('assets/ranking-period.js','utf8'),{location:{hash:''},document:{getElementById:node},
 window:{confirm:()=>confirm},NWContent:{async call(action,p){
  if(fail)throw Error('변경됨');
  if(action==='contentEventScheduleSet'){
   assert.equal(p.reserved,record.reserved);assert.equal(p.next,record.next);assert.equal(p.enabled,!p.reserved);
   calls++;record.reserved=p.enabled;
  }else assert.equal(action,'contentEventSchedule');
  return {...record};
 }}});
(async()=>{
 await new Promise(resolve=>setImmediate(resolve));
 const button=node('periodToggle');
 assert.match(button.textContent,/2027년 1월까지 연장/);
 confirm=false;await button.onclick();assert.equal(calls,0);
 confirm=true;await button.onclick();assert.equal(calls,1);assert.equal(node('periodNext').textContent,'연장 예약됨');
 await button.onclick();assert.equal(record.reserved,false);
 fail=true;await button.onclick();assert.equal(button.disabled,true);
 fail=false;await node('periodReload').onclick();assert.equal(button.disabled,false);
 console.log('PASS extended ranking, lifetime fallback, schedule, cancellation and stale state');
})().catch(e=>{console.error(e);process.exitCode=1;});
const el=id=>nodes[id]??={};
const view={DATA:rows,gradedOnly:false,window:{NWMemberVerificationHTML:()=>''},
 document:{getElementById:el,querySelector:el},isStaff:()=>false,fmt:String,staffStar:()=>'',memberBadge:()=>'',
 badgeIndexFor:()=>0,rankMovementBadge:()=>'',rankingAvatarSlot:()=>'',lifetimeCountsText:()=>''};
el('q').value='';el('limit').value='all';el('scoreBasis').value='season';
vm.runInNewContext(html.slice(html.indexOf('function rankingPeriodLabel('),html.indexOf('function renderAll(){renderBadgeLadder')),view);
view.renderRanking();
assert.equal(el('nwRankingTitle').textContent,'📊 이벤트 합산 순위');
assert.match(el('eventPeriodNote').textContent,/2026년 12월 ~ 2027년 1월/);
assert.equal(el('leader').textContent,'B · 302점');
assert.match(el('tb').innerHTML,/이월 300점/);
assert.match(el('cards').innerHTML,/이벤트 합산 302점 · 이월 300점 포함/);
view.DATA=c.sheetRowsToData([head,['a','A',7,7,107,100,0,'']]);view.renderRanking();
assert.equal(el('eventPeriodNote').hidden,true);
assert.doesNotMatch(el('tb').innerHTML,/이월/);
assert.match(el('cards').innerHTML,/월간 7점/);
console.log('PASS extended header, leader, desktop and mobile results, reset');

(()=>{
 'use strict';
 const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
 const random=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
 const digest=async text=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))));
 const fail=transport=>({ok:false,transport});
 function formPost(url,request,ms){
  return new Promise(resolve=>{
   const nonce=random(16),frame=document.createElement('iframe'),form=document.createElement('form');
   frame.name='nwAuth'+nonce;frame.hidden=form.hidden=true;
   form.method='POST';form.action=url;form.target=frame.name;form.acceptCharset='UTF-8';
   const input=document.createElement('input');input.type='hidden';input.name='payload';
   input.value=JSON.stringify({...request,frameNonce:nonce});form.append(input);
   let source,origin;
   function finish(d){
    clearTimeout(timer);window.removeEventListener('message',receive);
    form.remove();frame.remove();resolve(d);
   }
   function receive(e){
    if(!/^https:\/\/(script\.google\.com|[a-z0-9-]+\.googleusercontent\.com)$/.test(e.origin)||e.data?.nonce!==nonce||!e.source)return;
    if(e.data.channel==='nw-auth-ready'){
     // HtmlService runs in a sandbox inside the form response iframe.
     let w=e.source;
     try{for(let i=0;i<6&&w&&w!==frame.contentWindow;i++)w=w.parent;}catch(_){return;}
     if(!w||w!==frame.contentWindow)return;
     source=e.source;origin=e.origin;
     source.postMessage({channel:'nw-auth-read',nonce},origin);
    }else if(e.source===source&&e.origin===origin&&e.data.channel==='nw-auth-reply'){
     const d=e.data.result;
     finish(typeof d?.ok==='boolean'?d:fail('invalid_response'));
    }
   }
   const timer=setTimeout(()=>finish(fail('timeout')),ms);
   window.addEventListener('message',receive);
   try{document.body.append(frame,form);form.submit();form.remove();}catch(_){finish(fail('network'));}
  });
 }
 async function post(url,action,params,route='direct',ms=19000){
  if(!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url||''))return fail('config');
  if(navigator.onLine===false)return fail('offline');
  const request={...params,action,nwAuth:2,route};
  if(route==='form')return formPost(url,request,ms);
  const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),ms);
  try{
   const res=await fetch(url,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',
    signal:abort.signal,body:new URLSearchParams({payload:JSON.stringify(request)})});
   if(!res.ok)return fail(res.status===429?'rate':'upstream');
   let d;
   try{d=await res.json();}catch(_){return fail(abort.signal.aborted?'timeout':'invalid_response');}
   return typeof d?.ok==='boolean'?d:fail('invalid_response');
  }catch(_){return fail(abort.signal.aborted?'timeout':navigator.onLine===false?'offline':'network');}
  finally{clearTimeout(timer);}
 }
 window.NWAuthDirect=Object.freeze({random,digest,post});
})();

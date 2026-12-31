/* Server-gated one-time guest visit. This script is injected into guest HTML only. */
(function(){
'use strict';
const script=document.currentScript;
if(!script||window.self!==window.top)return;
const initial=Number(script.dataset.guestRemaining);
if(!Number.isFinite(initial)||initial<0||initial>1800)return;
let deadlineWall=Date.now()+initial*1000,deadlineMono=performance.now()+initial*1000,ended=false,checking=false,interval=null,poll=null;
const remaining=()=>Math.max(0,Math.ceil(Math.min(deadlineWall-Date.now(),deadlineMono-performance.now())/1000));
const current=()=>location.pathname+location.search+location.hash;
const destination='/account?guest=ended&next='+encodeURIComponent(current());
const style=document.createElement('style');
style.textContent='.wii-guest-bar{box-sizing:border-box;display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:8px 14px;padding:7px 12px;background:#e5f5ed;border-bottom:1px solid #badbcf;color:#143e37;font:600 13px/1.35 system-ui,sans-serif}.wii-guest-bar a,.wii-guest-bar button{font:650 12px/1.35 system-ui,sans-serif;color:#164b40;min-height:30px;border:1px solid #9ecabd;border-radius:6px;padding:5px 10px;background:#fff;text-decoration:none;cursor:pointer}.wii-guest-bar a{display:inline-flex;align-items:center;background:#075448;color:white}.wii-guest-timer{font-variant-numeric:tabular-nums;white-space:nowrap}.wii-guest-bar[data-warning]{background:#fff3dc;border-color:#e8cb9f}.wii-guest-bar .wii-guest-message{font-size:12px;font-weight:500}.wii-guest-lock{position:fixed;z-index:2147483647;inset:0;background:#f5faf7;color:#143e37;padding:24px;display:grid;place-content:center;text-align:center;font:16px/1.5 system-ui,sans-serif}.wii-guest-lock a{display:block;margin:12px auto;background:#075448;border-radius:8px;color:white;padding:12px 20px;text-decoration:none;font-weight:650}';
document.head.append(style);
const bar=document.createElement('div');bar.className='wii-guest-bar';bar.setAttribute('aria-label','Guest access');
const timer=document.createElement('span');timer.className='wii-guest-timer';timer.setAttribute('aria-live','off');
const msg=document.createElement('span');msg.className='wii-guest-message';msg.setAttribute('role','status');
const sign=document.createElement('a');sign.href='/account?next='+encodeURIComponent(current());sign.textContent='Sign in';
const end=document.createElement('button');end.type='button';end.textContent='End guest session';
bar.append(timer,msg,sign,end);
const nav=document.querySelector('body > nav');if(nav)nav.after(bar);else document.body.prepend(bar);
function stopTimers(){clearInterval(interval);clearInterval(poll);}
function finish(){
 if(ended)return;ended=true;stopTimers();
 // Lock the old document immediately, even if an existing unsaved-work warning
 // prevents the browser from completing the redirect. No more protected requests
 // are permitted by the server once the session expires or is ended.
 const lock=document.createElement('div');lock.className='wii-guest-lock';lock.setAttribute('role','alert');
 const heading=document.createElement('h2');heading.textContent='Your guest access has ended';
 const text=document.createElement('p');text.textContent='Sign in or create an account to continue exploring Women In IT.';
 const a=document.createElement('a');a.href=destination;a.textContent='Continue to sign in';lock.append(heading,text,a);
 for(const node of Array.from(document.body.children))if(node!==lock){node.inert=true;node.hidden=true;}
 document.body.append(lock);a.focus();
 location.replace(destination);
}
function update(){
 if(ended)return;
 const left=remaining();timer.textContent='Guest access · '+String(Math.floor(left/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0')+' remaining';
 if(left<=0){finish();return;}
 if(left<=300&&!bar.hasAttribute('data-warning')){bar.setAttribute('data-warning','');msg.textContent='Guest access ends soon. Finish your task and save any recordings.';}
}
async function check(){
 if(ended||checking)return;checking=true;
 try{
  const r=await fetch('/auth/status',{credentials:'same-origin',cache:'no-store'});if(!r.ok)return;
  const d=await r.json();
  if(d.signedIn===true){ended=true;stopTimers();bar.remove();location.reload();return;}
  if(d.guestActive!==true){finish();return;}
  if(Number.isFinite(d.guestRemainingSeconds)){
   const ms=Math.max(0,Math.min(1800,d.guestRemainingSeconds))*1000;
   deadlineWall=Math.min(deadlineWall,Date.now()+ms);
   deadlineMono=Math.min(deadlineMono,performance.now()+ms);
   update();
  }
 }catch{/* The local countdown remains active if connection is interrupted. */}
 finally{checking=false;}
}
end.addEventListener('click',async()=>{
 if(ended||end.disabled)return;
 if(!confirm('End your guest visit? Guest access cannot be restarted in this browser.'))return;
 end.disabled=true;
 try{
  const r=await fetch('/auth/guest/end',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:'{}'});
  if(!r.ok)throw Error();finish();
 }catch{end.disabled=false;msg.textContent='Could not end the session. Try again; the original expiry time is unchanged.';}
});
window.addEventListener('pageshow',()=>{update();check();});
window.addEventListener('focus',()=>{update();check();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){update();check();}});
interval=setInterval(update,250);poll=setInterval(check,30000);update();check();
})();

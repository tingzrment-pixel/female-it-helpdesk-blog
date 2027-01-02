'use strict';
(()=>{
const $=id=>document.getElementById(id),status=$('auth-status'),forms=$('auth-forms');
const requested=new URLSearchParams(location.search).get('next');
// When the access gate redirects an expired page, browsers may retain its fragment.
// Only carry it forward for an explicitly requested destination.
const next=requested?(requested.includes('#')?requested:requested+location.hash):'/';
const stages=['login-form','signup-form','verification-stage','signin-failed','reset-stage'];
const message=s=>{status.textContent=s;status.hidden=!s;};
let busy=false, attemptedEmail='';
function clearPasswords(){for(const field of document.querySelectorAll('.account-panel input[type="password"]'))field.value='';}
function show(stage,focus){clearPasswords();for(const id of stages)$(id).hidden=id!==stage;message('');if(focus)focus.focus();}
function login(email=attemptedEmail){const f=$('login-form');f.elements.email.value=email;const field=$('complete-profile');field.hidden=true;field.disabled=true;$('login-submit').textContent='Sign in';show('login-form',f.elements.email);}
function signup(email=attemptedEmail){const f=$('signup-form');f.reset();f.elements.email.value=email;show('signup-form',f.elements.email);}
function verification(email,registered,requested=true){attemptedEmail=email;$('verification-title').textContent=registered?'Account successfully registered':'Verify your email';
$('verification-copy').textContent=registered?(requested?'Your account was created. Check your inbox (including Spam or Junk) for the verification link before signing in.':'Your account was created, but the verification email could not be requested. Use Resend verification email to try again. (Check Spam or Junk first.)'):'Your email has not been verified. Check your inbox (including Spam or Junk), or request another verification email.';
$('resend-form').hidden=true;$('resend-toggle').hidden=false;$('resend-form').elements.email.value=email;show('verification-stage',$('verification-title'));}
function failed(email){attemptedEmail=email;$('attempt-email').textContent=email;show('signin-failed',$('failed-title'));}
function reset(){const f=$('reset-form');f.elements.email.value=attemptedEmail;show('reset-stage',$('reset-title'));}
function data(form){const d=new FormData(form);return {email:d.get('email')||'',password:d.get('password')||'',full_name:d.get('full_name')||'',job_title:d.get('job_title')||'',country:d.get('country')||'',consent:d.has('consent'),next};}
async function post(path,body){if(busy)return;busy=true;const buttons=[...document.querySelectorAll('.account-panel button')];buttons.forEach(b=>b.disabled=true);try{
  const r=await fetch('/auth/'+path,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const d=await r.json();
  if(r.ok&&path==='guest/start'){clearPasswords();location.assign(d.next||'/');return;}
  if(path==='guest/start'&&d.guestUsed===true){$('guest-access-panel').hidden=true;$('guest-ended').hidden=false;}
  if(r.ok&&path==='signin'){clearPasswords();location.assign(d.next||'/');return;}
  if(r.ok&&path==='signup'){const email=body.email;$('signup-form').reset();verification(email,true,d.verificationRequested!==false);return;}
  if(r.ok&&path==='logout'){clearPasswords();location.assign('/');return;}
  if(path==='signin'&&d.code==='VERIFY_EMAIL'){verification(body.email,false);return;}
  if(path==='signin'&&d.code==='PROFILE_REQUIRED'){attemptedEmail=body.email;clearPasswords();const field=$('complete-profile');field.hidden=false;field.disabled=false;$('login-submit').textContent='Complete registration';message('Your sign-in was verified, but your learning profile is incomplete. Complete the fields below and re-enter your password.');$('login-form').elements.password.focus();return;}
  if(path==='signin'&&r.status===401){failed(body.email);return;}
  if(path==='signup'&&r.status===409){attemptedEmail=body.email;failed(body.email);return;}
  if(path==='resend'&&r.ok){$('resend-form').hidden=true;$('resend-toggle').hidden=false;clearPasswords();}
  message(d.message||'Unable to complete request.');
  clearPasswords();
}catch{clearPasswords();message('Account service unavailable. Please try again later.');}finally{busy=false;buttons.forEach(b=>b.disabled=false);}}
$('guest-start').addEventListener('click',()=>post('guest/start',{next}));
$('login-tab').addEventListener('click',()=>login($('signup-form').elements.email.value||attemptedEmail));
$('signup-tab').addEventListener('click',()=>signup($('login-form').elements.email.value||attemptedEmail));
$('login-form').addEventListener('submit',e=>{e.preventDefault();const d=data(e.currentTarget);attemptedEmail=d.email;post('signin',d);});
$('signup-form').addEventListener('submit',e=>{e.preventDefault();const d=data(e.currentTarget);attemptedEmail=d.email;post('signup',d);});
$('verify-back').addEventListener('click',()=>login());
$('resend-toggle').addEventListener('click',()=>{$('resend-form').hidden=false;$('resend-toggle').hidden=true;$('resend-form').elements.email.value=attemptedEmail;$('resend-form').elements.password.focus();message('');});
$('resend-cancel').addEventListener('click',()=>{$('resend-form').hidden=true;$('resend-toggle').hidden=false;clearPasswords();message('');$('resend-toggle').focus();});
$('resend-form').addEventListener('submit',e=>{e.preventDefault();post('resend',data(e.currentTarget));});
$('retry-login').addEventListener('click',()=>login());
$('failed-create').addEventListener('click',()=>signup());
$('reset').addEventListener('click',reset);
$('reset-back').addEventListener('click',()=>login($('reset-form').elements.email.value||attemptedEmail));
$('reset-form').addEventListener('submit',e=>{e.preventDefault();post('reset',{email:e.currentTarget.elements.email.value});});

let guestRefreshTimer=null;
function renderGuestControls(d){
 clearTimeout(guestRefreshTimer);
 $('guest-access-panel').hidden=d.guestAvailable!==true;
 $('guest-running-panel').hidden=d.guestActive!==true;
 $('guest-ended').hidden=d.signedIn||!d.guestUsed||d.guestActive===true;
 if(d.guestActive&&Number.isFinite(d.guestRemainingSeconds))guestRefreshTimer=setTimeout(refreshGuestControls,Math.max(250,d.guestRemainingSeconds*1000+250));
}
async function refreshGuestControls(){
 try{const r=await fetch('/auth/status',{credentials:'same-origin',cache:'no-store'});if(r.ok)renderGuestControls(await r.json());}
 catch{/* Do not grant guest entry on network error; the server decides eligibility. */ $('guest-access-panel').hidden=true;$('guest-running-panel').hidden=true;}
}
window.addEventListener('focus',refreshGuestControls);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshGuestControls();});
fetch('/auth/status',{credentials:'same-origin',cache:'no-store'}).then(async r=>{if(!r.ok)throw Error();return r.json();}).then(d=>{forms.hidden=d.signedIn;$('signed-in').hidden=!d.signedIn;renderGuestControls(d);if(d.signedIn){$('account-heading').textContent='My Account';document.title='My Account | Women in IT Support';window.WiiProfile?.loadAccount();}message('');}).catch(()=>message('Account service is not available. Please try again later.'));
})();

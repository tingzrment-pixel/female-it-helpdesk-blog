'use strict';
(()=>{
const $=id=>document.getElementById(id),status=$('auth-status'),forms=$('auth-forms');
const next=new URLSearchParams(location.search).get('next')||'/';
const message=s=>{status.textContent=s;};
let busy=false;
function tab(signup){$('login-form').hidden=signup;$('signup-form').hidden=!signup;$('login-tab').setAttribute('aria-pressed',String(!signup));$('signup-tab').setAttribute('aria-pressed',String(signup));}
function data(form){const d=new FormData(form);return {email:d.get('email')||'',password:d.get('password')||'',job_title:d.get('job_title')||'',country:d.get('country')||'',consent:d.has('consent'),next};}
async function post(path,body){if(busy)return;busy=true;const buttons=[...document.querySelectorAll('.account-panel button')];buttons.forEach(b=>b.disabled=true);try{const r=await fetch('/auth/'+path,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const d=await r.json();message(d.message||'Unable to complete request.');if(r.ok&&path==='signin'){location.assign(d.next||'/');return;}if(r.ok&&path==='signup'){ $('signup-form').reset();tab(false); }if(r.ok&&path==='logout')location.assign('/');if(d.code==='PROFILE_REQUIRED'){const field=$('complete-profile');field.hidden=false;field.disabled=false;} }catch{message('Account service unavailable. Please try again later.');}finally{busy=false;buttons.forEach(b=>b.disabled=false);}}
$('login-tab').addEventListener('click',()=>tab(false));$('signup-tab').addEventListener('click',()=>tab(true));
$('login-form').addEventListener('submit',e=>{e.preventDefault();post('signin',data(e.currentTarget));});
$('signup-form').addEventListener('submit',e=>{e.preventDefault();post('signup',data(e.currentTarget));});
$('resend').addEventListener('click',()=>{const d=data($('login-form'));if(!d.email||!d.password){message('Enter your email and password to resend verification.');return;}post('resend',d);});
$('reset').addEventListener('click',()=>{const email=$('login-form').elements.email;if(!email.value||!email.checkValidity()){message('Enter your email address for password recovery.');email.focus();return;}post('reset',{email:email.value});});
$('logout').addEventListener('click',()=>post('logout',{}));
fetch('/auth/status',{credentials:'same-origin',cache:'no-store'}).then(async r=>{if(!r.ok)throw Error();return r.json();}).then(d=>{forms.hidden=d.signedIn;$('signed-in').hidden=!d.signedIn;message(d.signedIn?'Account access is active.':'Sign in or create an account to access the learning tools.');}).catch(()=>message('Account service is not available. Please try again later.'));
})();

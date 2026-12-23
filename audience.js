(()=>{
if(location.hostname!=='womeninitsupport.pages.dev')return
const post=(path,obj)=>fetch('/counts/'+path,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',referrerPolicy:'origin',redirect:'error',keepalive:true,body:JSON.stringify(obj)})
const page=location.pathname.replace(/(\/index)?\.html$/,'').replace(/\/$/,'')||'/'
function count(){
 if(navigator.globalPrivacyControl||navigator.doNotTrack==='1')return
 const host=document.referrer?new URL(document.referrer).hostname:''
 const referrals={'linkedin.com':'LinkedIn','lnkd.in':'LinkedIn','facebook.com':'Facebook','fb.com':'Facebook','instagram.com':'Instagram','youtube.com':'YouTube','tiktok.com':'TikTok','google.com':'Google','google.ca':'Google','bing.com':'Bing','chatgpt.com':'ChatGPT','reddit.com':'Reddit'}
 const domain=Object.keys(referrals).find(k=>host===k||host.endsWith('.'+k))
 const reload=performance.getEntriesByType('navigation')[0]?.type==='reload'
 const source=host===location.hostname||reload?'Internal':!host?'Direct or unknown':referrals[domain]||'Other sites'
 post('view',{page,source}).catch(()=>{})
}
if(document.prerendering)document.addEventListener('prerenderingchange',count,{once:true})
else count()
if(!['/tools','/learning','/reference'].includes(page))return
const key='wii-poll-1'
try{if(localStorage.getItem(key))return}catch{}
const host=document.createElement('div')
const root=host.attachShadow({mode:'open'})
root.innerHTML=`<style>
:host{display:block;width:min(92%,1100px);margin:24px auto;font:15px/1.45 "Segoe UI",sans-serif;color:#213738}
form{display:flex;align-items:center;gap:10px;flex-wrap:wrap;background:#eaf5ef;padding:18px 22px;border:1px solid #b5d6ce;border-radius:16px}
div{flex:1 1 285px}label{display:block;font-weight:700;font-size:18px}small{display:block;color:#44615f;font-size:13px;margin-top:4px}
button,select{font:inherit;padding:10px 14px;min-height:44px;border-radius:9px;border:1px solid #95bdb4;color:#164843;background:white;cursor:pointer;max-width:100%}
button{font-weight:650}button[type=submit]{background:#106e62;color:white}button:hover{box-shadow:0 0 0 2px #005148}button:disabled{opacity:.6}
p{margin:0;flex-basis:100%}p:empty{display:none}@media(max-width:570px){select{width:100%;font-size:16px}button{flex:1}}
</style><form><div><label for="role">Which category best describes you?</label>
<small>Optional anonymous survey · We use category totals to plan lessons and advertising. We store no names or contact details with answers.</small></div>
<select id="role" required><option value="">Choose a category</option>
<option value="desk">IT helpdesk technician</option><option value="network">Network administrator</option><option value="student">IT student</option><option value="career">Career changer</option><option value="manager">IT manager</option><option value="recruiter">Recruiter</option><option value="other">Other</option></select>
<button type="submit">Submit</button><button type="button">Skip</button><p role="status"></p></form>`
const main=document.querySelector('main')
const anchor=page==='/'?document.querySelector('#helpdesk-roadmap'):null
if(anchor)anchor.before(host);else main.after(host)
const form=root.querySelector('form'),msg=root.querySelector('p'),role=root.querySelector('select')
const remember=()=>{try{localStorage.setItem(key,'closed')}catch{}}
root.querySelector('[type=button]').onclick=()=>{remember();host.remove()}
form.onsubmit=async e=>{
 e.preventDefault()
 if(role.disabled||!role.value)return
 try{if(localStorage.getItem(key)){host.remove();return}}catch{}
 const controls=form.querySelectorAll('button,select')
 controls.forEach(c=>c.disabled=true)
 msg.textContent='Sending…'
 try{
 const res=await post('role',{role:role.value})
 if(res.status!==204)throw Error()
 remember();form.replaceChildren(msg);msg.textContent='Thank you for helping us plan future lessons.'
 }catch{controls.forEach(c=>c.disabled=false);msg.textContent='We couldn’t confirm your answer. Try again or skip.'}
}
})()

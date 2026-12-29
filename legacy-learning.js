(()=>{
const lessons=[
 {name:'Helpdesk fundamentals',title:'Prioritize your first ticket',guide:'001',read:'Triage a new incident',
 intro:'A payroll clerk calls five minutes before payday processing. The team can’t sign in. Before assigning a priority, ask who is affected and whether anyone can still run payroll. Those answers tell you the impact and urgency.',
 exercise:'Create a fictional ticket for a payroll sign-in failure. Select “Team or department” and “Work blocked”. Note the priority, then change the urgency to “Workaround available” and compare.'},
 {name:'Desktop support',title:'Find the fault at a workstation',guide:'032',read:'Second monitor not detected',
 intro:'A new monitor went blank after a desk move. The laptop screen still works. Change one thing at a time so you can explain which test restored the picture.',
 exercise:'Log a Hardware ticket for a blank monitor. In the description, record the original symptom, the result with a known working cable and how you would confirm the fix with the employee.'},
 {name:'System administration',title:'Give a teammate access',guide:'008',read:'Shared folder access denied',
 intro:'Maya needs to read a shared document. Creating her account establishes who she is. Folder permissions decide what she can do. Test both from her workstation.',
 exercise:'In the Server Practice Environment, create Maya on DC01 and grant read access to TeamDocs on SRV01. Join PC01 to LAB.TEST, sign in as Maya and open TeamDocs. On LIN01, run “ping srv01”.'},
 {name:'Cloud & cybersecurity',title:'Recognize a suspicious sign-in',guide:'036',read:'Unexpected MFA prompts',
 intro:'An employee reports repeated cloud sign-in requests during lunch. They did not start a sign-in. An unexpected approval request deserves attention even when the employee still has access.',
 exercise:'Write a fictional incident ticket for three unexpected prompts. Record the time, affected service, whether a request was approved and the escalation owner. Leave passwords and codes out of the ticket.'}
]
const $=id=>document.getElementById(id),key='wii.learning.v1'
let state={},pending={},i=0
function unavailable(){$('save').textContent='Storage unavailable. Progress lasts until you leave this page.'}
function readProgress(){try{const saved=JSON.parse(localStorage.getItem(key)||'{}');return {...(saved&&typeof saved==='object'&&!Array.isArray(saved)?saved:{}),...pending}}catch{unavailable();return {...state,...pending}}}
state=readProgress();
function saveField(id,value){
 pending[id]=value;state=readProgress();
 try{localStorage.setItem(key,JSON.stringify(state));pending={}}catch{unavailable()}
 syncProgress(false)
}
const cases=Array.from(document.querySelectorAll('[data-case]'))
function tally(){
 $('studied').textContent=cases.filter(b=>b.checked).length+' of 12 cases practiced · Optional study'
}
cases.forEach(b=>{
 const id='case'+b.dataset.case
 b.checked=!!state[id]
 b.onchange=()=>saveField(id,b.checked)
})
tally()
const complete=n=>!!state['task'+n]
const links=lessons.map((l,n)=>{
 const a=document.createElement('a')
 a.href='#stage-'+(n+1)
 a.innerHTML='<span class="number"></span><span>'+l.name+'<small></small></span>'
 $('stages').append(a)
 return a
})
function update(){
 const total=links.filter((_,n)=>complete(n)).length
 $('count').textContent=total+' of 4 stages complete'
 $('fill').style.width=total*25+'%'
 links.forEach((a,n)=>{
  const done=complete(n)
  if(i===n)a.setAttribute('aria-current','step')
  else a.removeAttribute('aria-current')
  a.classList.toggle('done',!!done)
  a.firstChild.textContent=done?'✓':'0'+(n+1)
  a.querySelector('small').textContent=done?'Complete':'Start stage'
 })
 $('next').hidden=!complete(i)
 const next=[1,2,3].map(k=>(k+i)%4).find(n=>!complete(n))
 $('next').textContent=next==null?'Explore more practice →':'Continue to '+lessons[next].name+' →'
 $('next').onclick=()=>{location.href=next==null?'practice.html':'#stage-'+(next+1)}
}
function filterTools(){
 const selected=$('symptom').value
 let count=0
 document.querySelectorAll('#desktop [data-issue]').forEach(tool=>{
  tool.hidden=!!selected&&tool.dataset.issue!==selected
  if(!tool.hidden)count++
 })
 $('matches').textContent=count+(count===1?' tool':' tools')+' · Select a tool for instructions'
}
$('symptom').onchange=filterTools
filterTools()
function render(focus){
 const num=location.hash.match(/^#stage-([1-4])$/)
 if(!num&&focus)return
 i=num?Number(num[1])-1:Math.max(0,lessons.findIndex((_,n)=>!complete(n)))
 $('study').hidden=i!==0
 $('desktop').hidden=i!==1
 const l=lessons[i]
 $('step').textContent='Stage 0'+(i+1)+' · '+l.name
 for(const field of ['title','intro','exercise'])$(field).textContent=l[field]
 $('guide').href='reference.html#KB-'+l.guide
 $('guide').textContent='Read the guide · '+l.read+' ↗'
 $('tool').href=i===2?'lab.html':'ticketing.html'
 $('tool').textContent=i===2?'Open Server Practice Environment ↗':'Open ticket simulator ↗'
 $('tried').checked=!!state['task'+i]
 $('tried').onchange=e=>saveField('task'+i,e.target.checked)
 update()
 if(focus){$('title').focus({preventScroll:true});$('lesson').scrollIntoView()}
}
function syncProgress(reload=true){
 if(reload)state=readProgress()
 cases.forEach(b=>{b.checked=!!state['case'+b.dataset.case]})
 $('tried').checked=complete(i)
 tally();update()
}
window.addEventListener('storage',e=>{if(e.key===key||e.key===null)syncProgress()})
window.addEventListener('pageshow',()=>syncProgress())
window.addEventListener('hashchange',()=>render(true))
render(false)
})()

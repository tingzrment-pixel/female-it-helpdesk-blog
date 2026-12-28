(()=>{
'use strict'
const exam=!!document.getElementById('track')
const host=document.createElement('div')
document.body.append(host)
const root=host.attachShadow({mode:'open'})
root.innerHTML=`
<style>
:host{all:initial;position:fixed;right:clamp(10px,2vw,24px);bottom:max(14px,env(safe-area-inset-bottom));z-index:5000;font:15px/1.5 system-ui,sans-serif;color:#192e33;color-scheme:light}
*{box-sizing:border-box}[hidden]{display:none!important}
button,input{font:inherit}button{color:#08675f;cursor:pointer;border:1px solid #afd0c8;background:white;border-radius:20px;padding:7px 12px;font-size:14px;font-weight:600}
button:hover,button.primary{background:#0f7369;border-color:#0f7369;color:white}
button.primary:hover{background:#08544d}
:focus-visible{outline:3px solid #db932e;outline-offset:2px}
#launch{display:flex;gap:9px;align-items:center;padding:10px 17px;border-radius:30px;box-shadow:0 4px 18px #00141430;border:1px solid #89dacc}
#panel{width:min(385px,calc(100vw - 28px));height:min(568px,calc(100dvh - 40px));background:#f7faf8;box-shadow:0 12px 50px #001d2140;border-radius:21px;border:1px solid #a4ccc5;display:flex;flex-direction:column;overflow:hidden}
header{display:flex;align-items:center;gap:10px;background:#105e59;color:white;padding:14px}
header b{font-size:18px}header small{display:block;color:#ccf1ea}header button{background:transparent;color:white;border:none;font-size:20px;padding:4px 10px}
#reset{margin-left:auto;font-size:13px}
#log{flex:1;min-height:70px;overflow:auto;overscroll-behavior:contain;padding:15px}
article{background:white;border:1px solid #d9e6e3;border-radius:3px 15px 15px 15px;margin-bottom:12px;padding:12px;overflow-wrap:anywhere;white-space:pre-line}
article b,article a{display:block;color:#08675f;margin-bottom:5px}article a{margin:9px 0 0}
.mine{background:#d7f3ea;margin-left:auto;width:fit-content;max-width:90%;border-radius:15px 3px 15px 15px}
#actions{max-height:38%;overflow:auto;display:flex;gap:6px;flex-wrap:wrap;padding:8px 13px}
form{display:flex;gap:7px;padding:6px 13px 13px}
input{width:0;flex:1;font-size:16px;color:#192e33;border:1px solid #90b7b0;border-radius:12px;padding:10px;background:white}
@media(max-height:450px){header{padding:5px}#actions{flex-wrap:nowrap;overflow:auto;padding:4px}button{white-space:nowrap}form{padding:4px}}
</style>
<button id="launch" class="primary" aria-controls="panel" aria-expanded="false"><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 3v4M8 12v2m8-2v2M3 10q0-3 3-3h12q3 0 3 3v6q0 3-3 3H9l-5 3v-3q-1-1-1-3z"/></svg>Ask Max</button>
<section id="panel" hidden role="dialog" aria-label="Max study tutor">
<header><div><b>Max</b><small id="context"></small></div><button id="reset">Start over</button><button id="close" aria-label="Close Max">×</button></header>
<div id="log" role="log" aria-label="Tutor conversation" aria-live="polite"></div>
<div id="actions"></div>
<form><input aria-label="Ask Max a study question" maxlength="220" autocomplete="off" required><button class="primary">Send</button></form>
</section>`
const $=s=>root.querySelector(s),log=$('#log'),box=$('input'),panel=$('#panel'),launch=$('#launch')
const text=s=>document.querySelector(s)?.textContent.trim()||''
const stages=[
 ['Ticket priority, impact and urgency','Impact measures how many people or services are affected. Urgency measures how long work can wait. Ask both questions before choosing a priority.','Two payroll staff are blocked before a deadline. A backup sign-in lets both continue. Impact stays the same, but urgency falls.','Who is affected? Can they finish payroll another way?'],
 ['Desktop support and monitor troubleshooting','Start with the symptom and the last change. Check power, input source and display mode. Swap one part at a time and retest.','If a replacement HDMI cable works on the same port and monitor, the original cable is the likely fault.','What changed during the move? Keep the port and monitor fixed while testing a cable.'],
 ['Active Directory, shared folders and permissions','Authentication verifies identity. Authorization decides access. A successful sign-in alone does not grant access to a shared folder.','Maya signs in but cannot open TeamDocs. Check the approved group membership and effective share and file permissions before requesting a change.','First distinguish a sign-in failure from a folder access denial.'],
 ['Cloud security and MFA prompts','MFA means multifactor authentication. Deny unexpected prompts, report them through the approved channel and record the time and affected service. Never share codes.','Three prompts appear during lunch. Ask whether any were approved and escalate to security following the incident procedure.','Did the employee start a sign-in? Record what happened without collecting any secrets.']
]
const normalize=s=>s.toLowerCase().replace(/wi.fi/g,'wifi').replace(/\b(ip address|169\.254|apipa)\b/g,'dhcp').replace(/[^a-z0-9]+/g,' ').trim()
const words=s=>[...new Set(normalize(s).split(' ').filter(w=>w.length>1&&!/^(what|how|the|do|does|for|is|this|can|you|me|an|please|explain|about|and|are|to|of|in|my|help|with|why|it|show|tell|work|works|example|give|on|video|vs|between|difference|teach|learn)$/.test(w)).map(w=>w.length>4?w.replace(/s$/,''):w))]
const notes=exam?coreRows.flatMap((rows,g)=>rows.split('\n').map((r,i)=>{
 const [,title,body,example]=r.split('|')
 return [title,body,example,'',[hardwareClips,networkClips][g]?.[i]]
})):Array.from(document.querySelectorAll('#desktop details[data-issue]'),d=>{
 const ps=[...d.querySelectorAll('p')].map(p=>p.textContent.trim())
 return [d.querySelector('summary').firstChild.textContent,ps.slice(0,2).join(' '),ps.slice(2,4).join(' ')]
})
const stage=()=>{
 const curriculum=window.WIIFundamentals;
 if(curriculum){
  const m=curriculum.current(), i=curriculum.stage();
  if(m)return [m.title,m.concepts.map(c=>c[0]+': '+c[1]).join('\n\n'),m.scenario,m.verify];
  if(i===0)return ['IT Fundamentals','Start with enterprise IT and basic hardware, software and networking. Work through the fifteen modules at your pace.','Use the infrastructure explorer to trace how a fictional employee reaches a service.','Identify the symptom and business impact before choosing a support team.'];
  if(i===1)return stages[2];
  if(i===2)return ['Network fundamentals','Check physical link, IP configuration, gateway, DNS and the target service. Compare with a known working client.','A client can reach the service IP but fails name resolution.','Test name resolution and DNS configuration.'];
  if(i===3)return stages[3];
  if(i===5)return ['AI for IT support','Use AI for fictional ticket summaries, clear prompts and read-only troubleshooting suggestions. Verify output against trusted documentation and protect credentials and personal data.','An AI assistant suggests a destructive fix for one DNS lookup.','Reject the unsupported change; verify the symptom and consult trusted documentation.'];
  return ['DevOps foundations','Learn shell basics, repeatable diagnostics, version control and safe change processes.','Start with a read-only command and verify the result.','Prefer inspection before state changes.'];
 }
 return stages[Number(text('#step').match(/\d+/)?.[0]||1)-1]||stages[0]
}
const bank=()=>exam?[...(track.value==='a1'?[]:REVIEW[track.value]||REVIEW.cc),...(track.value==='a1'?[]:Q[track.value]).map(q=>[q[0],q[3],q[1]+" — "+q[2][0]]),...notes]:[stage(),...(window.WIIFundamentals?.notes()||[]),...stages.filter(s=>s!==stage()),...notes]
const locked=()=>exam&&mode==='exam'&&session&&!session.done
let last=null,scope='',turn=0
function say(title,body,mine=false,clip){
 const a=document.createElement('article')
 if(mine)a.className='mine'
 if(title){const b=document.createElement('b');b.textContent=title;a.append(b)}
 a.append(document.createTextNode(body))
 if(clip){const link=document.createElement('a');link.textContent='Watch '+clip[1]+' ↗';link.href='https://www.youtube.com/watch?v='+clip[0];link.target='_blank';link.rel='noopener';a.append(link)}
 log.append(a);log.scrollTop=a.offsetHeight>log.clientHeight?log.scrollHeight-a.offsetHeight-20:log.scrollHeight
}
function actions(labels){
 $('#actions').replaceChildren()
 for(const label of labels){const b=document.createElement('button');b.textContent=label;b.onclick=()=>ask(label);$('#actions').append(b)}
}
function rank(q){
 const keys=words(q)
 return bank().map(n=>{const title=words(n[0]),all=words(n.slice(0,3).join(' '))
 return [n,keys.reduce((sum,w)=>sum+(title.includes(w)?6:all.includes(w)?1:0),0)]}).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]).map(x=>x[0])
}

let drill=null
function start(){
 last=null;drill=null;log.replaceChildren();box.value=''
 const paused=locked()
 $('#context').textContent=exam?'Exam Prep · '+track.selectedOptions[0].textContent:text('#step')
 box.placeholder=exam?'Ask about DNS, RAID…':'Ask about hardware, DNS, SLA…'
 $('form').hidden=!!paused
 if(paused){say('Mini Exam in progress','Finish the timed exam and I’ll help you review the topics you missed.');actions([]);return}
 say('Hi, I’m Max.',exam?'I use the exam study notes. Ask about a concept, request a hint or practise one question at a time.':'I use your Learning Path lessons. I can explain this stage, offer a hint or walk you through a desktop support tool.')
 actions(exam?['Explain this','Hint','Quiz me']:['Explain this','Hint','Next step'])
}
function refresh(force=false){
 const key=exam?track.value+mode+!!locked()+!!session?.done+(lab?.id||'')+session?.i:text('#step')+(window.WIIFundamentals?.current()?.id||'')
 if(force||key!==scope){scope=key;start()}
}
function explain(n,example=false){
 last=n
 say(n[0],example&&n[2]?n[2]:n[1],false,n[4])
 const id=NetworkNotes.match(n[0])||NetworkNotes.match(n[0]+' '+n[1])||(exam&&document.querySelector('#track')?.value.startsWith('c')?'layers':'')
 if(id)log.lastChild.insertAdjacentHTML('beforeend',NetworkNotes.card(id))
 actions(exam?[...(n[2]?['Example']:[]),'Hint','Quiz me']:['Example','Hint','Next step'])
}
function current(){
 if(!exam)return stage()
 const title=text('#notelist details[open] summary b')
 return notes.find(n=>n[0]===title)||bank()[0]
}
function ask(raw){
 refresh()
 const q=raw.trim()
 if(!q||locked())return
 say('',q,true);box.value=''
 if(drill&&drill[2].includes(q)){
 const correct=q===drill[2][0]
 say(correct?'Correct':'Review this one',(correct?'':'Best answer — '+drill[2][0]+'\n')+drill[3])
 last=rank(drill[0]+' '+drill[1])[0];drill=null
 actions(['Quiz me','Explain this']);return
 }
 drill=null
 if(exam&&/^(quiz me|quiz|practice)$/i.test(q)){
 const qs=Q[track.value]
 drill=qs[turn++%qs.length]
 say(drill[0],drill[1]);actions(shuffle(drill[2]));return
 }
 if(!exam&&/^next step/i.test(q)){say('Try this exercise',text('#exercise'));actions(['Hint','Explain this']);return}
 if(/^(hint|explain this|help|help me|give me a hint)$/i.test(q)){
 if(exam&&session?.done){
 const missed=session.questions.filter((x,i)=>x.correct!==session.answers[i])
 say('Review your attempt',missed.length?missed.slice(0,3).map(x=>x.topic+' — '+x.why).join('\n\n'):'You got every question right. Try a hands-on lab next.');return
 }
 if(exam&&mode==='game'&&session){
 const x=session.questions[session.i]
 say(x.topic,session.answers[session.i]?x.why:'Identify the symptom and what the question asks you to do first. Which option checks the cause with the least disruption?');return
 }
 if(exam&&mode==='labs'&&lab){
 say(lab.title,({pc:'Before touching memory, turn off the simulated PC. Which latches hold the module?',win:'Check whether Windows sees the adapter before changing its settings.',dns:'Compare reaching an IP address with resolving a name. Which test fails?',vlan:'Compare the access VLAN on the client port with the expected network.'})[lab.id]||lab.desc);return
 }
 const n=last||current()
 if(/hint/i.test(q)){last=n;say(n[0],n[3]||n[2]||n[1]);actions(['Explain this',exam?'Quiz me':'Next step']);return}
 explain(n);return
 }
 if(/^(example|give me an example|show me an example)$/i.test(q)){explain(last||current(),true);return}
 const matches=rank(q)
 if(!matches.length){
 say('Try a lesson topic',exam?'I can help with the study notes for this course. Try one of these topics.':'I can help with the Learning Path modules and desktop tools. Try a topic below.')
 actions(exam?bank().slice(0,3).map(n=>n[0]):['Ticket priority','ServiceNow','MFA']);return
 }
 if(/\bvs\b|difference between|compare/i.test(q)&&matches.length>1&&matches.slice(0,2).every(n=>words(n[0]).some(w=>words(q).includes(w)))){
 explain(matches[0]);explain(matches[1]);return
 }
 explain(matches[0],/example/i.test(q))
}
function toggle(open){
 panel.hidden=!open;launch.hidden=open;launch.setAttribute('aria-expanded',String(open))
 if(open){refresh();(locked()?$('#close'):box).focus({preventScroll:true})}else launch.focus({preventScroll:true})
}
launch.onclick=()=>toggle(true)
$('#reset').onclick=start
$('#close').onclick=()=>toggle(false)
$('form').onsubmit=e=>{e.preventDefault();ask(box.value)}
root.addEventListener('keydown',e=>{if(e.key==='Escape')toggle(false)})
document.addEventListener('wii-lesson-change',()=>{if(!panel.hidden)refresh()});
new MutationObserver(()=>{if(!panel.hidden)refresh()}).observe(document.getElementById(exam?'view':'step'),{childList:true,subtree:true})
})()


(()=>{const $=s=>document.querySelector(s)
const {teams,owner,types,ranks,statuses,priority,last,limits,check}=window.WiiDesk
const data={tickets:[],lab:[],draft:''}
try{Object.assign(data,JSON.parse(localStorage.getItem('wii1')))}catch{}
let outdated=false
function save(){try{if(localStorage.getItem('wii1')!==JSON.stringify(data))localStorage.setItem('wii1',JSON.stringify(data))}catch{$('#notice').textContent='Storage unavailable. Changes last only until you reload.'}}
const board=!!$('#board')
const workspace=!board&&window.WiiTicketingWorkspace

let teamFilter=''


const impact=['One employee','Team or department','Entire organization']
const urgency=['Routine or planned','Workaround available','Work blocked']

const targets=['15 min / 4 hr','30 min / 8 hr','4 hr / 24 hr','8 hr / 48 hr']
const matrix=[[4,3,3],[4,3,2],[4,2,1]]

const suggest=title=>{
 const s=title.toLowerCase()
 if(/install|deploy software|uninstall|software setup/.test(s))return 2
 if(/password|locked|access|log[ -]?in|sign[ -]?in|permission|mfa|unlock|account|authenticat/.test(s))return 1
 if(/wi[ -]?fi|vpn|network|ethernet|internet|connectivity|dns|router/.test(s))return 4
 if(/request|please provide|order|new starter|onboard|new equipment/.test(s))return 5
 if(/printer|monitor|laptop|keyboard|mouse|screen|headset|hardware|battery|dock|power|webcam|charger|desktop|usb/.test(s))return 0
 if(/app|crash|outlook|excel|teams|error|freeze|frozen|software|word|browser|not responding|sap|email/.test(s))return 3
 return -1
}
function assign(t){
 t.priority=matrix[t.impact][t.urgency]
 return t
}
// Category, impact, urgency, requester, subject, caller report and steps already tried.
const scenarios=[
 [0,0,2,'Finance','Laptop will not power on','My laptop shut down during a meeting. The charging light stays off even at a working outlet. I have no spare computer.',"Tested the charger in a second outlet and disconnected the dock. The charging light stayed off."],
 [0,1,2,'Dispatch','Shipping labels print blank','Both packing stations send jobs to the same printer. Since the roll change every label comes out blank and no parcels can leave.',"Reseated the label roll and printed a test label from the printer controls. It was also blank."],
 [0,0,1,'Design','External monitors lose signal','Both screens go black when I connect the USB-C dock. The laptop screen still works and the dock charges the laptop.',"Reconnected the dock and tested each screen separately. Both screens work when connected directly."],
 [1,1,2,'Payroll','Payroll folder denies access','Since this morning everyone on payroll gets Access denied on the shared folder. Other folders open normally. Payroll is due today.',"Signed out and back in, then opened the folder using its full network path. A teammate saw the same error."],
 [1,0,2,'Sales','Sign-in prompts go to an old phone','I replaced my phone yesterday. The sign-in page still sends approvals to the old phone and I cannot open my work apps.',"Checked the other sign-in methods listed on screen. Only the old phone is available."],
 [1,2,2,'Service desk','Company sign-in fails at every site','Staff at all locations see the same sign-in loop across every company app. Public websites load, but nobody can start work.',"Tested two applications in a private browser window and confirmed the loop with colleagues at two other sites."],
 [2,0,0,'Engineering','Install a drawing viewer','I need the approved CAD viewer for a project starting next week. The software portal lists it but the install button is greyed out.',"Refreshed the software catalogue and restarted the laptop. The install option is still disabled."],
 [2,1,2,'Accounting','Required tax software update fails','Our reporting tool requires a new version before we can file today. Every team PC stops at 60% with error 1603.',"Restarted one affected PC, checked free space and retried the approved update. It failed at the same point."],
 [2,0,1,'Training','Video client installation rolls back','The desktop installer closes after the progress bar fills. I can join training sessions in the browser for now.',"Closed the previous client, restarted the computer and tried again from the company portal. The installation rolled back."],
 [3,0,1,'Recruiting','Outlook closes when opening Calendar','Mail opens normally, but switching to Calendar closes Outlook without an error. The web calendar works.',"Restarted Outlook and tested the same calendar in a browser. Only the desktop app closes."],
 [3,1,2,'Customer care','CRM cannot save customer cases','All agents can read cases but saving changes returns error 503. No new cases can be logged before the shift ends.',"Reloaded the CRM and tested a different case with a second agent. Both attempts returned 503."],
 [3,2,1,'Operations','Company intranet search is unavailable','Search returns a blank page for every department. Staff can still reach documents through direct links.',"Tried different search terms in two browsers. A colleague in another department confirmed the same result."],
 [4,2,2,'IT operations','All offices lose internet access','Wired and wireless users at every branch lost access at 09:15. Local printers work but all cloud services are unreachable.',"Checked wired and wireless devices at two branches. Both could reach local printers but neither could open public websites."],
 [4,1,1,'Marketing','Meeting room Wi-Fi keeps dropping','Everyone in room B disconnects every few minutes. The team can work from wired desks outside the room.',"Rejoined Wi-Fi and tested two laptops in the hallway. The connection only drops inside room B."],
 [4,0,2,'Remote sales','VPN times out from home','Public websites work, but the VPN times out before asking for my credentials. I cannot reach the order system from home.',"Restarted the VPN client and tested a mobile hotspot. Both connections timed out before the sign-in prompt."],
 [5,0,0,'Human resources','Prepare equipment for a new starter','A new analyst starts next Monday. Please arrange a laptop, headset and standard applications. The manager has supplied a start date but no cost centre.',"Confirmed the start date and standard equipment list with the manager. Requested the missing cost centre."],
 [5,1,0,'Facilities','Set up a shared booking calendar','We need a calendar for the new training room next month. Staff should be able to book it and two coordinators need to manage bookings.',"Checked the room directory for an existing calendar and confirmed the names of both coordinators."],
 [5,0,0,'Purchasing','Request a shared mailbox','Please set up a supplier enquiries mailbox before next month. Three buyers need to reply from it. The mailbox owner has not been confirmed.',"Checked the address directory for an existing mailbox and sent the proposed member list to the manager for approval."]
]
// Drop seeded examples while preserving any work entered on them.
data.tickets=data.tickets.filter(t=>!t.sample||t.notes?.trim()||t.requester)
for(const t of data.tickets){
 delete t.sample
 const original=scenarios.find(s=>s[4]===t.title&&s[5]===t.description)
 if(original)t.tried??=original[6]
}
for(const t of data.tickets){
 if(t.type==null){const guess=suggest(t.title);if(guess>=0)t.type=guess}
}
data.simulatorStarted=true

const form=$('#editor'),f=form.elements,queue=data.tickets
let draft=null,selected=null,statusFilter='',manual=false,changed=false,dirty=false,timer

const next=()=>++data.sequence
data.sequence=Math.max(1000,Number(data.sequence)||0,...queue.map(t=>t.id||0))
for(const t of [...queue].reverse())if(!t.id)t.id=next()
const options=(el,items)=>items.forEach((label,i)=>el.add(new Option(label,i)))
options(f.team,teams);options(f.kind,types);options(f.scope,impact);options(f.urgency,urgency);options(f.stage,statuses)
options($('#category'),types);options($('#priority'),ranks.map((v,i)=>'P'+(i+1)+' '+v))
const badge=p=>'<span class="rank p'+p+'">P'+p+' · '+ranks[p-1]+'</span>'
function feedback(s){$('#feedback').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('#feedback').textContent='',2400)}
const netSlot=document.createElement('div')
$('#assessment').after(netSlot)
function ticketNote(){
 const id=NetworkNotes.match(f.issue.value)||NetworkNotes.match([f.issueText.value,$('#description').textContent].join(' '))||(f.kind.value==='4'?'layers':'')
 if(netSlot.dataset.topic!==id){
  netSlot.dataset.topic=id
  netSlot.innerHTML=NetworkNotes.card(id)
 }
}
f.issueText.addEventListener('input',ticketNote)
f.issue.addEventListener('input',ticketNote)
function assess(){
 ticketNote()
 const p=selected&&selected.impact==null&&!changed?priority(selected):matrix[f.scope.value][f.urgency.value]
 $('#assessment').innerHTML='<div>Priority<small>'+badge(p)+'</small></div>'+'<div>First reply / resolution<small>'+targets[p-1]+'</small></div>'
 return p
}
const clock=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit',timeZoneName:'short'})
const stamp=ms=>ms?clock.format(ms):'Not recorded'

const describe=e=>e.from+' → '+e.to
function activity(t){
 $('#ticketTimes').hidden=!t
 if(!t)return
 $('#received').textContent=stamp(t.createdAt)
 $('#origin').textContent=t.manualArrival?'Entered manually':t.createdAt?'Recorded when submitted':'Excluded from SLA until verified'
 $('#legacyArrival').hidden=!!t.createdAt
 ticketSla(t)
 $('#accepted').textContent=t.ackAt?stamp(t.ackAt):t.createdAt?'Pending':'Not recorded'
 $('#ack').hidden=!!t.ackAt||t.status==='Resolved'
 $('#statusTime').textContent=last(t)?stamp(last(t).at):t.createdAt?'No changes yet':'Not recorded'
 $('#transition').textContent=last(t)?describe(last(t)):t.status
 $('#eventLog').hidden=!last(t)
 $('#events').replaceChildren()
 for(const event of t.statusHistory||[]){
  const li=document.createElement('li'),time=document.createElement('small')
  li.textContent=describe(event);time.textContent=stamp(event.at)
  li.append(time);$('#events').append(li)
 }
}

const day=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'short',day:'numeric'})
const hour=new Intl.DateTimeFormat('en-CA',{hour:'numeric',minute:'2-digit',second:'2-digit',timeZoneName:'short'})

function ticketSla(t){
 const now=Date.now()
 for(const [i,id] of ['#ackResult','#fixResult'].entries()){
  const field=$(id)
  if(!t.createdAt){field.textContent='';continue}
  const {deadline,event,result}=check(t,i,now)
  const label=i?'Resolution':'Acknowledgment'
  const elapsed=Math.max(0,Math.floor(((event||now)-t.createdAt)/1000))
  const duration=Math.floor(elapsed/3600)+'h '+Math.floor(elapsed/60)%60+'m '+elapsed%60+'s'
  field.textContent=label+' · '+result+' · '+duration+' · Due '+stamp(deadline)
  field.style.color=['Late','Overdue'].includes(result)?'#9d2823':'#12695e'
 }
}
window.setInterval(()=>{if(selected?.createdAt)ticketSla(selected)},15000)
f.arrival.oninput=()=>f.arrival.setCustomValidity('')
if(board){
 const select=$('#statusChoice')
 statuses.forEach(s=>select.add(new Option(s,s)))
 select.onchange=()=>{statusFilter=select.value;draw()}

}
$('#ack').onclick=()=>{
 if(!selected||selected.ackAt||outdated)return
 selected.ackAt=Date.now()
 save();activity(selected);feedback('HD-'+selected.id+' acknowledged')
}
function edit(t,focus=true,creating=false){
 if(dirty&&!confirm('Discard unsaved changes?'))return
 draft=creating?t:null;selected=creating?null:t;manual=!!t&&t.type!=null;dirty=false;changed=false
 activity(selected)
 form.hidden=!t&&!creating
 $('#intro').hidden=workspace?true:board||!form.hidden
 if(workspace)workspace.editorState(!form.hidden,!!selected)
 if(board)$('#teams').hidden=!!selected
 const generated=!!t?.description
 form.classList.toggle('full',!!selected)
 $('.queue').hidden=!!selected||!!(workspace&&creating)
 $('#back').hidden=!selected
 $('#report').hidden=!generated
 $('#manualFields').hidden=generated
 f.issue.parentElement.hidden=generated
 f.requester.readOnly=generated
 $('#summary').textContent=generated?t.title:''
 $('#description').textContent=t?.description||''
 $('#tried').textContent=t?.tried||'Not provided'
 f.notes.setCustomValidity('')
 form.reset();f.arrival.setCustomValidity('');f.issue.setCustomValidity('')
 f.issue.value=t?.title||'';f.kind.value=t?.type??'';f.requester.value=t?.requester||''
 f.scope.value=t?.impact??0;f.urgency.value=t?.urgency??1;f.stage.value=t?statuses.indexOf(t.status):0
 f.issueText.value=t?.issueText||''
 f.prior.value=t?.tried||''
 f.notes.value=t?.notes||''
 $('#desk').hidden=board||!selected
 $('#routing').hidden=!selected
 f.team.value=teams.indexOf(owner(t))
 $('#handoff').hidden=true
 f.reason.value=''
 $('#history').hidden=!selected||!t.moves?.length
 $('#moves').replaceChildren()
 for(const move of t?.moves||[]){
  const li=document.createElement('li'),time=document.createElement('small')
  li.textContent=move.from+' → '+move.to
  time.textContent=new Date(move.at).toLocaleString()
  li.append(time,move.note||'')
  $('#moves').append(li)
 }
 f.requester.placeholder=selected?'Not provided':'Fictional name or team'
 f.issueText.placeholder=selected?'Not provided':'What happened and who is affected?'
 f.prior.placeholder=selected?'Not provided':'What did they try and what happened?'
 const number=form.hidden?'':'HD-'+(selected?.id??(data.sequence+1))
 if(board){
  $('#ticketDigits').textContent=selected?String(selected.id):''
 }else{
  $('#caption').textContent=selected?'Ticket details':'New ticket'
  $('#ticketNo').textContent=number
 }
 $('#stage').hidden=$('#remove').hidden=!selected
 f.notes.parentElement.hidden=!selected
 $('#submit').textContent=selected?'Update Ticket':'Create Ticket'
 assess();draw()
 if(focus&&selected){form.scrollIntoView({block:'start'});$('#caption').focus({preventScroll:true});return}
 if(focus){form.scrollIntoView({block:'nearest'});(generated?(selected?f.stage:f.kind):f.issue).focus({preventScroll:true})}
}
function recommend(){
 if(!manual){const k=suggest(f.issue.value);f.kind.value=k<0?'':k}
 if(!selected&&!changed)f.urgency.value=['2','5'].includes(f.kind.value)?0:1
 assess()
}
f.team.onchange=()=>{
 const to=teams[f.team.value]
 $('#handoff').hidden=owner(selected)===to
 $('#submit').textContent=$('#handoff').hidden?'Update Ticket':'Transfer to '+to
}
form.oninput=()=>{dirty=true;f.notes.setCustomValidity('')}
f.stage.onchange=()=>f.notes.setCustomValidity('')
f.issue.oninput=()=>{f.issue.setCustomValidity('');recommend()}
f.kind.onchange=()=>{manual=!!f.kind.value;recommend()}
f.scope.onchange=f.urgency.onchange=()=>{changed=true;assess()}
function unfilter(){if(board)$("#statusChoice").value="";teamFilter='';statusFilter='';$('#search').value=$('#priority').value=$('#category').value='';draw()}
form.onsubmit=e=>{
 e.preventDefault()
 if(outdated){feedback('Queue changed in another tab. Refresh before saving.');return}
 if(!f.issue.value.trim()){f.issue.setCustomValidity('Enter an issue.');f.issue.reportValidity();return}
 if(selected?.description&&statuses[f.stage.value]==='Resolved'&&!f.notes.value.trim()){
  f.notes.setCustomValidity('Describe your fix and how you verified it before resolving this ticket.')
  f.notes.reportValidity();return
 }
 if(form.hidden)return
 const t=selected||{...draft,id:next()}
 const now=Date.now()
 const newStatus=statuses[f.stage.value]
 if(selected&&!t.createdAt&&f.arrival.value){
  const arrival=new Date(f.arrival.value).getTime()
  const earliest=Math.min(now,t.ackAt||now,...(t.statusHistory||[]).map(e=>e.at),...(t.moves||[]).map(m=>m.at))
  if(!Number.isFinite(arrival)||arrival<=0||arrival>earliest){
   f.arrival.setCustomValidity('Use a past date and time at or before the first recorded ticket activity.')
   f.arrival.reportValidity();return
  }
  t.createdAt=arrival;t.manualArrival=true
 }
 if(!selected)t.createdAt=now
 else if(t.status!==newStatus){
  t.statusHistory??=[]
  t.statusHistory.unshift({from:t.status,to:newStatus,at:now})
  t.ackAt??=now
 }
 const p=assess()
 const to=selected?teams[f.team.value]:teams[0]
 if(selected&&owner(t)!==to){
  t.moves??=[]
  t.moves.unshift({from:owner(t),to,at:Date.now(),note:f.reason.value.trim()})
 }
 t.team=to
 Object.assign(t,{title:f.issue.value.trim(),type:+f.kind.value,requester:f.requester.value.trim(),notes:f.notes.value,status:statuses[f.stage.value],priority:p})
 if(!t.description){t.issueText=f.issueText.value.trim();t.tried=f.prior.value.trim()}
 if(!selected||changed||t.impact!=null){t.impact=+f.scope.value;t.urgency=+f.urgency.value}
 if(!selected){
  if(draft)data.recentScenarios=[...(data.recentScenarios?.length>=scenarios.length?[]:data.recentScenarios||[]),t.title]
  queue.unshift(t)
 }
 dirty=false;save();feedback('HD-'+t.id+(selected?' updated':' created')+' · '+t.team)
 unfilter();if(board)teamFilter=t.team;edit(null,false)
 if(workspace)workspace.reveal(t.id)
 const item=document.getElementById('row'+t.id)
 item?.scrollIntoView({block:'nearest'});item?.focus({preventScroll:true})
}
$('#remove').onclick=()=>{
 if(outdated){feedback('Refresh before deleting.');return}
 if(!selected||!confirm('Delete practice ticket HD-'+selected.id+'?'))return
 queue.splice(queue.indexOf(selected),1);dirty=false;save();edit(null,false);feedback('Ticket deleted')
}
$('#custom').onclick=()=>edit(null,true,true)
$('#back').onclick=()=>{
 const id=selected.id
 edit(null,false)
 if(!selected){if(workspace)workspace.reveal(id);document.getElementById('row'+id)?.focus()}
}
$('#cancel').onclick=()=>{edit(null,false);if(form.hidden)(workspace?$('#new-ticket'):$('#generate')).focus()}
$('#generate').onclick=()=>{
 const used=new Set(data.recentScenarios||[])
 let pool=scenarios.filter(s=>!used.has(s[4]))
 if(!pool.length){used.clear();pool=scenarios.filter(s=>s[4]!==queue[0]?.title)}
 const [type,impact,urgency,requester,title,description,tried]=pool[Math.floor(Math.random()*pool.length)]
 edit(assign({type,impact,urgency,requester,title,description,tried,status:'Open',notes:''}),true,true)
}
$('#clear').onclick=unfilter
$('#search').oninput=$('#category').onchange=$('#priority').onchange=draw
function draw(){
 const cat=$('#category').value,pr=$('#priority').value,s=$('#search').value.trim().toLowerCase()
 const list=$('#list'),tabs=$('#tabs')
 list.replaceChildren();if(!board)tabs.replaceChildren()
 if(board){
  const group=$('#teams')
  group.replaceChildren()
  for(const team of ['',...teams]){
   const btn=document.createElement('button'),count=document.createElement('b')
   btn.textContent=team||'All teams'
   count.textContent=queue.filter(t=>!team||owner(t)===team).length
   btn.append(count);btn.setAttribute('aria-pressed',team===teamFilter)
   btn.onclick=()=>{teamFilter=team;draw();group.querySelector('[aria-pressed=true]').focus({preventScroll:true})}
   group.append(btn)
  }
 }
 const matches=queue.filter(t=>(!teamFilter||owner(t)===teamFilter)&&(cat===''||t.type===+cat)&&(!pr||priority(t)===+pr+1)&&(workspace?workspace.matchesId(t,s):['HD-'+t.id,t.title,t.requester,owner(t),types[t.type],t.description,t.issueText,t.tried,t.notes].join(' ').toLowerCase().includes(s)))
 if(!board&&!workspace)for(const state of ['',...statuses]){
 const b=document.createElement('button')
 b.setAttribute('aria-pressed',state===statusFilter)
 b.innerHTML=(state||'All')+'<span>'+matches.filter(t=>!state||t.status===state).length+'</span>'
 b.onclick=()=>{statusFilter=state;draw();tabs.querySelector('[aria-pressed=true]').focus({preventScroll:true})}
 tabs.append(b)
 }
 const visible=matches.filter(t=>!statusFilter||statusFilter===t.status)

 visible.sort((a,b)=>Number(a.status==='Resolved')-Number(b.status==='Resolved')||priority(a)-priority(b)||b.id-a.id)
 if(workspace){workspace.render(visible,queue,edit);$('#clear').hidden=!s;return}
 for(const t of visible){
 const b=document.createElement('button')
 b.className='entry';b.id='row'+t.id;b.setAttribute('aria-pressed',selected===t)
 b.innerHTML='<span><span></span><small><b>HD-'+t.id+'</b></small></span>'+badge(priority(t))+'<span class="state s'+statuses.indexOf(t.status)+'"></span>'
 b.querySelector('span span').textContent=t.title
 b.querySelector('small').append(' · '+(types[t.type]||'Uncategorized')+(t.requester?' · '+t.requester:''))
 if(board){
  const when=document.createElement('span')
  when.className='received'
  when.textContent=t.createdAt?day.format(t.createdAt):'Not recorded'
  if(t.createdAt){
   const time=document.createElement('small')
   time.textContent=hour.format(t.createdAt)
   when.append(time);when.title=stamp(t.createdAt)
  }
  b.insertBefore(when,b.querySelector('.rank'))
  const team=document.createElement('span')
  team.className='owner';team.textContent=owner(t)
  b.insertBefore(team,b.querySelector('.rank'))
 }else b.querySelector('small').append(' · '+owner(t))
 b.lastChild.textContent=t.status;b.onclick=()=>edit(t)
 list.append(b)
 }
 if(!visible.length)list.innerHTML=queue.length?'<p>No tickets match these filters.</p>':'<p>Your queue is empty. Created tickets will appear here.</p>'
 $('#total').textContent=visible.length+' of '+queue.length+' tickets'
 $('#clear').hidden=!teamFilter&&!s&&!statusFilter&&!cat&&!pr

}
edit(null,false);save()
window.addEventListener('pageshow',e=>{if(e.persisted&&!dirty)location.reload()})
window.addEventListener('storage',e=>{
 if(e.key!=='wii1'||e.newValue===JSON.stringify(data))return
 outdated=true
 if(!dirty&&form.hidden)location.reload()
 else $('#notice').textContent='Tickets changed in another tab. Copy any unsaved notes and refresh before continuing.'
})
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}})
})()

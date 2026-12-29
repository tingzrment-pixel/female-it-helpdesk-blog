const $=s=>document.querySelector(s), dialog=$('dialog'), content=$('#content')
const posts={
first:['Ticket basics','Your first helpdesk ticket','Turn “nothing works” into a request another technician can pick up.',
'Start with the last successful action. Ask “What were you trying to do, and what happened instead?” Record the exact error without personal information. Ask when it started, who else is affected and whether another way of working is available.',
'For example, “At 9 am one employee could open the scheduling app but could not print a rota. Other applications print. A colleague can print the rota.” That tells the next technician where to start.',
'Use the ticket board to practise. Set priority according to impact and urgency. Record one test at a time and its result. Before resolving, ask the employee to repeat the original task. Document what worked and how you confirmed it.'],
interview:['Career skills','Answering “How do you troubleshoot?”','Show the interviewer how you make decisions using a short, specific example.',
'Choose an incident you can explain without identifying the customer. Give the impact in one sentence. Explain your first comparison and why it mattered.',
'Sample answer. “A new starter could hear a meeting but couldn’t speak. I checked whether the microphone worked in another app. It did, so we compared the meeting input with the connected headset. After selecting the headset, a colleague confirmed the audio was clear.”',
'Practise aloud in under a minute. Include how you kept the user informed. If you use a lab example, describe it as practice.'],
wifi:['Troubleshooting','Wi-Fi connected, but no internet','Separate a device problem from a wider outage before changing settings.',
'Ask whether one site or every approved site fails. Try a second browser and note the error. If only one application fails, record the affected service before assuming Wi-Fi is at fault.',
'Compare another device on the same network. If several devices fail, check the service status through an available connection and escalate with the location and start time.',
'If one device is affected, confirm the expected network and check for a sign-in prompt. After saving work, reconnect if appropriate. Avoid disconnecting a remote session without a way to resume it. Verify the original task before closing.'],
handoff:['Ticket basics','A better shift handoff','Leave the next technician a clear question to answer.',
'Write the impact, the last confirmed result and the next action. Add who owns that action and when the user expects an update.',
'Example. “One user cannot open the shared calendar in the desktop app. Web access works. Restarting the app made no difference. Next shift to compare the calendar in another approved profile and call back by 2 pm.”',
'Read it once as the incoming technician. Remove guesses and replace vague phrases like “tried everything” with the actual tests.']}
const data={tickets:[],lab:[],draft:''}
try{Object.assign(data,JSON.parse(localStorage.getItem('wii1')))}catch{}
function save(){try{localStorage.setItem('wii1',JSON.stringify(data))}catch{$('#notice').textContent='Storage unavailable. Changes last only until you reload.'}}
const notice='<p id="notice">Saved only in this browser. Use fictional details. Nothing is submitted or published.</p>'
function tickets(){
const types=['Hardware','Access','Software Installation','Application Issue','Network Issue','Request']
const impact=['One employee','Team or department','Entire organization']
const urgency=['Routine or planned','Workaround available','Work blocked']
const ranks=['Critical','High','Normal','Low']
const targets=['15 min / 4 hr','30 min / 8 hr','4 hr / 24 hr','8 hr / 48 hr']
const matrix=[[4,3,3],[4,3,2],[4,2,1]]
const statuses=['Open','In progress','Waiting','Resolved']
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
const examples=[
 ['Laptop screen flickers on startup',0,1],
 ['Payroll team locked out of shared drive',1,2],
 ['Install Visio for next month’s project',0,0],
 ['Outlook crashes, webmail still works',0,1],
 ['Internet outage across all offices',2,2],
 ['Request a new starter kit for Monday',0,0]
 ].map(([title,i,u],type)=>assign({title,type,impact:i,urgency:u,status:'Open',notes:'',sample:true}))
for(const t of data.tickets){
 if(t.type==null){const guess=suggest(t.title);if(guess>=0)t.type=guess}
}
if(!data.simulatorStarted && !data.tickets.length)data.tickets=examples.map(t=>({...t}))
data.simulatorStarted=true
const opts=list=>list.map((v,i)=>'<option value="'+i+'">'+v+'</option>').join('')
const fields='<label>Category<select name="kind" required><option value="">Choose category</option>'+opts(types)+'</select></label><label>Impact<select name="scope">'+opts(impact)+'</select></label><label>Urgency<select name="urgency">'+opts(urgency)+'</select></label>'
content.innerHTML='<div id="sim">'+notice+'<div class="simgrid"><form><h3>New ticket</h3><small>Check the suggested category. Impact and urgency set the priority automatically.</small><label>Issue<input name="issue" maxlength="120" required placeholder="e.g. VPN will not connect"></label>'+fields+'<div class="assessment" role="status"></div><button class="solid">Create ticket</button></form><div class="desk"><div class="row"><h3>Ticket queue</h3><span id="tally" role="status"></span></div><div class="filters"><select aria-label="Filter by category"><option value="">All categories</option>'+opts(types)+'</select><select aria-label="Filter by priority"><option value="">All priorities</option>'+opts(ranks.map((r,i)=>"P"+(i+1)+" "+r))+'</select><select aria-label="Filter by status"><option value="">All statuses</option>'+opts(statuses)+'</select></div><div id="queue"></div></div></div></div>'
const form=$('#sim form'),f=form.elements,filters=[...content.querySelectorAll('.filters select')]
const badge=p=>'<span class="rank p'+p+'">P'+p+' · '+ranks[p-1]+'</span>'
const explain=(el,t)=>{
 el.innerHTML=badge(t.priority)+'<div>'+impact[t.impact]+' · '+urgency[t.urgency]+'</div><small>First reply / resolution<br>'+targets[t.priority-1]+'</small>'
}
let manual=false
function preview(){
 if(!manual){
 const guess=suggest(f.issue.value)
 f.kind.value=guess<0?'':String(guess)
 }
 if(!f.urgency.dataset.changed)f.urgency.value=f.kind.value==='5'||f.kind.value==='2'?'0':'1'
 explain(form.querySelector('.assessment'),assign({impact:+f.scope.value,urgency:+f.urgency.value}))
}
f.kind.onchange=()=>{manual=!!f.kind.value;preview()}
f.urgency.onchange=()=>{f.urgency.dataset.changed='yes';preview()}
f.scope.onchange=preview
f.issue.oninput=()=>{f.issue.setCustomValidity('');preview()}
function clearFilters(){filters.forEach(el=>el.value='')}
form.onsubmit=e=>{
 e.preventDefault()
 if(!f.issue.value.trim()){f.issue.setCustomValidity('Describe the issue.');f.issue.reportValidity();return}
 const t=assign({title:f.issue.value.trim(),type:+f.kind.value,impact:+f.scope.value,urgency:+f.urgency.value,status:'Open',notes:''})
 data.tickets.unshift(t);save();form.reset();manual=false;delete f.urgency.dataset.changed;preview();clearFilters();draw(t)
 const summary=$('#queue details[open] summary')
 summary.focus({preventScroll:true});summary.scrollIntoView({block:'nearest'})
}
const samples=document.createElement('button')
samples.textContent='Add six sample tickets'
samples.className='samples'
document.querySelector('.desk').append(samples)
samples.onclick=()=>{data.tickets.push(...examples.map(t=>({...t})));clearFilters();save();draw()}
function draw(active){
 samples.hidden=data.tickets.some(t=>t.sample)
 const q=$('#queue')
 q.replaceChildren()
 const [cat,pri,state]=filters.map(el=>el.value)
 const visible=data.tickets.filter(t=>(!cat||t.type===+cat)&&(!pri||parseInt(String(t.priority).replace(/^P/,''),10)===+pri)&&(!state||t.status===statuses[+state]))
 const priority=t=>parseInt(String(t.priority).replace(/^P/,''),10)
 visible.sort((a,b)=>Number(a.status==='Resolved')-Number(b.status==='Resolved')||priority(a)-priority(b))
 $('#tally').textContent=visible.length+' of '+data.tickets.length
 if(!visible.length){
 q.textContent=data.tickets.length?'No tickets match these filters. ':'Create a ticket to start practising.'
 if(data.tickets.length){const b=document.createElement('button');b.textContent='Clear filters';b.onclick=()=>{clearFilters();draw()};q.append(b)}
 }
 for(const t of visible){
 const row=document.createElement('details')
 row.open=active===t
 row.innerHTML='<summary><span class="line"><b></b>'+badge(priority(t))+'</span><small></small></summary><div class="edit">'+fields+'<div class="assessment"></div><label>Status<select name="stage">'+opts(statuses)+'</select></label><label>Work notes and resolution<textarea maxlength="3000" rows="3"></textarea></label><button type="button">Delete ticket</button></div>'
 row.querySelector('b').textContent=t.title
 row.querySelector('summary small').textContent=(types[t.type]||'Choose category')+' · '+t.status+(t.sample?' · Sample':'')
 const [kind,scope,u,stage]=row.querySelectorAll('select')
 kind.value=t.type??''
 scope.value=t.impact??0
 u.value=t.urgency??1
 stage.value=statuses.indexOf(t.status)
 const info=row.querySelector('.assessment')
 if(t.impact==null)info.textContent='Previous priority retained. Set impact or urgency to recalculate.'
 else explain(info,t)
 const memo=row.querySelector('textarea')
 memo.value=t.notes||''
 memo.oninput=()=>{t.notes=memo.value;save()}
 kind.onchange=()=>{if(kind.value!=='')t.type=+kind.value;save();draw(t)}
 scope.onchange=u.onchange=()=>{t.impact=+scope.value;t.urgency=+u.value;assign(t);save();draw(t)}
 stage.onchange=()=>{t.status=statuses[+stage.value];save();draw(t)}
 row.querySelector('button').onclick=()=>{if(confirm('Delete this practice ticket?')){data.tickets.splice(data.tickets.indexOf(t),1);save();draw()}}
 q.append(row)
 }
}
filters.forEach(el=>el.onchange=()=>draw())
preview();draw();save()
}


function lab(){
const steps=['Choose a spare computer with room for a virtual machine. Check the guest operating system requirements and leave memory for the host.','Install VirtualBox from the official site and download an Ubuntu Desktop ISO from Ubuntu.','Choose New in VirtualBox. Select the ISO and create a new virtual disk. Keep networking on NAT and shared folders off.','Start the VM and install Ubuntu on the new virtual disk inside the VM. Create a fictional practice user.','Shut down the guest and take a snapshot named Clean setup.','Start the guest, create a test document and print it to PDF. Open the PDF to verify the output.','Write a practice ticket with the steps and result. Restore the snapshot only if you can discard all guest changes since it was taken.']
content.innerHTML=notice+'<a href="https://www.virtualbox.org/wiki/Downloads" target="_blank" rel="noopener">VirtualBox downloads</a> · <a href="https://ubuntu.com/download/desktop" target="_blank" rel="noopener">Ubuntu Desktop</a><h3 aria-live="polite"></h3>'+steps.map((s,i)=>'<label><input type="checkbox" '+(data.lab[i]?'checked':'')+'> '+s+'</label>').join('')+'<a href="#tickets">Open ticket board</a>'
const count=()=>content.querySelector('h3').textContent=data.lab.filter(Boolean).length+' of 7 complete'
content.querySelectorAll('input').forEach((x,i)=>x.onchange=()=>{data.lab[i]=x.checked;save();count()});count()}
function draft(){
content.innerHTML=notice+'<label>Field note<textarea rows="10" placeholder="What happened? What did you test? What worked? What would you try next?"></textarea></label><button>Download note</button>'
const area=content.querySelector('textarea'),btn=content.querySelector('button');area.value=data.draft;btn.disabled=!area.value.trim()
area.oninput=()=>{data.draft=area.value;btn.disabled=!area.value.trim();save()}
btn.onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([area.value],{type:'text/plain'}));a.download='field-note.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)}}
const tools={lab:['Server Practice Environment setup',lab],tickets:['Helpdesk Ticketing System Simulator',tickets],draft:['Write a field note',draft]}
function route(){
const key=location.hash.slice(1)
if($('#storylist') && ['projects','tickets','lab','draft'].includes(key))return location.replace('ticketing.html'+(key==='projects'?'':location.hash))
if(Object.hasOwn(posts,key)){const [tag,title,...body]=posts[key];$('#heading').textContent=title;content.innerHTML=body.map(p=>'<p>'+p+'</p>').join('')+'<a href="#tickets">Practise on the ticket board</a>'}
else if(Object.hasOwn(tools,key)){$('#heading').textContent=tools[key][0];tools[key][1]()}
else{return dialog.close()}
if(!dialog.open)dialog.showModal();dialog.scrollTop=0;document.title=$('#heading').textContent+' | Women In IT'}
const home=document.title
dialog.onclose=()=>{document.title=home;const k=location.hash.slice(1);if(Object.hasOwn(posts,k)||Object.hasOwn(tools,k))history.replaceState(null,'',location.pathname+location.search)}
$('#closePanel').onclick=()=>dialog.close();window.onhashchange=route;route()

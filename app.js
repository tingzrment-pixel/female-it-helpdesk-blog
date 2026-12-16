const $=s=>document.querySelector(s), dialog=$('dialog'), content=$('#content')
const posts={
retail:['Career story','From retail to the service desk','Maya thought she had no troubleshooting experience. Then she remembered the Saturday the tills stopped printing.',
'While the queue grew, Maya checked the next register. Its printer worked. She moved checkout to that lane and told her supervisor which register was affected. A loose paper roll was the culprit.',
'In her first IT interview, she described how she narrowed the scope, found a workaround and kept customers informed. Those three decisions made a stronger answer than a list of software names.','Try it yourself. Think of a time something broke at work. What did you compare, who did you update and how did you know the problem was fixed?'],
returning:['Career story','Back after a career break','After two years away, Ana started with a single practice ticket.',
'Her first draft said “printer fixed.” Reading it the next morning, she couldn’t tell what she had changed. She ran the exercise again, this time noting the selected printer and the result of a test page.',
'She saved both versions for her portfolio. Showing the difference gave her a concrete way to talk about rebuilding her skills.','Try the same exercise with the ticket board. Give your note to someone unfamiliar with the problem and ask what they would check next.'],
voice:['Career story','Finding your voice on a call','When a colleague spoke over her, Lea had one useful observation to bring back to the team.',
'Three people had reported a slow application. Everyone was discussing a server restart. Lea noticed all three reports came from the same floor.',
'She waited for a pause. “Can we compare one person on another floor before we make a change?” The comparison helped the team narrow its investigation and avoid interrupting other users.',
'When a call gets crowded, write down one observation and one question. Connecting the two gives your teammates a specific action to consider.'],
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
function cards(stories){
const list=Object.entries(posts).filter(([,p])=>stories?p[0]==='Career story':p[0]!=='Career story'&&p.join(' ').toLowerCase().includes($('#query').value.trim().toLowerCase()))
$(stories?'#storylist':'#results').innerHTML=list.map(([id,[tag,title,intro]])=>'<article><strong>'+tag+'</strong><h3>'+title+'</h3><p>'+intro+'</p><a href="#'+id+'">Read '+(stories?'story':'guide')+'</a></article>').join('')||'No matching guides. Try “ticket” or “Wi-Fi”.'}
cards(true);cards(false);$('#query').oninput=()=>cards(false);$('form').onsubmit=e=>e.preventDefault()
const data={tickets:[],lab:[],draft:''}
try{Object.assign(data,JSON.parse(localStorage.getItem('wii1')))}catch{}
function save(){try{localStorage.setItem('wii1',JSON.stringify(data))}catch{$('#notice').textContent='Storage unavailable. Changes last only until you reload.'}}
const notice='<p id="notice">Saved only in this browser. Use fictional details. Nothing is submitted or published.</p>'
function tickets(){
content.innerHTML=notice+'<form><label>Issue<input required maxlength="90" name="issue" pattern=".*\\S.*"></label><label>Priority <select name="priority"><option>P1 · Critical</option><option>P2 · High</option><option selected>P3 · Medium</option><option>P4 · Low</option></select></label><button class="solid">Create ticket</button></form><h3>Practice queue</h3><div id="queue"></div>'
const form=content.querySelector('form')
form.onsubmit=e=>{e.preventDefault();data.tickets.unshift({title:form.issue.value,priority:form.priority.value,status:'Open',notes:''});save();form.reset();draw()}
function draw(){
const q=$('#queue');q.textContent=data.tickets.length?'':'No tickets yet. Try “Headset microphone silent in meetings”.'
data.tickets.forEach((t,i)=>{
const el=document.createElement('div');el.className='ticket'
el.innerHTML='<b></b><label>Status <select><option>Open</option><option>In progress</option><option>Waiting</option><option>Resolved</option></select></label><label>Work notes and resolution<textarea rows="3" maxlength="3000"></textarea></label><button>Delete ticket</button>'
el.firstChild.textContent=t.priority+' · '+t.title
for(const [key,tag] of [['status','select'],['notes','textarea']]){const x=el.querySelector(tag);x.value=t[key];x.oninput=()=>{t[key]=x.value;save()}}
el.lastChild.onclick=()=>{if(confirm('Delete this practice ticket?')){data.tickets.splice(i,1);save();draw()}};q.append(el)})}draw()}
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
const tools={lab:['Virtual lab setup',lab],tickets:['Helpdesk ticketing system',tickets],draft:['Write a field note',draft]}
function route(){
const key=location.hash.slice(1)
if(Object.hasOwn(posts,key)){const [tag,title,...body]=posts[key];$('#heading').textContent=title;content.innerHTML=body.map(p=>'<p>'+p+'</p>').join('')+'<a href="#tickets">Practise on the ticket board</a>'}
else if(Object.hasOwn(tools,key)){$('#heading').textContent=tools[key][0];tools[key][1]()}
else{return dialog.close()}
if(!dialog.open)dialog.showModal();dialog.scrollTop=0;document.title=$('#heading').textContent+' | Women In IT'}
const home=document.title
dialog.onclose=()=>{document.title=home;const k=location.hash.slice(1);if(Object.hasOwn(posts,k)||Object.hasOwn(tools,k))history.replaceState(null,'',location.pathname+location.search)}
$('#closePanel').onclick=()=>dialog.close();window.onhashchange=route;route()

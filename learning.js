(()=>{
'use strict';
const $=id=>document.getElementById(id), modules=window.WII_MODULES;
const stages=[
 {name:'IT Fundamentals',title:'Build your IT foundation',intro:'Understand how enterprise IT works, then practice supporting users, devices and services. Start with the basics or explore any lesson that interests you.',exercise:'Start with a fictional employee’s access problem. Trace the enterprise infrastructure, choose the support team and record your first ticket.',href:'/ticketing',label:'Open ticket simulator',resources:[]},
 {name:'System',title:'Explore system administration',intro:'Start with directory administration. Practice user lifecycle, security groups, authentication, and Group Policy in the live DC01 environment. The remaining System curriculum is planned.',exercise:'Work through the Active Directory walkthrough with the interactive DC01 lab alongside the instructions.',href:'/active-directory-practice',label:'Start directory practice',resources:[['Active Directory practice','/active-directory-practice','Follow the guide and use the live lab on the same screen.'],['Server Practice Environment','/lab#directory','Open DC01 and explore the full fictional environment.'],['Microsoft Entra ID','/entra','Explore cloud identity and access.'],['PowerShell','/powershell/','Practice administration concepts.']]},
 {name:'Network',title:'Explore network infrastructure',intro:'The complete Network curriculum is planned. Use the existing fictional networking environment and walkthrough now.',exercise:'Compare connectivity and name resolution on a fictional client before investigating routing.',href:'/network',label:'Open network simulator',resources:[['Network simulator','/network','Explore network topology and connectivity.'],['DNS and DHCP troubleshooting','/dns-dhcp-troubleshooting','Practice isolating addressing and lookup issues.'],['Reference','/reference','Review networking support guides.']]},
 {name:'Security',title:'Explore secure IT operations',intro:'The complete Security curriculum is planned. Start with safe support practices and identity-related scenarios in the existing tools.',exercise:'Write a fictional ticket for unexpected MFA prompts. Record observed facts without credentials.',href:'/ticketing',label:'Open ticket simulator',resources:[['Security awareness','#module-security','Practice recognizing social engineering.'],['Microsoft Entra ID','/entra','Review cloud identity and access.'],['Reference','/reference','Explore incident and account support guidance.']]},
 {name:'DevOps',title:'Explore automation and delivery',intro:'The complete DevOps curriculum is planned. Build a foundation in command-line skills and automation using the existing study tools.',exercise:'Practice a read-only diagnostic command and describe how repeatable checks can help a support team.',href:'/powershell/',label:'Open PowerShell practice',resources:[['Command-line fundamentals','#module-cli','Review shell and scripting basics.'],['PowerShell','/powershell/','Explore introductory automation.'],['Practice hub','/practice','Browse the existing learning tools.']]},
 {name:'AI',title:'AI for IT support',intro:'Learn how AI can assist IT support while keeping people in control. Start with fundamentals, prompting, verification and privacy.',exercise:'Use the fictional AI practice exercises below. Review a suggested troubleshooting response before acting.',href:'#ai-practice',label:'Open AI practice',resources:[]}
];
const levels=[['Beginner','Understand technology'],['Intermediate','Explore enterprise operations'],['Advanced','Apply your knowledge']];
const storageKey='wii.fundamentals.v1', oldKey='wii.learning.v1';
let state={},old={},stageIndex=0, activeModule=null;
function unavailable(){$('save').textContent='Browser storage unavailable. Progress lasts until you leave this page.'}
function getState(key,fallback={}){try{const data=JSON.parse(localStorage.getItem(key)||'{}');return data&&typeof data==='object'&&!Array.isArray(data)?data:{}}catch{unavailable();return fallback}}
function save(key,data){try{localStorage.setItem(key,JSON.stringify(data))}catch{unavailable()}}
state=getState(storageKey);old=getState(oldKey);
const el=(tag,cls,content)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(content!=null)n.textContent=content;return n};
const link=(href,label)=>{const a=el('a','',label+' ↗');a.href=href;a.target='_blank';a.rel='noopener';return a};
const append=(parent,...parts)=>parent.append(...parts);
const modulesUI=new Map(),levelUI=[];
const stageLinks=stages.map((s,i)=>{let a=el('a');a.href='#stage-'+(i+1);let n=el('span','number','0'+(i+1)),label=el('span','',s.name);label.append(el('small'));a.append(n,label);$('stages').append(a);return a});
const mapNodes=[
 ['Internet / cloud','Cloud applications and public services use network connectivity. The organization’s connection to the internet traverses its network edge.'],
 ['Firewall / router','The router connects networks. The firewall enforces traffic rules at the boundary. A failed edge can affect many users.'],
 ['Core switch / LAN','Switches connect local endpoints and servers. A LAN or VLAN defines connectivity between approved local devices.'],
 ['DC01 · Identity','The fictional domain controller handles directory identity and authentication; DNS may support domain discovery.'],
 ['SRV01 · File service','A fictional server hosts shared files. Authentication alone does not guarantee permission to a share.'],
 ['PC01 · Workstation','A fictional employee uses local settings, identity and network connectivity to access services.'],
 ['IT service desk','The helpdesk is a people-and-process function, not a packet-routing device. It receives incidents, gathers evidence and routes work to the appropriate owner.']
];
function infrastructureMap(){
 const box=el('div','map');box.append(el('h4','','Explore the enterprise environment'));
 const grid=el('div','map-grid'),result=el('div','map-result');result.setAttribute('role','status');
 const buttons=[];
 mapNodes.forEach(([title,body],i)=>{
  if([1,2,3,6].includes(i))grid.append(el('div','map-arrow',i===6?'Support and escalation (not a network link)':'↓'));
  const b=el('button','map-node'+([0,1,2,5,6].includes(i)?' map-wide':''),title);b.type='button';b.setAttribute('aria-pressed','false');
  b.onclick=()=>{buttons.forEach(x=>x.setAttribute('aria-pressed',String(x===b)));result.replaceChildren(el('b','',title),el('p','',body))};
  buttons.push(b);grid.append(b);
 });
 box.append(grid,result);buttons[0].click();return box;
}
function renderModule(m,i,group){
 const d=el('details','module');d.id='module-'+m.id;
 const sum=el('summary');const title=el('span','module-title',m.title);title.append(el('small','',m.summary));
 const status=el('span','module-state');sum.append(el('span','module-num',String(i+1).padStart(2,'0')),title,status);d.append(sum);
 const body=el('div','module-body');
 body.append(el('h4','','Understand'));
 const dl=el('dl','concepts');m.concepts.forEach(([term,detail])=>{const row=el('div');row.append(el('dt','',term),el('dd','',detail));dl.append(row)});body.append(dl);
 body.append(el('h4','','Explore'),el('p','',m.scenario));
 if(m.id==='intro'||m.id==='infra')body.append(infrastructureMap());
 body.append(el('h4','','Practise'),el('p','',m.practice),link(m.link,m.linkLabel));
 body.append(el('h4','','Troubleshoot'));
 const scenario=el('div','scenario'),fs=el('fieldset'),legend=el('legend','',m.question);fs.append(legend);
 let correct=!!state[m.id],verified=!!state[m.id];
 const feedback=el('p','feedback');feedback.setAttribute('role','status');
 const inputs=m.choices.map((choice,n)=>{
  const label=el('label','choice'),r=el('input');r.type='radio';r.name='choice-'+m.id;r.value=String(n);label.append(r,el('span','',choice));fs.append(label);return r
 });
 const check=el('button','', 'Check my decision');check.type='button';scenario.append(fs,check,feedback);body.append(scenario);
 body.append(el('h4','','Verify'));
 const verify=el('details','verification');verify.append(el('summary','','Compare with the expected outcome'),el('p','',m.verify));body.append(verify);
 body.append(el('h4','','Apply'),el('p','',m.apply));
 const verifyLabel=el('label','verified'),cb=el('input');cb.type='checkbox';cb.checked=verified;verifyLabel.append(cb,el('span','','I tried the fictional exercise and compared my result with the expected outcome.'));body.append(verifyLabel);
 const done=el('button','solid module-done');done.type='button';body.append(done);
 const refresh=()=>{done.textContent=state[m.id]?'Mark incomplete':'Mark module complete';done.disabled=!state[m.id]&&!(correct&&verified);status.textContent=state[m.id]?'Complete ✓':''};
 if(correct){inputs[m.correct].checked=true;feedback.textContent='Completed previously. You can practice again.';feedback.classList.add('correct')}
 inputs.forEach(r=>r.onchange=()=>{correct=false;feedback.textContent='Check your new decision.';feedback.classList.remove('correct');refresh()});
 check.onclick=()=>{let selected=inputs.findIndex(r=>r.checked);if(selected<0){feedback.textContent='Choose an answer first.';return}correct=selected===m.correct;feedback.textContent=m.feedback[selected];feedback.classList.toggle('correct',correct);refresh()};
 cb.onchange=()=>{verified=cb.checked;refresh()};
 done.onclick=()=>{if(state[m.id]){delete state[m.id];verified=false;cb.checked=false}else if(correct&&verified){state[m.id]=true}else return;save(storageKey,state);update()};
 d.addEventListener('toggle',()=>{if(d.open&&!group.hidden){activeModule=m;$('exercise').textContent=m.practice;$('tool').href=m.link;$('tool').textContent=m.linkLabel+' ↗';document.dispatchEvent(new Event('wii-lesson-change'))}});
 d.append(body);group.append(d);modulesUI.set(m.id,{d,refresh});
 refresh();
}
levels.forEach(([name,desc],index)=>{
 const group=el('details','level');group.open=index===0;
 const sum=el('summary'),label=el('span','level-title',name),progress=el('small');
 label.append(el('small','',desc));sum.append(label,progress);group.append(sum);$('module-list').append(group);levelUI.push({group,progress});
 modules.slice(index*5,index*5+5).forEach((m,j)=>renderModule(m,index*5+j,group));
});
function update(){
 const count=modules.filter(m=>state[m.id]).length;
 $('count').textContent=count+' of 15 modules complete';$('fill').style.width=(count/15*100)+'%';$('fill').setAttribute('aria-valuenow',String(count));
 $('fund-progress').textContent=count+' of 15 modules complete · Self-paced practice';
 $('side-progress').textContent=stageIndex===0?count+' of 15 modules complete':stageIndex===1?'Directory administration available':stageIndex===5?'AI starter lessons available':'Full curriculum planned';
 stageLinks.forEach((a,i)=>{a.toggleAttribute('aria-current',i===stageIndex);if(i===stageIndex)a.setAttribute('aria-current','step');a.querySelector('small').textContent=i===0?(count===15?'Complete':count+' of 15 complete'):i===5?'AI starter lessons':'Explore existing tools'});
 levelUI.forEach(({progress},i)=>progress.textContent=modules.slice(i*5,i*5+5).filter(m=>state[m.id]).length+' / 5');
 modulesUI.forEach(ui=>ui.refresh());
 $('next').hidden=stageIndex!==0;
 $('next').textContent=count===15?'Explore System →':'Continue learning →';
}
const aiLessons=[
 ['AI fundamentals','Generative AI predicts and produces content from patterns. It can produce convincing but incorrect answers and does not replace verified documentation.','A fictional AI assistant claims that a DNS issue requires reinstalling Windows. What should you do?','Check the symptoms, test name resolution and consult trusted documentation before considering any disruptive change.'],
 ['Prompt engineering','Give the assistant a goal, fictional context, constraints and a requested output format. Never provide actual credentials or personal ticket data.','Write a prompt requesting read-only checks for a fictional PC that cannot reach an internal website.','Ask for ordered read-only checks, expected observations and conditions for escalation.'],
 ['AI-assisted ticket triage','Use AI to help summarize incidents, suggest categories and draft updates. The technician remains responsible for priority, accuracy and approval.','A fictional employee cannot open email, but colleagues can. Draft a ticket summary.','Separate observed facts from hypotheses, record impact and propose the next non-destructive check.'],
 ['Verify AI recommendations','Confirm commands, paths, permissions and effects using vendor documentation and an authorized sandbox.','An AI response recommends deleting all DNS records to fix one lookup. How should you respond?','Reject the blanket change. Inspect the affected record and compare with a known working configuration.'],
 ['Responsible AI and privacy','Protect sensitive data, respect permissions and disclose relevant limitations. Treat pasted logs and AI output as untrusted.','A colleague asks you to paste a real employee password into a public chatbot.','Decline, use a fictional example, follow organizational policy and report exposure through the approved process.']
];
function renderAI(){
 const container=el('div','stage-resources');container.id='ai-practice';
 $('stage-preview').append(el('h3','','AI starter lessons'),el('p','','Five self-paced fictional exercises. This is a study guide, not a live AI integration. Complete each exercise mentally or in your own notes.'),container);
 aiLessons.forEach(([title,concept,task,answer],i)=>{const d=el('details','level');d.append(el('summary','',String(i+1).padStart(2,'0')+' · '+title));const body=el('div','studybody');body.append(el('h4','','Understand'),el('p','',concept),el('h4','','Practise'),el('p','',task));const check=el('details','compare');check.append(el('summary','','Compare your answer'),el('p','',answer));body.append(check);d.append(body);container.append(d);});
 $('stage-preview').append(el('p','','Your existing 15-module IT Fundamentals progress remains unchanged. AI exercises do not alter that progress meter.'));
}
function showStage(i,focus){
 stageIndex=i;activeModule=null;
 const s=stages[i];$('step').textContent='Stage 0'+(i+1)+' · '+s.name;$('title').textContent=s.title;$('intro').textContent=s.intro;$('exercise').textContent=s.exercise;
 $('tool').href=s.href;$('tool').textContent=s.label+(i===5?' →':' ↗');$('tool').target=i===5?'_self':'_blank';
 $('fundamentals').hidden=i!==0;$('legacy').hidden=i!==0;$('stage-preview').hidden=i===0;
 $('stage-preview').replaceChildren();
 if(i===5){renderAI();}else if(i){const page=el('div','stage-resources');s.resources.forEach(([title,href,desc])=>{const a=el('a','',title+' →');a.href=href;const sub=el('span','',desc);a.append(sub);page.append(a)});$('stage-preview').append(el('h3','','Available practice'),page)}
 update();if(focus){$('title').focus({preventScroll:true});$('lesson').scrollIntoView({block:'start'})}document.dispatchEvent(new Event('wii-lesson-change'));
}
function openModule(id,focus){const ui=modulesUI.get(id);if(!ui)return;showStage(0,false);ui.d.parentElement.open=true;ui.d.open=true;activeModule=modules.find(m=>m.id===id);$('exercise').textContent=activeModule.practice;$('tool').href=activeModule.link;$('tool').textContent=activeModule.linkLabel+' ↗';document.dispatchEvent(new Event('wii-lesson-change'));if(focus){ui.d.querySelector('summary').focus({preventScroll:true});ui.d.scrollIntoView({block:'start'})}}
function navigate(focus){const hash=location.hash;let m=hash.match(/^#stage-([1-6])$/);if(m){showStage(Number(m[1])-1,focus);return}
 m=hash.match(/^#module-([a-z]+)$/);if(m&&modulesUI.has(m[1])){openModule(m[1],focus);return}
 if(!focus)showStage(0,false);
}
$('tool').addEventListener('click',e=>{if(stageIndex===5){e.preventDefault();$('ai-practice')?.scrollIntoView({block:'start'});}});
$('next').onclick=()=>{const n=modules.find(m=>!state[m.id]);if(!n){location.hash='stage-2';return}const target='#module-'+n.id;if(location.hash===target)openModule(n.id,true);else location.hash=target};
const legacyCases=[...document.querySelectorAll('[data-case]')];function tally(){$('studied').textContent=legacyCases.filter(c=>c.checked).length+' of '+legacyCases.length+' cases practiced · Optional study'}
let pendingOld={};
function applyLegacyCases(){legacyCases.forEach(c=>{c.checked=!!old['case'+c.dataset.case]});tally()}
function refreshLegacyCases(){old={...getState(oldKey,old),...pendingOld};applyLegacyCases()}
legacyCases.forEach(c=>{const k='case'+c.dataset.case;c.onchange=()=>{pendingOld[k]=c.checked;old={...getState(oldKey,old),...pendingOld};try{localStorage.setItem(oldKey,JSON.stringify(old));pendingOld={}}catch{unavailable()}applyLegacyCases()}});applyLegacyCases();
window.addEventListener('storage',e=>{if(e.key===oldKey||e.key===null)refreshLegacyCases()});
window.addEventListener('pageshow',refreshLegacyCases);
function filterTools(){let selected=$('symptom').value,count=0;document.querySelectorAll('#desktop [data-issue]').forEach(d=>{d.hidden=!!selected&&d.dataset.issue!==selected;if(!d.hidden)count++});$('matches').textContent=count+' '+(count===1?'tool':'tools')+' · Select a tool for instructions'}
$('symptom').onchange=filterTools;filterTools();
// The learning-only Max tutor reads the current module and all original curriculum notes.
window.WIIFundamentals={current:()=>activeModule,stage:()=>stageIndex,notes:()=>modules.map(m=>[m.title,m.concepts.map(c=>c[0]+': '+c[1]).join('\n\n'),m.scenario,m.verify])};
window.addEventListener('hashchange',()=>navigate(true));navigate(false);
})();


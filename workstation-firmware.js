/* Original WII browser firmware training simulator. No hardware access. */
(function(root){
'use strict';
const definitions=[
 ['post','Power-on and POST','Power on a PC and watch the hardware checks.'],
 ['uefi','BIOS / UEFI','Configure firmware settings and save the changes.'],
 ['security','Secure Boot and TPM','Test boot trust and TPM readiness.'],
 ['boot','Boot device selection','Connect media and set boot priority.'],
 ['startup','Bootloader and startup','Launch the OS and troubleshoot startup failures.'],
 ['diagnostics','Diagnostics','Run component tests and resolve a hardware fault.']
];
const devices={ssd:'Internal NVMe SSD',usb:'USB installation media',net:'Network (PXE)'};
const faults={none:'No fault',ram:'Memory not detected',cpu:'CPU fan not detected',disk:'SSD not detected',loader:'Bootloader damaged',os:'OS startup failure'};
// Context-sensitive guide for the four available POST hardware conditions.
const postGuides={
 none:{title:'No hardware fault selected',what:'No hardware fault is injected. With all device controllers enabled, CPU cooling, RAM and SSD should be detected normally.',causes:'No hardware fault is injected. A disabled storage controller, operating-system or bootloader issue may still exist separately.',steps:['Select Power on or Restart / run POST.','Confirm CPU fan, Memory and Storage detection each report OK.'],verify:'Expected result: POST passed. If Windows still does not start, investigate boot device selection and startup.'},
 ram:{title:'Memory (RAM) not detected',what:'The firmware cannot initialize or recognize the installed RAM. In this simulation POST stops at the memory check.',causes:'A loose or incorrectly seated DIMM, wrong slot, incompatible memory type, failed RAM module or motherboard slot.',steps:['Power off the PC. On real hardware, unplug the power and follow the service manual and ESD precautions.','Reseat compatible RAM in the motherboard’s recommended slot. If necessary test one known-good module at a time.','Power on and rerun POST; if the fault persists, isolate the module or slot and escalate.'],verify:'Memory should report OK and the firmware should show the expected capacity (16 GB in PC01).',action:'Reseat memory (simulation)',source:['ASUS motherboard installation guide','https://dlcdnets.asus.com/pub/ASUS/mb/13MANUAL/Q_MB_Installation_Guide_EM_WEB.pdf']},
 cpu:{title:'CPU fan not detected',what:'Firmware does not receive the expected fan-speed signal. PC01 stops during the CPU fan check to represent a cooling fault; real computers may show a warning instead.',causes:'A loose fan connector, connection to the wrong header, blocked or failed fan, or a fan speed below the detection limit.',steps:['Power off the PC. On real hardware, unplug power and allow components to cool before servicing.','Check the cooler connection to the correct CPU_FAN header and inspect for obstruction or fan damage. Follow the cooler manual for liquid-cooling systems.','Reconnect or replace a faulty fan, then power on and check the fan RPM and CPU temperature in firmware.'],verify:'CPU fan should report OK. Do not continue using a real PC with failed cooling or an overheating warning.',action:'Reconnect CPU fan (simulation)',source:['ASUS CPU fan POST guidance','https://www.asus.com/au/support/faq/1006064/']},
 disk:{title:'SSD not detected',what:'The firmware cannot locate the internal storage device. PC01 can pass POST but reports that no internal drive was detected; the OS may not boot.',causes:'An improperly seated M.2 SSD, loose SATA data/power connector, unsupported slot or interface, or a failed drive.',steps:['Power off the PC. On real hardware, unplug power and follow the service manual and ESD precautions.','Check the SSD’s slot compatibility. Reseat the M.2 drive or check the SATA data and power connections.','Power on, confirm storage detection in UEFI and run diagnostics. If still missing, escalate; protect existing data and do not format the drive as a troubleshooting step.'],verify:'Storage detection should report OK and the drive should appear in BIOS / UEFI. Test booting from the internal SSD.',action:'Reconnect SSD (simulation)',source:['Dell SSD troubleshooting','https://www.dell.com/support/contents/en-bg/article/product-support/self-support-knowledgebase/data-storage-backup-and-recovery/hard-drive-ssd-issues']}
};
const defaults=()=>({mode:'UEFI',secure:true,tpm:true,fast:false,numlock:true,logo:true,usbEnabled:true,netEnabled:true,storageEnabled:true,virtualization:true,netProtocol:'IPv4',order:['ssd','usb','net'],usb:false,trust:true,network:false,fault:'none',powered:false,post:'',boot:'',trace:[],tests:{},date:'2027-01-02',time:'09:00'});
function health(s,id){return !(id==='ram'&&s.fault==='ram'||id==='cpu'&&s.fault==='cpu'||id==='disk'&&(s.fault==='disk'||s.storageEnabled===false));}
function postCheck(s){const steps=[['CPU fan',health(s,'cpu')],['Memory',health(s,'ram')],['Storage detection',health(s,'disk')]];const fail=steps.find(([label,ok])=>!ok&&label!=='Storage detection');return {steps,ok:!fail,message:fail?'POST stopped: '+fail[0]+' check failed.':steps[2][1]?'POST passed.':'POST passed; no internal drive detected.'};}
function bootCheck(s,override){
 const p=postCheck(s),trace=[p.message];
 if(!p.ok)return {ok:false,trace,message:p.message};
 if(s.fast)trace.push('Fast Boot: optional extended checks skipped');
 trace.push('NumLock: '+(s.numlock?'On':'Off'),'Startup logo: '+(s.logo?'Enabled':'Disabled'));
 const list=override?[override]:s.order;
 let device=null,blocked=false;
 for(const id of list){
  if(id==='ssd'&&!health(s,'disk')||id==='usb'&&(!s.usb||s.usbEnabled===false)||id==='net'&&(!s.network||s.netEnabled===false||s.netProtocol==='IPv6')){trace.push(devices[id]+': unavailable');continue;}
  if(id==='usb'&&s.mode==='UEFI'&&s.secure&&!s.trust){trace.push('USB: signature rejected by Secure Boot');blocked=true;continue;}
  if(s.mode==='Legacy'&&id==='usb'){trace.push('USB: training installation media requires UEFI');continue;}
  if(s.mode==='Legacy'&&id==='ssd'){trace.push('SSD: this lab image uses UEFI/GPT');continue;}
  device=id;trace.push(devices[id]+': selected');break;
 }
 if(!device)return {ok:false,trace,message:blocked?'Boot blocked: untrusted media.':'No bootable device found.'};
 if(device==='usb'){trace.push('Installer loaded');return {ok:true,device,trace,message:'Installation media started.'};}
 if(device==='net'){trace.push('PXE IPv4 service answered');return {ok:true,device,trace,message:'Network deployment environment started.'};}
 if(s.fault==='loader'){trace.push('Boot manager: damaged');return {ok:false,device,trace,message:'Boot manager could not load.'};}
 trace.push('Boot manager loaded');
 if(s.fault==='os'){trace.push('OS initialization failed');return {ok:false,device,trace,message:'Startup repair required.'};}
 trace.push('OS initialized','Sign-in screen ready');return {ok:true,device,trace,message:'Windows training sign-in is ready.'};
}
function move(order,id,dir){const i=order.indexOf(id),j=i+dir;if(i<0||j<0||j>=order.length)return order.slice();const arr=order.slice();[arr[i],arr[j]]=[arr[j],arr[i]];return arr;}
const api={definitions,defaults,postCheck,bootCheck,move,health,postGuides};
if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
const el=(tag,cls,content)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(content!==undefined)x.textContent=content;return x;};
const btn=(label,fn,cls='ws-secondary')=>{const x=el('button',cls,label);x.type='button';x.onclick=fn;return x;};
const div=(cls,...children)=>{const x=el('div',cls);x.append(...children);return x;};
function mount(target,art){
 let s=defaults(),draft=null,screen='',message='',selectedBoot='ssd',result=null;
 const persistKey='wii-firmware-training-v1';
 try{const v=JSON.parse(sessionStorage.getItem(persistKey)||'null');if(v&&Array.isArray(v.order)&&v.order.length===3&&new Set(v.order).size===3&&v.order.every(i=>Object.hasOwn(devices,i))){s={...defaults(),...v};if(!Object.hasOwn(faults,s.fault))s.fault='none';}}catch{}
 const save=()=>{try{sessionStorage.setItem(persistKey,JSON.stringify(s));}catch{}};
 const refresh=(msg='')=>{message=msg;save();render();};
 const pic=(id,label)=>{const x=el('img');x.src=art[id]||'';x.alt=label;return x;};
 const status=(text,kind='')=>{const x=el('span','fw-tag',text);x.dataset.kind=kind;return x;};
 const field=(label,control)=>{const x=el('label','fw-field');x.append(el('span','',label),control);return x;};
 const select=(options,value,onchange)=>{const x=el('select');for(const [id,label] of options){const o=el('option','',label);o.value=id;x.append(o);}x.value=value;x.onchange=()=>onchange(x.value);return x;};
 const toggle=(value,onchange)=>select([['true','Enabled'],['false','Disabled']],String(value),v=>onchange(v==='true'));
 const readout=(label,value)=>div('fw-readout',el('span','',label),el('strong','',value));
 function meter(label,ok){return div('fw-readout',el('span','',label),status(ok?'PASS':'FAIL',ok?'ok':'bad'));}
 function mini(id){
  const x=el('div','fw-mini fw-mini-'+id);x.setAttribute('aria-hidden','true');
  if(id==='post'){x.append(div('fw-mini-monitor',el('span','','WII • POST'),el('strong','','CPU ✓   RAM ✓'),el('small','','Storage detected')));x.append(pic('case',''));}
  if(id==='uefi'){x.append(el('strong','','WII Firmware Setup'),div('fw-mini-tabs',el('span','','Main'),el('span','','Advanced'),el('span','','Boot'),el('span','','Security'),el('span','','Exit')),readout('Boot mode','UEFI'),readout('Memory','16 GB'),readout('Boot priority','NVMe SSD'));}
  if(id==='security'){x.append(el('strong','fw-mini-shield','✓'),el('strong','','Secure Boot'),status('Trusted','ok'),readout('TPM','2.0 Ready'));}
  if(id==='boot'){x.append(el('strong','','Boot options'));for(const [i,name] of Object.values(devices).entries())x.append(readout('0'+(i+1),name));}
  if(id==='startup'){x.append(el('span','fw-start-logo','WII'),el('strong','','Starting workstation'),div('fw-mini-progress',el('span')),el('small','','Boot manager → OS'));}
  if(id==='diagnostics'){x.append(el('strong','','Hardware diagnostics'),div('fw-mini-diagnostic',pic('ram',''),div('',meter('Memory',true),meter('Storage',true),meter('CPU fan',false))));}
  return x;
 }
 function home(){
  target.replaceChildren();const h=div('ws-section-head',div('',el('h2','','Firmware and Boot'),el('p','','Explore the startup sequence and practise each tool in a simulated workstation.')));h.append(btn('Reset firmware lab',()=>{if(confirm('Reset simulated firmware and boot state?')){s=defaults();draft=null;result=null;refresh('Lab reset.');}}));target.append(h);
  const grid=el('div','fw-grid');for(const [id,title,desc] of definitions){const card=btn('',()=>{screen=id;draft=id==='uefi'?{...s,order:[...s.order]}:null;message='';render();target.querySelector('.fw-back')?.focus();},'fw-card');card.append(mini(id),el('strong','',title),el('p','',desc),el('span','fw-launch','Open simulator →'));grid.append(card);}target.append(grid);
  if(message)target.append(el('p','fw-feedback',message));
 }
 function shell(title,subtitle){
  target.replaceChildren();const back=btn('← Firmware and Boot',()=>{screen='';draft=null;message='';render();},'ws-secondary fw-back');const head=div('ws-section-head',div('',el('h2','',title),el('p','',subtitle)),back);target.append(head);
  const area=el('div','fw-workspace'),visual=el('section','fw-console'),controls=el('section','ws-panel fw-controls');visual.append(div('fw-titlebar',el('span','','WII • PC01'),status('Simulation')));area.append(visual,controls);target.append(area);
  if(message){const m=el('p','fw-feedback',message);m.setAttribute('role','status');target.append(m);}return {visual,controls};
 }
 function panel(visual,title,...children){visual.append(el('h3','',title),div('fw-console-body',...children));}
 function openPost(){
  const {visual,controls}=shell('Power-on and POST','Observe the power-on self-test before an operating system starts.');
  const p=postCheck(s),screenBody=div('fw-monitor',el('strong','','PC01 · POST'),el('p','',s.powered?s.post||'Power applied.':'System powered off'));
  if(s.powered&&s.post)for(const [label,ok] of p.steps){if(!p.ok&&label!=='CPU fan'&&!health(s,'cpu'))break;screenBody.append(readout(label,ok?'OK':'FAULT'));if(!ok&&label==='Memory')break;}
  panel(visual,'Workstation',div('fw-machine',screenBody,pic('case','Desktop tower')));
  const condition=Object.hasOwn(postGuides,s.fault)?s.fault:'none';
  controls.append(el('h3','','Power controls'),btn(s.powered?'Power off':'Power on',()=>{s.powered=!s.powered;s.post=s.powered?postCheck(s).message:'';s.boot='';s.trace=[];refresh(s.powered?s.post:'System powered off.');},'ws-primary'),btn('Restart / run POST',()=>{s.powered=true;s.post=postCheck(s).message;s.boot='';s.trace=[];refresh(s.post);}),el('h3','','Practice fault'),field('Hardware condition',select(Object.entries(faults).slice(0,4),condition,v=>{s.fault=v;s.tests={};s.powered=false;s.post='';s.boot='';s.trace=[];refresh('Fault configured. Power on to test.');})));
  const g=postGuides[condition],guide=el('section','fw-fault-guide');
  guide.setAttribute('aria-label','Troubleshooting guidance for '+g.title);
  guide.append(div('fw-fault-title',el('h3','',g.title),status(condition==='none'?'Normal':'Fault',condition==='none'?'ok':'bad')));
  const block=(label,body)=>div('fw-fault-block',el('h4','',label),el('p','',body));
  guide.append(block('What this means',g.what),block('Possible causes',g.causes));
  const steps=el('ol');g.steps.forEach(step=>steps.append(el('li','',step)));
  guide.append(div('fw-fault-block',el('h4','','Suggested resolution'),steps),block('Verify the fix',g.verify));
  if(g.action){
   const fix=btn(g.action,()=>{if(s.powered||s.fault!==condition)return;s.fault='none';s.tests={};s.post='';s.boot='';s.trace=[];refresh('Simulated repair applied. Power on and run POST to verify the fix.');});
   fix.disabled=s.powered;guide.append(fix,el('small','fw-fault-hint',s.powered?'Power off before applying the simulated hardware repair.':'Apply the simulated repair, then power on to verify.'));
  }
  if(g.source){const a=el('a','fw-fault-source',g.source[0]);a.href=g.source[1];a.target='_blank';a.rel='noopener noreferrer';guide.append(a);}
  controls.append(guide);
 }
 function openUefi(){
  if(root.WIIUefi){root.WIIUefi.mount(target,{state:s,defaults,bootCheck,health,onCommit:(next,boot)=>{
   s={...s,...next,order:[...next.order]};s.boot=boot?.message||'';s.trace=boot?.trace||[];if(boot){s.powered=true;s.post=postCheck(s).message;}save();
  },onExit:msg=>{screen='';draft=null;refresh(msg);}});return;}
  if(!draft)draft={...s,order:[...s.order]};
  const {visual,controls}=shell('BIOS / UEFI setup','Change virtual firmware configuration, then save or discard it.');
  panel(visual,'Firmware Setup',div('fw-firmware-tabs',el('span','','System'),el('span','','Configuration')),readout('Processor','x86-64 training CPU'),readout('Memory',health(s,'ram')?'16 GB':'Not detected'),readout('Storage',health(s,'disk')?'512 GB NVMe':'Not detected'),readout('Boot mode',draft.mode),readout('System date / time',draft.date+' '+draft.time),readout('Secure Boot',draft.mode==='UEFI'&&draft.secure?'Enabled':'Disabled'),readout('Primary boot device',devices[draft.order[0]]));
  const date=el('input');date.type='date';date.value=draft.date;date.onchange=()=>{if(date.value){draft.date=date.value;render();}};
  const time=el('input');time.type='time';time.value=draft.time;time.onchange=()=>{if(time.value){draft.time=time.value;render();}};
  controls.append(el('h3','','Firmware settings'),field('Boot mode',select([['UEFI','UEFI'],['Legacy','Legacy (CSM concept)']],draft.mode,v=>{draft.mode=v;if(v==='Legacy')draft.secure=false;render();})),field('System date',date),field('System time',time),field('First boot device',select(Object.entries(devices),draft.order[0],v=>{draft.order=[v,...draft.order.filter(x=>x!==v)];render();})),btn('Save & apply',()=>{s={...s,...draft};draft={...s,order:[...s.order]};s.boot='';s.trace=[];refresh('Firmware settings saved. Restart to test the new boot configuration.');},'ws-primary'),btn('Discard changes',()=>{draft={...s,order:[...s.order]};refresh('Unsaved changes discarded.');}),btn('Load firmware defaults',()=>{const d=defaults();draft={...s,mode:d.mode,secure:d.secure,tpm:d.tpm,order:d.order,date:d.date,time:d.time};render();}));
 }
 function openSecurity(){
  const {visual,controls}=shell('Secure Boot and TPM','Practise trust checks using fictional installation media.');
  panel(visual,'Security configuration',div('fw-security-hero',el('strong','fw-shield',s.secure&&s.mode==='UEFI'?'✓':'!'),el('strong','',s.secure&&s.mode==='UEFI'?'Secure Boot enabled':'Secure Boot inactive')),readout('Firmware mode',s.mode),readout('TPM 2.0',s.tpm?'Ready':'Disabled'),readout('Selected USB signature',s.trust?'Trusted':'Untrusted'),readout('TPM readiness',s.tpm?'Available for supported security features':'Not available'));
  const secure=toggle(s.secure,v=>{s.secure=v;refresh('Secure Boot setting updated.');});secure.disabled=s.mode!=='UEFI';
  controls.append(field('Secure Boot',secure),field('TPM 2.0',toggle(s.tpm,v=>{s.tpm=v;refresh('TPM setting updated.');})),field('USB signature',select([['true','Trusted training media'],['false','Untrusted training media']],String(s.trust),v=>{s.trust=v==='true';refresh('USB signature changed.');})),btn('Test USB boot',()=>{s.usb=true;result=bootCheck(s,'usb');s.trace=result.trace;s.boot=result.message;refresh(result.message);},'ws-primary'),el('p','ws-help','TPM and Secure Boot are separate features. Do not disable security on a real PC just to boot untrusted media.'));if(s.boot)visual.append(div('fw-log',el('strong','','Last boot result'),el('p','',s.boot)));
 }
 function openBoot(){
  const {visual,controls}=shell('Boot device selection','Reorder startup devices or choose a one-time boot override.');
  const list=el('div','fw-boot-list');s.order.forEach((id,i)=>{const row=div('fw-boot-row',el('span','fw-rank',String(i+1)),el('strong','',devices[id]),status(id==='ssd'?health(s,'disk')?'Detected':'Missing':id==='usb'?s.usb?'Connected':'Disconnected':s.network?'Available':'Unavailable'));list.append(row);});
  panel(visual,'Boot priority',list,el('p','ws-help','The next normal boot tries devices in the saved order.'));
  for(const id of s.order){const i=s.order.indexOf(id),up=btn('↑',()=>{s.order=move(s.order,id,-1);refresh('Boot priority saved.');}),down=btn('↓',()=>{s.order=move(s.order,id,1);refresh('Boot priority saved.');});up.disabled=i===0;down.disabled=i===2;up.setAttribute('aria-label','Move '+devices[id]+' up');down.setAttribute('aria-label','Move '+devices[id]+' down');controls.append(div('fw-sort',el('span','',devices[id]),up,down));}
  controls.append(btn(s.usb?'Disconnect USB':'Connect USB',()=>{s.usb=!s.usb;refresh('USB media '+(s.usb?'connected.':'disconnected.'));}),btn(s.network?'Disconnect PXE':'Connect PXE',()=>{s.network=!s.network;refresh('Network boot '+(s.network?'available.':'unavailable.'));}),field('One-time boot device',select(Object.entries(devices),selectedBoot,v=>{selectedBoot=v;})),btn('Boot selected device',()=>runBoot(selectedBoot),'ws-primary'),btn('Boot using priority',()=>runBoot()),el('p','ws-help','A one-time selection does not change the saved priority.'));
  if(s.boot)visual.append(div('fw-log',el('strong','','Last result'),el('p','',s.boot),...s.trace.map(x=>el('small','',x))));
 }
 function runBoot(id){result=bootCheck(s,id);s.powered=true;s.post=postCheck(s).message;s.boot=result.message;s.trace=result.trace;refresh(result.message);}
 function openStartup(){
  const {visual,controls}=shell('Bootloader and startup','Trace firmware, boot manager and OS initialization; practise repair.');
  const steps=['Power-on','POST','Boot device','Boot manager','Operating system','Sign-in'];
  const screen=div('fw-start-screen',...(s.logo?[el('span','fw-start-logo','WII')]:[]),el('h3','',s.boot||'Ready to start'),el('p','',s.trace.length?'Startup trace recorded below.':'Select Start workstation to begin.'));
  const completed=[s.powered,s.trace.some(t=>t.startsWith('POST passed')),s.trace.some(t=>t.endsWith(': selected')),s.trace.includes('Boot manager loaded'),s.trace.includes('OS initialized'),s.trace.includes('Sign-in screen ready')];
  const path=el('div','fw-start-steps');steps.forEach((step,i)=>{const e=el('span','',(completed[i]?'✓ ':'')+step);e.dataset.done=String(Boolean(completed[i]));path.append(e);});panel(visual,'Startup monitor',screen,path,div('fw-log',...s.trace.map(x=>el('small','',x))));
  controls.append(field('Startup fault',select([['none','No fault'],['loader','Damaged boot manager'],['os','OS startup failure'],['disk','Missing SSD']],['none','loader','os','disk'].includes(s.fault)?s.fault:'none',v=>{s.fault=v;s.tests={};s.boot='';s.trace=[];refresh('Scenario set. Start the workstation.');})),btn('Start workstation',()=>runBoot(),'ws-primary'),btn('Repair boot manager',()=>{if(s.fault==='loader'){s.fault='none';s.tests={};s.boot='';s.trace=[];refresh('Boot manager repaired. Restart to verify.');}else refresh('No boot manager fault to repair.');}),btn('Run startup repair',()=>{if(s.fault==='os'){s.fault='none';s.tests={};s.boot='';s.trace=[];refresh('Startup issue repaired. Restart to verify.');}else refresh('Startup repair found no OS initialization fault.');}),btn('Reconnect internal SSD',()=>{if(s.fault==='disk'){s.fault='none';s.tests={};s.boot='';s.trace=[];refresh('Internal SSD detected. Restart to verify.');}else refresh('SSD already detected.');}));
 }
 function openDiagnostics(){
  const {visual,controls}=shell('Hardware diagnostics','Run tests, identify a fault, perform the correct repair, then retest.');
  const grid=el('div','fw-diag-grid');for(const [id,label,asset] of [['ram','Memory','ram'],['disk','Storage','ssd'],['cpu','CPU fan','cooler']]){const checked=s.tests[id];grid.append(div('fw-diag-item',pic(asset,label),el('strong','',label),status(checked===undefined?'Not tested':checked?'PASS':'FAIL',checked===undefined?'':checked?'ok':'bad'),btn('Test '+label,()=>{s.tests[id]=health(s,id);refresh(label+' test '+(s.tests[id]?'passed.':'failed.'));})));}
  panel(visual,'Diagnostic utility',grid);
  controls.append(el('h3','','Fault scenario'),field('Select a scenario',select([['none','Healthy PC'],['ram','PC fails to POST'],['cpu','Fan warning at power-on'],['disk','Boot disk missing']],['none','ram','cpu','disk'].includes(s.fault)?s.fault:'none',v=>{s.fault=v;s.tests={};s.powered=false;s.post='';s.boot='';s.trace=[];refresh('Scenario loaded. Run diagnostic tests.');})),btn('Run all tests',()=>{for(const id of ['ram','disk','cpu'])s.tests[id]=health(s,id);refresh('Diagnostics complete. Review the results.');},'ws-primary'));
  for(const [id,label] of [['ram','Reseat memory'],['disk','Reconnect SSD'],['cpu','Reconnect CPU fan']])controls.append(btn(label,()=>{if(s.fault!==id){refresh('That action did not resolve the current condition.');return;}s.fault='none';s.tests={};s.post='';s.boot='';s.trace=[];refresh(label+' completed. Run tests again to verify.');}));
  if(Object.keys(s.tests).length===3&&Object.values(s.tests).every(Boolean))controls.append(status('All diagnostics passed','ok'));
 }
 function render(){if(!screen){home();return;}({post:openPost,uefi:openUefi,security:openSecurity,boot:openBoot,startup:openStartup,diagnostics:openDiagnostics}[screen]||home)();}
 render();
}
root.WIIFirmware={mount};
})(typeof window==='undefined'?globalThis:window);

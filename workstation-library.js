/* WII original educational workstation curriculum. No real hardware or OS operation. */
(function(root){
'use strict';
const parts=[
 {id:'case',name:'Computer chassis',short:'Chassis',role:'Houses and supports all parts.',spec:'Example: ATX tower with compatible board mounting, expansion slots and airflow.',issues:['Blocked airflow or dust','Incorrect board standoffs','Insufficient component clearance'],guide:'Select the chassis. Identify motherboard standoffs, power supply bay and expansion slots.',requires:[]},
 {id:'board',name:'Motherboard',short:'Motherboard',role:'Connects processor, memory, storage and peripherals.',spec:'Example: ATX board; matching CPU socket, DDR memory generation, M.2 and PCIe slots.',issues:['No POST from loose power or incorrect standoffs','Wrong CPU or memory compatibility','Damaged socket or connectors'],guide:'Match the chassis standoffs and board layout; install the simulated motherboard.',requires:['case']},
 {id:'cpu',name:'Processor (CPU)',short:'CPU',role:'Executes instructions and processes data.',spec:'Example: x86-64 desktop CPU; matching socket, firmware support, cooler and power requirements.',issues:['Overheating','High CPU utilization','Socket or firmware incompatibility'],guide:'Choose a compatible CPU. Align its orientation mark with the simulated socket and seat it.',requires:['board']},
 {id:'ram',name:'Memory (RAM)',short:'RAM',role:'Temporary working memory for running programs.',spec:'Example: compatible DDR4 or DDR5 DIMMs; match board generation and supported capacity.',issues:['No POST with unseated memory','Memory errors or crashes','Wrong DIMM generation'],guide:'Match the DIMM type and slot notch. Install in the designated memory slots.',requires:['board']},
 {id:'ssd',name:'Storage (SSD)',short:'SSD',role:'Stores operating system, applications and data persistently.',spec:'Example: M.2 NVMe SSD; matching interface, keying and supported size.',issues:['Drive not detected','Boot device missing','Slow or failing storage'],guide:'Select a supported storage interface and attach the SSD to its simulated connector.',requires:['board']},
 {id:'psu',name:'Power supply (PSU)',short:'Power supply',role:'Converts input power into regulated DC power for components.',spec:'Example: ATX PSU with appropriate wattage, connectors and physical fit.',issues:['No power','Unexpected shutdown under load','Connector not seated'],guide:'Place the PSU in its bay. The power cabling check is completed after installation.',requires:['case']},
 {id:'cooler',name:'Cooling system',short:'Cooling',role:'Moves heat away from the processor and other parts.',spec:'Example: socket-compatible air cooler with sufficient clearance and fan header.',issues:['High temperatures','Fan not spinning','Thermal throttling'],guide:'Install the compatible cooler after the CPU. Check the simulated fan connection.',requires:['cpu']},
 {id:'gpu',name:'Graphics card (GPU)',short:'Graphics',role:'Renders graphics and can provide monitor outputs.',spec:'Example: PCIe graphics card; check slot, case clearance and power capacity. Some PCs use integrated graphics.',issues:['No display','Driver errors','Overheating or artifacts'],guide:'Place the card in the compatible expansion slot. Verify required auxiliary power in the cable check.',requires:['board','case']},
 {id:'nic',name:'Network adapter (NIC)',short:'Network adapter',role:'Connects a workstation to a network.',spec:'Example: PCIe Ethernet adapter; many systems already include integrated network controllers.',issues:['Disconnected cable or link','Missing driver','Incorrect IP configuration'],guide:'Place the adapter in a compatible expansion slot. Check the network link during workstation setup.',requires:['board','case']}
];
const byId=Object.fromEntries(parts.map(p=>[p.id,p]));
const modules={
 firmware:{title:'Firmware and Boot',intro:'Understand the sequence between applying power and starting the operating system.',cards:[
 ['Power-on and POST','Firmware checks essential hardware and reports startup errors.','Run the hardware bench POST check to practise interpreting a simulated result.'],
 ['BIOS / UEFI','Firmware initializes components and selects a boot device. Modern PCs generally use UEFI.','Identify boot order, date/time, storage detection and firmware setup.'],
 ['Secure Boot and TPM','Secure Boot helps verify trusted boot software; TPM supports protected security operations.','Understand the concepts before changing settings; avoid altering actual firmware.'],
 ['Boot device selection','Firmware chooses a bootable device such as a system disk or installation medium.','Recognize missing boot media and incorrect boot priority.'],
 ['Bootloader and startup','The boot manager loads the operating system, which initializes drivers and services.','Distinguish firmware, bootloader and operating system failures.'],
 ['Diagnostics','POST codes, indicators and firmware diagnostics can help isolate startup problems.','Use the actual model documentation for real devices; simulations use fictional examples.']]},
 os:{title:'Operating System',intro:'Installation, recovery and re-imaging are separate lifecycle tasks. These first-release lessons are reference walkthroughs, not an OS installer.',cards:[
 ['Installation media','A trusted ISO or bootable USB provides the installation environment.','Identify appropriate edition, architecture and boot mode.'],
 ['Disk preparation','GPT partitions and filesystems organize boot and data storage.','Understand the impact of partition deletion and formatting; back up real data first.'],
 ['Clean installation','Select the target drive, install the system and complete first-run setup.','Review the sequence: firmware → media → setup → drivers → updates.'],
 ['Re-imaging','A standardized image replaces or provisions a workstation with an approved configuration.','Confirm authorization, data backup and recovery plan before re-imaging.'],
 ['Drivers and updates','Drivers connect operating system and hardware; approved updates maintain compatibility and security.','Use Device Manager and Windows Update in the learning workflow.'],
 ['Recovery and enrollment','Repair startup, restore data, name the device and configure authorized domain access.','Open the connected Windows practice desktop to practise enrollment where supported.']]},
 desktop:{title:'Windows desktop and GUI',intro:'Study the core graphical components, then open the existing browser simulation to practise available features.',cards:[
 ['Desktop and Start menu','Locate apps and shortcuts; navigate the taskbar, search and notification area.','Recognize signed-in user and session controls.'],
 ['File Explorer','Navigate folders, files, drives and network shares.','Understand file paths, extensions and access permissions.'],
 ['Settings and Control Panel','Find common device, account, network and system options.','Identify settings versus administrative tasks.'],
 ['User profiles and sessions','The current profile stores user settings and personal files.','Understand local and domain accounts and sign-in behavior.'],
 ['Applications and updates','Manage approved software and updates.','Identify installation prerequisites and troubleshoot launch problems.'],
 ['Security and accessibility','Windows security controls and accessibility features protect and support users.','Use fictional accounts only in practice.']]},
 admin:{title:'Windows Administration',intro:'Explore the purpose of each administration tool. The existing practice desktop provides supported simulated operations; other entries are study references.',cards:[
 ['Device Manager','Inspect devices, drivers and reported hardware errors.','devmgmt.msc'],['Disk Management','Inspect disks, partitions and volumes.','diskmgmt.msc'],
 ['Event Viewer','Inspect Windows diagnostic and operational logs.','eventvwr.msc'],['Task Manager','Inspect processes, resource usage and startup apps.','taskmgr'],
 ['Services','Review services and their states; change only when authorized.','services.msc'],['Computer Management','Access local management and diagnostics.','compmgmt.msc'],
 ['Registry Editor','Understand Windows configuration data; avoid unsupported modifications.','regedit'],['Group Policy','Understand local settings and domain-linked policies.','gpedit.msc (supported editions)'],
 ['PowerShell','Learn structured command-based administration and diagnostics.','Get-Service'],['Network Settings','Inspect adapter, IP, gateway and DNS configuration.','ipconfig /all'],
 ['Windows Security','Understand security status and protection settings.','Windows Security'],['System Information','Inspect firmware, hardware and operating system details.','msinfo32']]}
};
function canInstall(id,installed){return Boolean(byId[id]&&!installed.includes(id)&&byId[id].requires.every(x=>installed.includes(x)));}
function install(id,slot,installed){if(!Object.hasOwn(byId,id)||id!==slot)return {ok:false,message:'Incorrect location. Match the component to its labelled slot.'};if(installed.includes(id))return {ok:false,message:'Already installed.'};if(!canInstall(id,installed))return {ok:false,message:'Install prerequisites first: '+byId[id].requires.filter(x=>!installed.includes(x)).map(x=>byId[x].short).join(', ')+'.'};return {ok:true,installed:[...installed,id],message:byId[id].name+' installed.'};}
const connections=[
 {id:'atx',name:'Motherboard power',detail:'24-pin ATX connector',requires:['board','psu']},
 {id:'eps',name:'CPU power',detail:'CPU/EPS connector',requires:['board','cpu','psu']},
 {id:'fan',name:'CPU fan',detail:'CPU_FAN header',requires:['board','cooler']},
 {id:'gpu',name:'Graphics power',detail:'Auxiliary GPU connector for this example card',requires:['gpu','psu']},
 {id:'front',name:'Case power switch',detail:'Front-panel power switch header',requires:['board','case']}
];
function canConnect(c,installed){return c.requires.every(id=>installed.includes(id));}
function canPost(installed,cables){return parts.every(p=>installed.includes(p.id))&&connections.every(c=>cables.includes(c.id));}
const api={parts,modules,connections,canInstall,install,canConnect,canPost};
if(typeof module!=='undefined'){module.exports=api;return;}
const $=id=>document.getElementById(id),art=root.WIIWorkstationArt||{},target=$('ws-module'),solo=new URLSearchParams(location.search).get('mode')==='solo';
const desktopUrl='/client-pc?os=windows'+(solo?'&mode=solo':'');
const libraryUrl='/client-pc?explore=windows'+(solo?'&mode=solo':'');const moduleUrl=key=>libraryUrl+'&module='+key;
document.querySelectorAll('[data-art]').forEach(img=>{if(art[img.dataset.art])img.src=art[img.dataset.art];});
if($('windows-library').hidden)return;
const elem=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const button=(label,cls,fn)=>{const b=elem('button',cls,label);b.type='button';b.onclick=fn;return b;};
const link=(label,url,cls)=>{const a=elem('a',cls,label);a.href=url;return a;};
const picture=(id,alt)=>{const i=elem('img');i.src=art[id]||'';i.alt=alt;return i;};
let mode='browse',selected='board',installed=['case'],cables=[],challenge=false,post=false;
function summary(p){return elem('p','',p.role);}
function partButton(p,fn,small=false){let b=button('', 'ws-part',fn);b.setAttribute('aria-pressed',String(selected===p.id));b.append(picture(p.id,p.name),elem('strong','',small?p.short:p.name));if(small)b.append(elem('small','',installed.includes(p.id)?'Installed':'Available'));return b;}
function detail(p,assembly=false){
 const d=elem('aside','ws-panel ws-detail'+(assembly?' ws-guide':''));d.append(elem('h2','',p.name),picture(p.id,p.name),summary(p),elem('h3','','Specifications'),elem('p','',p.spec),elem('h3','','Common issues'));const ul=elem('ul');p.issues.forEach(x=>ul.append(elem('li','',x)));d.append(ul);
 if(assembly&&!challenge){d.append(elem('h3','','Installation guide'),elem('p','',p.guide));const missing=p.requires.filter(id=>!installed.includes(id));d.append(elem('p','ws-help',missing.length?'Required first: '+missing.map(id=>byId[id].short).join(', '):installed.includes(p.id)?'Component installed.':'Ready to install.'));}
 return d;
}
function heading(title,subtitle){let h=elem('div','ws-section-head'),left=elem('div');left.append(elem('h2','',title),elem('p','',subtitle));h.append(left);return h;}
function renderHardware(){
 if(root.WIIHardware){root.WIIHardware.mount(target,art,parts,()=>{mode='assembly';selected='board';renderAssembly();});return;}
 target.replaceChildren();let h=heading('Stage 1 — Hardware components','');
 h.append(button('Open assembly bench','ws-primary',()=>{mode='assembly';selected='board';renderAssembly()}));target.append(h);
 const grid=elem('div','ws-part-grid ws-gallery');
 const names={board:'Motherboard',cpu:'Processor',ram:'Memory (RAM)',ssd:'Storage',psu:'Power Supply',nic:'Network Adapter',gpu:'Graphics Card',cooler:'Cooling System',case:'Computer Chassis'};
 for(const id of ['board','cpu','ram','ssd','psu','nic','gpu','cooler','case']){
  const p=byId[id],card=button('','ws-part',()=>{selected=id;openPart(p,card)});
  card.setAttribute('aria-label','Explore '+names[id]);card.append(picture(id,p.name),elem('strong','',names[id]));grid.append(card);
 }
 target.append(grid);
}
function openPart(p,trigger){
 const old=$('ws-part-dialog');if(old)old.remove();
 const dialog=elem('dialog','ws-part-dialog');dialog.id='ws-part-dialog';dialog.setAttribute('aria-label',p.name+' component details');
 const header=elem('div','ws-section-head');header.append(elem('strong','','Hardware component'),button('Close','ws-secondary',()=>dialog.close()));
 const panel=detail(p);panel.append(link('Browse Knowledge Base','/reference','ws-secondary ws-details-link'));
 dialog.append(header,panel);target.append(dialog);
 dialog.addEventListener('close',()=>{dialog.remove();trigger.focus();},{once:true});dialog.showModal();
}
function feedback(message,error=false){const s=$('ws-status');if(s){s.textContent=message;s.dataset.error=String(error);}}
function place(id,slot){if(post){feedback('Reset the completed build to change components.',true);return;}const outcome=install(id,slot,installed);if(!outcome.ok){feedback(outcome.message,true);return;}installed=outcome.installed;selected=challenge?id:(parts.find(p=>canInstall(p.id,installed))?.id||id);renderAssembly(outcome.message);$('ws-status')?.focus();}
function renderAssembly(message=''){
 target.replaceChildren();const h=heading('Interactive PC assembly bench','Select or drag components to matching slots. This is a simplified schematic training build, not a physical repair procedure.');
 const actions=elem('div','ws-build-actions');actions.append(button(challenge?'Use guided build':'Use challenge mode','ws-secondary',()=>{challenge=!challenge;renderAssembly()}),button('Reset build','ws-secondary',()=>{if(installed.length===1||confirm('Reset this training build? Other labs are unchanged.')){installed=['case'];cables=[];post=false;selected='board';renderAssembly('Build reset.')}}),button('Component library','ws-secondary',()=>{mode='browse';renderHardware()}));h.append(actions);target.append(h);
 const progress=elem('div','ws-progress'),meter=elem('progress');meter.max=parts.length;meter.value=installed.length;meter.setAttribute('aria-label','Components installed');progress.append(elem('strong','',installed.length+' / '+parts.length+' components installed (chassis included)'),meter,elem('small','ws-help',challenge?'Challenge mode':'Guided build'));target.append(progress);
 const row=elem('div','ws-assembly'),tray=elem('section','ws-panel'),cards=elem('div','ws-tray');tray.append(elem('h2','','Component tray'));
 parts.filter(p=>p.id!=='case').forEach(p=>{const b=partButton(p,()=>{selected=p.id;renderAssembly();$('ws-choice-'+p.id)?.focus();},true);b.id='ws-choice-'+p.id;b.draggable=!installed.includes(p.id)&&!post;b.addEventListener('dragstart',e=>{selected=p.id;e.dataTransfer.setData('text/plain',p.id);e.dataTransfer.effectAllowed='move';});cards.append(b)});tray.append(cards);
 const center=elem('section','ws-panel');center.append(elem('h2','','Assembly bench'),elem('p','ws-help','Select a component, then click its matching slot, or drag it into place.'));
 const bench=elem('div','ws-bench');bench.style.backgroundImage='linear-gradient(#172e3270,#172e3270),url('+art.case+')';
 parts.filter(p=>p.id!=='case').forEach(p=>{const is=installed.includes(p.id),b=button('', 'ws-slot',()=>place(selected,p.id));b.dataset.part=p.id;b.dataset.ready=String(!challenge&&selected===p.id&&canInstall(p.id,installed));b.dataset.filled=String(is);b.setAttribute('aria-label',p.name+' slot'+(is?', installed':', empty'));if(is)b.append(picture(p.id,p.name));b.append(elem('strong','',p.short),elem('span','',is?'Installed':'Empty slot'));b.addEventListener('dragover',e=>e.preventDefault());b.addEventListener('drop',e=>{e.preventDefault();place(e.dataTransfer.getData('text/plain'),p.id)});bench.append(b)});center.append(bench);
 const status=elem('p','ws-status',message);status.id='ws-status';status.setAttribute('role','status');status.setAttribute('tabindex','-1');center.append(status);
 const wiring=elem('fieldset','ws-wiring');wiring.append(elem('legend','','Simulated cable connections'),elem('p','ws-help','Check each connection after installing its required parts.'));
 for(const c of connections){
  const label=elem('label','ws-check'),cb=elem('input');cb.type='checkbox';cb.id='ws-cable-'+c.id;cb.checked=cables.includes(c.id);cb.disabled=!canConnect(c,installed)||post;
  cb.onchange=()=>{cables=cb.checked?[...cables.filter(id=>id!==c.id),c.id]:cables.filter(id=>id!==c.id);renderAssembly(c.name+(cb.checked?' connected.':' disconnected.'));$('ws-cable-'+c.id)?.focus();};
  const desc=elem('span');desc.append(elem('strong','',c.name),elem('small','ws-help',c.detail));label.append(cb,desc);wiring.append(label);
 }
 center.append(wiring);
 const controls=elem('div','ws-build-actions'),postBtn=button('Run simulated POST','ws-primary',()=>{if(!canPost(installed,cables))return;post=true;renderAssembly('POST passed for this training configuration. Continue to Firmware and Boot.');});postBtn.disabled=!canPost(installed,cables)||post;controls.append(postBtn);if(post)controls.append(link('Continue to Firmware and Boot',moduleUrl('firmware'),'ws-secondary'));center.append(controls);
 const panel=detail(byId[selected],true),remove=button('Remove component','ws-secondary',()=>{const used=parts.filter(p=>installed.includes(p.id)&&p.requires.includes(selected));if(used.length){feedback('Remove dependent components first: '+used.map(x=>x.short).join(', '),true);return;}installed=installed.filter(id=>id!==selected);cables=cables.filter(id=>canConnect(connections.find(c=>c.id===id),installed));post=false;renderAssembly('Component removed.');});remove.disabled=selected==='case'||!installed.includes(selected)||post;panel.append(remove);
 if(!installed.includes(selected)&&!post){panel.append(button('Install selected component','ws-primary',()=>place(selected,selected)));if(challenge)panel.lastChild.hidden=true;}
 row.append(tray,center,panel);target.append(row);
 const checklist=elem('div','ws-checklist');checklist.append(elem('strong','','Assembly checklist'));for(const p of parts.filter(p=>p.id!=='case')){const chip=elem('span','ws-check-chip',(installed.includes(p.id)?'✓ ':'○ ')+p.short);chip.dataset.done=String(installed.includes(p.id));checklist.append(chip);}target.append(checklist);
}
function renderLessons(key){const m=modules[key];target.replaceChildren();let head=heading(m.title,m.intro);if(key==='desktop'||key==='os'||key==='admin')head.append(link('Open Windows practice desktop',desktopUrl,'ws-primary'));target.append(head);const grid=elem('div','ws-lesson-grid');for(const [title,body,extra] of m.cards){const card=elem('article','ws-panel');card.append(elem('h3','',title),elem('p','',body),elem(key==='admin'?'code':'small','ws-help',extra));grid.append(card);}target.append(grid);const a=elem('div','ws-build-actions');a.append(link('Browse Knowledge Base','/reference','ws-secondary'));if(key==='admin')a.append(link('Open PowerShell lab','/powershell','ws-secondary'));target.append(a);}
const meta=[
 ['hardware','Hardware','Identify, inspect and assemble physical components.','hardware'],
 ['firmware','Firmware and Boot','Explore BIOS / UEFI, POST and startup.','firmware'],
 ['os','Operating System (Installation & Re-imaging)','Installation, re-imaging and recovery.','os'],
 ['desktop','Windows desktop and GUI','Explore the graphical workstation environment.','desktop'],
 ['admin','Windows Administration','Discover management and diagnostic tools.','admin']
];
const overview=$('ws-overview'),requested=new URLSearchParams(location.search).get('module');
if(!meta.some(x=>x[0]===requested)){
 target.hidden=true;overview.hidden=false;
 for(const [key,title,description,asset] of meta){const a=link('',moduleUrl(key),'ws-module-card');a.append(picture(asset,title),elem('h2','',title),elem('p','',description),elem('span','ws-action','Explore'));overview.append(a);}
}else{
 overview.hidden=true;target.hidden=false;$('ws-back').href=libraryUrl;$('ws-back').textContent='← Windows modules';$('ws-windows-title').textContent=meta.find(x=>x[0]===requested)[1];$('ws-windows-subtitle').textContent='Windows Workstation · '+meta.find(x=>x[0]===requested)[2];
 if(requested==='hardware'){renderHardware();}else if(requested==='firmware'&&root.WIIFirmware){root.WIIFirmware.mount(target,art);}else renderLessons(requested);
}
})(typeof window==='undefined'?globalThis:window);

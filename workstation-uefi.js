/* Original WII firmware console. Purely simulated training settings. */
(function(root){
'use strict';
const tabs=['Main','Advanced','Boot','Security','Exit'];
const devices={ssd:'Windows Boot Manager · NVMe',usb:'UEFI USB installation media',net:'Network deployment (PXE)'};
const configKeys=['mode','secure','tpm','order','fast','numlock','logo','usbEnabled','netEnabled','storageEnabled','virtualization','netProtocol','date','time','usb','trust','network'];
const copy=s=>({...s,order:[...s.order]});
function setConfig(s,key,value){
 if(key==='mode'&&value==='Legacy'&&s.secure)return {ok:false,error:'Legacy / CSM cannot be enabled while Secure Boot is active. Disable Secure Boot in Security first only for a legitimate legacy training exercise. PC01 Windows uses UEFI/GPT.'};
 if(key==='secure'&&value&&s.mode!=='UEFI')return {ok:false,error:'Secure Boot requires UEFI mode in this lab. Switch Boot mode to UEFI (disable CSM), then enable Secure Boot.'};
 if(key==='mode'&&!['UEFI','Legacy'].includes(value))return {ok:false,error:'Unsupported firmware mode.'};
 if(key==='netProtocol'&&!['IPv4','IPv6'].includes(value))return {ok:false,error:'Unsupported network boot protocol.'};
 if(key==='date'&&(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value+'T00:00:00Z'))||new Date(value+'T00:00:00Z').toISOString().slice(0,10)!==value))return {ok:false,error:'Enter a valid calendar date.'};
 if(key==='time'&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(value))return {ok:false,error:'Enter a valid 24-hour time.'};
 if(['secure','tpm','fast','numlock','logo','usbEnabled','netEnabled','storageEnabled','virtualization','usb','trust','network'].includes(key)&&typeof value!=='boolean')return {ok:false,error:'Choose an enabled or disabled value.'};
 if(!configKeys.includes(key)||key==='order')return {ok:false,error:'Unsupported setting.'};
 return {ok:true,state:{...s,[key]:value}};
}
function reorder(s,index,id){
 if(!Object.hasOwn(devices,id)||!Number.isInteger(index)||index<0||index>2)return {ok:false,error:'Select a valid boot device and priority.'};
 const order=[...s.order],i=order.indexOf(id);if(i<0)return {ok:false,error:'Device is not in the training boot list.'};
 [order[index],order[i]]=[order[i],order[index]];return {ok:true,state:{...s,order}};
}
function assess(s,result,goal){
 const expected={windows:'ssd',installer:'usb',network:'net'}[goal];let errors=[],warnings=[];
 if(!result.ok)errors.push(result.message);
 if(result.ok&&result.device!==expected)errors.push('The selected exercise expects '+devices[expected]+', but '+devices[result.device]+' was started. Move the required device first and confirm it is available.');
 if(goal==='windows'&&s.mode!=='UEFI')errors.push('PC01 Windows is installed in UEFI/GPT mode. Legacy/CSM cannot start this lab image.');
 if(goal==='windows'&&!s.storageEnabled)errors.push('The internal storage controller is disabled. Enable it under Advanced.');
 if(goal==='installer'&&s.mode!=='UEFI')errors.push('The training USB contains a UEFI installer. Select UEFI mode before booting this media.');
 if(goal==='installer'&&(!s.usb||!s.usbEnabled))errors.push('USB boot requires connected media and USB boot enabled in Advanced.');
 if(goal==='installer'&&s.mode==='UEFI'&&s.secure&&!s.trust)errors.push('Secure Boot rejects untrusted media. Select trusted training media instead of weakening security.');
 if(goal==='network'&&(!s.network||!s.netEnabled||s.netProtocol!=='IPv4'))errors.push('The fictional PXE service requires network boot enabled, a connected network and IPv4. IPv6 has no configured service in this lab.');
 if(!s.secure)warnings.push('Secure Boot is disabled; trusted boot protection is unavailable.');
 if(!s.tpm)warnings.push('TPM is disabled. Windows 11 readiness checks would flag this setting; an existing OS may still boot.');
 if(s.fast)warnings.push('Fast Boot skips optional extended checks in this simulation. Disable it when troubleshooting hardware.');
 return {ok:errors.length===0,errors:[...new Set(errors)],warnings};
}
const api={tabs,devices,configKeys,setConfig,reorder,assess};
if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
const el=(tag,cls,t)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(t!==undefined)x.textContent=t;return x;};
const div=(cls,...children)=>{const x=el('div',cls);x.append(...children);return x;};
const btn=(t,fn,cls='uefi-button')=>{const b=el('button',cls,t);b.type='button';b.onclick=fn;return b;};
const boolOpts=[['true','Enabled'],['false','Disabled']];
function mount(target,{state,defaults,bootCheck,health,onCommit,onExit}){
 let saved=copy(state),draft=copy(state),tab='Boot',active=0,goal='windows',feedback=null,trial=null,rows=[],help,consoleEl,settingArea;
 const isDirty=()=>configKeys.some(k=>JSON.stringify(saved[k])!==JSON.stringify(draft[k]));
 const updateHelp=()=>{if(!help)return;help.replaceChildren();const row=rows[active];help.append(el('h3','','Item guidance'),el('strong','',row?.name||'Firmware setup'),el('p','',row?.help||'Choose a setting to see how it works.'),el('h4','','Practice goal'),el('p','','Choose a goal, configure the required device, test the draft and save only after verifying the result.'));if(row?.note)help.append(el('p','uefi-help-note',row.note));};
 const focusActive=()=>{const a=rows[active];if(a){a.control.focus?.();updateHelp();}};
 const change=(key,value)=>{const r=setConfig(draft,key,value);if(!r.ok){feedback={kind:'error',text:r.error};render(true);return;}draft=r.state;trial=null;feedback={kind:'info',text:'Setting staged. Use Test configuration, then Save & apply to commit.'};render(true);};
 const priority=(i,id)=>{const r=reorder(draft,i,id);if(!r.ok){feedback={kind:'error',text:r.error};render(true);return;}draft=r.state;trial=null;feedback={kind:'info',text:'Boot priority updated. Devices were swapped to avoid duplicates.'};render(true);};
 const test=()=>{const result=bootCheck(draft),a=assess(draft,result,goal);trial={result,...a};feedback={kind:a.ok?'ok':'error',text:a.ok?'Exercise passed: '+result.message:'Configuration unsuitable for this exercise. Review the explanation below.'};render(true);};
 const loadDefaults=()=>{const d=defaults();for(const k of configKeys.filter(k=>!['usb','trust','network'].includes(k)))draft[k]=k==='order'?[...d.order]:d[k];trial=null;feedback={kind:'info',text:'Optimized training defaults loaded into the draft. Save to apply; connected media are unchanged.'};render(true);};
 const discard=()=>{draft=copy(saved);trial=null;feedback={kind:'info',text:'Unsaved changes discarded.'};render(true);};
 const commit=(exit=false,restart=false)=>{const result=bootCheck(draft),a=assess(draft,result,goal);if(!a.ok){trial={result,...a};feedback={kind:'error',text:'Save blocked in this training exercise: configuration does not meet the selected goal. Correct errors or discard changes.'};render(true);return;}saved=copy(draft);onCommit(copy(draft),restart?result:null);if(exit){onExit('Firmware settings saved. '+(restart?result.message:'Restart the workstation to verify.'));return;}feedback={kind:'ok',text:'Firmware settings saved. '+(restart?result.message:'Use Bootloader and startup to restart. ')};trial={result,...a};render(true);};
 const exit=()=>{if(isDirty()&&!confirm('Discard unsaved firmware settings and exit?'))return;onExit('Returned from firmware setup. Saved settings are unchanged.');};
 function addRow(name,helpText,note,control,cycle){const index=rows.length,row=div('uefi-setting',el('span','uefi-label',name),control);control.setAttribute('aria-label',name);row.dataset.active=String(index===active);rows.push({name,help:helpText,note,control,cycle,row});const focus=()=>{active=index;rows.forEach((r,i)=>r.row.dataset.active=String(i===index));updateHelp();};control.onfocus=focus;row.onclick=focus;settingArea.append(row);}
 function read(name,v,helpText){const b=btn(v,()=>{},'uefi-read');b.setAttribute('aria-disabled','true');addRow(name,helpText,'Read-only hardware identification.',b);}
 function choice(name,value,opts,fn,helpText,note=''){
  const select=el('select','uefi-value');for(const [id,label] of opts){const o=el('option','',label);o.value=id;select.append(o);}select.value=String(value);select.onchange=()=>fn(select.value);
  addRow(name,helpText,note,select,dir=>{let i=opts.findIndex(x=>x[0]===String(value));i=(i+dir+opts.length)%opts.length;fn(opts[i][0]);});
 }
 function flag(name,key,helpText,note=''){choice(name,draft[key],boolOpts,v=>change(key,v==='true'),helpText,note);}
 function action(name,label,fn,helpText,note=''){addRow(name,helpText,note,btn(label,fn),null);}
 function field(name,key,type,helpText){const input=el('input','uefi-value');input.type=type;input.value=draft[key];input.onchange=()=>change(key,input.value);addRow(name,helpText,'Use the standard date/time format shown.',input);}
 function section(t){settingArea.append(el('h3','uefi-section-title',t));}
 function render(refocus=false){
  target.replaceChildren();rows=[];
  const header=div('ws-section-head',div('',el('h2','','BIOS / UEFI setup'),el('p','','Configure the simulated PC01 firmware. Changes are staged until saved.')),btn('← Firmware and Boot',exit,'ws-secondary fw-back'));target.append(header);
  consoleEl=el('section','uefi-console');consoleEl.tabIndex=0;const title=div('uefi-title',div('',el('span','uefi-eyebrow','WII · PC01'),el('h2','','Firmware configuration utility')),div('uefi-meta',el('strong','','Training firmware 1.2'),el('span','',draft.date+' · '+draft.time),el('span','uefi-state',isDirty()?'Unsaved changes':'Settings saved')));consoleEl.append(title);
  const nav=el('div','uefi-tabs');nav.setAttribute('role','tablist');for(const t of tabs){const b=btn(t,()=>{tab=t;active=0;render(true);},'uefi-tab');b.setAttribute('role','tab');b.setAttribute('aria-selected',String(t===tab));nav.append(b);}consoleEl.append(nav);
  settingArea=el('section','uefi-settings');settingArea.setAttribute('role','tabpanel');settingArea.setAttribute('aria-label',tab+' settings');help=el('aside','uefi-help');
  if(tab==='Main'){
   section('System information');read('System model','WII PC01 desktop','This identifies the simulated workstation.');read('Firmware version','WII training 1.2','Firmware version is shown for identification and troubleshooting.');read('Processor','x86-64 training CPU','The CPU model is detected during POST.');read('Installed memory',health(draft,'ram')?'16 GB':'Not detected','Memory detection reflects the shared POST hardware scenario.');read('NVMe storage',health(draft,'disk')?'512 GB':'Not detected','Storage detection changes when the SSD is missing or its controller is disabled.');
   section('System clock');field('System date','date','date','Set the simulated firmware clock date. A wrong date can cause certificate and time-related problems.');field('System time','time','time','Set the simulated firmware clock time (24-hour).');
  }
  if(tab==='Advanced'){
   section('Integrated devices');flag('Storage controller','storageEnabled','Controls the simulated internal SSD. Disabling it hides the SSD from firmware and prevents Windows boot.');flag('USB boot support','usbEnabled','Allows firmware to attempt booting connected USB media. Disabling it blocks USB boot.');flag('Network boot support','netEnabled','Enables PXE-style boot attempts when a network is connected.');flag('Virtualization support','virtualization','Stores the training CPU virtualization setting. It changes the readiness indicator below, not the separate Virtual Tool simulator.');read('Virtualization readiness',draft.virtualization?'Ready':'Disabled','A hypervisor may require hardware virtualization. This is only a firmware-readiness model.');
  }
  if(tab==='Boot'){
   section('Boot configuration');choice('Boot mode',draft.mode,[['UEFI','UEFI'],['Legacy','Legacy / CSM']],v=>change('mode',v),'Choose the firmware boot method. PC01 Windows uses UEFI/GPT; Legacy cannot start its installed image.','Secure Boot must be disabled before selecting Legacy in this training model.');
   flag('Secure Boot','secure','Verifies boot media signatures when UEFI is active. It rejects untrusted USB media in this simulator.');
   flag('Fast Boot','fast','Skips optional extended startup checks in this lab; required POST checks still run.','Disable when diagnosing hardware.');
   choice('Bootup NumLock',draft.numlock,[['true','On'],['false','Off']],v=>change('numlock',v==='true'),'Sets the numeric keypad state recorded in the startup trace.');
   flag('Startup logo','logo','Controls whether the WII logo is shown when the simulated workstation starts.');
   choice('CSM support',draft.mode==='Legacy',[['false','Disabled'],['true','Enabled']],v=>change('mode',v==='true'?'Legacy':'UEFI'),'Compatibility Support Module represents legacy boot in PC01. It is linked to Boot mode.','Not all real UEFI devices provide CSM.');
   section('Boot option priorities');draft.order.forEach((id,i)=>choice('Boot option #'+(i+1),id,Object.entries(devices),v=>priority(i,v),'Firmware tries devices in this order; unavailable devices are skipped. Selecting a device already assigned to another position swaps them.'));
   section('Device configuration');flag('USB media connected','usb','Connect or disconnect the simulated installation drive.');flag('PXE network connected','network','Connect or disconnect the fictional deployment network.');
   choice('Network device preference',draft.netProtocol,[['IPv4','PXE IPv4'],['IPv6','PXE IPv6']],v=>change('netProtocol',v),'Choose network boot protocol. This lab has an IPv4 deployment service only.');
   read('Internal drive status',health(draft,'disk')?'NVMe detected':'NVMe unavailable','PC01 has one internal drive. Multiple hard-drive BBS priorities are not emulated; the main boot order controls the NVMe entry.');
  }
  if(tab==='Security'){
   section('Platform trust');flag('Secure Boot','secure','UEFI Secure Boot checks the signature of boot software. Use trusted media instead of bypassing protection.','Legacy / CSM mode is incompatible with Secure Boot in this lab.');flag('TPM 2.0','tpm','Controls TPM readiness; TPM is distinct from Secure Boot. This lab does not erase keys or change a real TPM.');
   choice('USB media signature',draft.trust,[['true','Trusted'],['false','Untrusted']],v=>change('trust',v==='true'),'Choose a fictional signature to observe a trust rejection. No real keys are installed or modified.');
   read('Windows 11 readiness',draft.mode==='UEFI'&&draft.secure&&draft.tpm?'Security checks ready':'Review firmware security','This is a simplified firmware-readiness check only, not a complete Windows 11 compatibility test. Enable UEFI, Secure Boot and TPM for the training target.');
  }
  if(tab==='Exit'){
   section('Save and recovery');action('Apply configuration','Save & apply',()=>commit(false),'Validate the selected exercise and save staged firmware settings.');action('Save and restart','Save & restart',()=>commit(true,true),'Validate the training goal, save and run the simulated boot sequence.');action('Discard changes','Discard changes',discard,'Revert unsaved settings to the last saved configuration.');action('Optimized defaults','Load defaults',loadDefaults,'Load the training defaults into the draft; connection state is retained.');action('Exit setup','Exit without saving',exit,'Exit after confirming any unsaved changes.');
  }
  active=Math.max(0,Math.min(active,rows.length-1));rows.forEach((r,i)=>r.row.dataset.active=String(i===active));
  consoleEl.append(div('uefi-content',settingArea,help));updateHelp();
  const goals=el('select','uefi-goal');goals.setAttribute('aria-label','Practice goal');for(const [id,t] of [['windows','Boot installed Windows'],['installer','Start USB installation'],['network','Start PXE deployment']]){const o=el('option','',t);o.value=id;goals.append(o);}goals.value=goal;goals.onchange=()=>{goal=goals.value;trial=null;feedback={kind:'info',text:'Exercise goal changed. Test the draft configuration.'};render();};
  consoleEl.append(div('uefi-actions',div('uefi-goal-wrap',el('label','','Practice goal'),goals),btn('Test configuration',test,'uefi-primary'),btn('Save & apply',()=>commit(false)),btn('Save & exit',()=>commit(true)),btn('Discard',discard),btn('Defaults',loadDefaults)));
  if(feedback){const n=el('p','uefi-feedback',feedback.text);n.dataset.kind=feedback.kind;n.setAttribute('role','status');consoleEl.append(n);}
  if(trial){const logs=el('section','uefi-trial');logs.append(el('h3','','Boot validation'),el('p','',trial.ok?'PASS · '+trial.result.message:'FAIL · '+trial.result.message));for(const e of trial.errors)logs.append(el('p','uefi-error',e));for(const w of trial.warnings)logs.append(el('p','uefi-warning',w));const trace=el('ol','uefi-trace');trial.result.trace.forEach(x=>trace.append(el('li','',x)));logs.append(trace);consoleEl.append(logs);}
  const shortcuts=div('uefi-shortcuts',btn('← / →  Tabs',()=>{tab=tabs[(tabs.indexOf(tab)+1)%tabs.length];active=0;render(true);}),btn('↑ / ↓  Items',()=>{active=(active+1)%rows.length;focusActive();}),btn('− / +  Change',()=>rows[active]?.cycle?.(1)),btn('F1 Help',()=>{feedback={kind:'info',text:'Use Alt+arrow keys to navigate from fields (or arrow keys on the console); Enter activates actions, +/− cycles choices, F9 loads defaults, F10 saves and exits, Esc exits without saving.'};render();}),btn('F9 Defaults',loadDefaults),btn('F10 Save & exit',()=>commit(true)),btn('Esc Exit',exit));consoleEl.append(shortcuts);
  consoleEl.onkeydown=e=>{const k=e.key,tag=e.target?.tagName?.toLowerCase();if(['F1','F9','F10','Escape'].includes(k)){e.preventDefault();if(k==='F1'){feedback={kind:'info',text:'Arrow keys navigate when the console is focused; Alt+arrow keys navigate from fields. Use Enter, +/− or the setting controls to make changes.'};render(true);}else if(k==='F9')loadDefaults();else if(k==='F10')commit(true);else exit();return;}
   if(k==='+'||k==='='||k==='-'){if(tag==='input')return;e.preventDefault();rows[active]?.cycle?.(k==='-'?-1:1);return;}
   if(['select','input'].includes(tag)&&!e.altKey)return;
   if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(k)){e.preventDefault();if(k==='ArrowLeft'||k==='ArrowRight'){tab=tabs[(tabs.indexOf(tab)+(k==='ArrowRight'?1:tabs.length-1))%tabs.length];active=0;render(true);}else{active=(active+(k==='ArrowDown'?1:rows.length-1))%rows.length;focusActive();}}
  };
  target.append(consoleEl);if(refocus)focusActive();
 }
 render();
}
root.WIIUefi={mount};
})(typeof window==='undefined'?globalThis:window);

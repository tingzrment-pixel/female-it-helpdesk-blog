/* WII virtual machine training host. No real VM, network or operating system is launched. */
(() => {
'use strict';
const $=id=>document.getElementById(id);
const domainKey='wii.enterprise.lab.v1', managerKey='wii.virtualization.v1';
const stamp=()=>new Date().toISOString(), uid=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);
const clone=x=>structuredClone(x);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const iconPaths={
 server:'<rect x="3" y="3" width="18" height="7" rx="1"/><rect x="3" y="14" width="18" height="7" rx="1"/><path d="M6 6.5h2M6 17.5h2"/>',
 monitor:'<rect x="2" y="3" width="20" height="14" rx="1"/><path d="M12 17v4M7 21h10"/>',
 layers:'<path d="m12 2 10 5-10 5L2 7zm-10 10 10 5 10-5M2 17l10 5 10-5"/>',
 squares:'<rect x="3" y="8" width="13" height="13" rx="2"/><rect x="8" y="3" width="13" height="13" rx="2"/>',
 plus:'<path d="M12 4v16M4 12h16"/>', play:'<path d="m6 3 15 9-15 9Z" fill="currentColor"/>',
 stop:'<rect x="5" y="5" width="14" height="14" rx="1"/>', restart:'<path d="M20 8a8 8 0 1 0 0 8M20 3v5h-5"/>', settings:'<circle cx="12" cy="12" r="3"/><path d="m9 3-1 3-3 1-2 4 2 2v4l4 2 3-1 3 1 4-2v-4l2-2-2-4-3-1-1-3Z"/>',
 network:'<rect x="9" y="2" width="6" height="6" rx="1"/><rect x="2" y="16" width="6" height="6" rx="1"/><rect x="16" y="16" width="6" height="6" rx="1"/><path d="M12 8v4H5v4m7-4h7v4"/>',
 switch:'<rect x="2" y="7" width="20" height="10" rx="1"/><path d="M6 11h1m3 0h1m3 0h1m3 0h1M6 14h4"/>',
 disk:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>',
 camera:'<path d="M2 7h5l2-3h6l2 3h5v14H2Z"/><circle cx="12" cy="13" r="4"/>',
 list:'<path d="M8 5h13M8 12h13M8 19h13M3 5h1M3 12h1M3 19h1"/>',
 folder:'<path d="M2 6h8l2 2h10v12H2Z" fill="#f9c862" stroke="#f9c862"/>',
 terminal:'<rect x="2" y="3" width="20" height="18" rx="2"/><path d="m6 7 4 4-4 4m6 0h5"/>',
 power:'<path d="M12 2v10M6 5a9 9 0 1 0 12 0"/>'};
const ico=n=>'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">'+(iconPaths[n]||iconPaths.monitor)+'</svg>';
const platforms={'VirtualBox':{icon:'layers',point:'Snapshot',points:'Snapshots',switches:'Networks'},'VMware':{icon:'squares',point:'Snapshot',points:'Snapshots',switches:'Virtual networks'},'Hyper-V':{icon:'server',point:'Checkpoint',points:'Checkpoints',switches:'Virtual switches'}};
const templates=[
 {id:'DC01',name:'DC01',os:'Windows Server',role:'Domain controller',vcpu:2,memory:4,disk:60,slot:0,console:'/lab'},
 {id:'SRV01',name:'SRV01',os:'Windows Server',role:'File server',vcpu:2,memory:4,disk:80,slot:1,console:'/lab#srv01'},
 {id:'PC01',name:'PC01',os:'Windows',role:'Client workstation',vcpu:2,memory:4,disk:64,client:'windows',console:'/client-pc?os=windows'},
 {id:'LIN01',name:'LIN01',os:'Linux',role:'Linux server',vcpu:2,memory:2,disk:30,slot:2,console:'/lab#lin01'}
];
const reserved=new Set([...templates.map(v=>v.name),'MAC01','LNX01','WII-HOST01','LAB.TEST']);
const diskFormat=()=>state.platform==='Hyper-V'?'VHDX':state.platform==='VMware'?'VMDK':'VDI';
const labSwitch={id:'LAB.TEST',type:'Internal',network:'192.168.10.0/24'};
function defaultDomain(){
 const ad=LabDirectory.init();
 return {revision:uid(),data:{epoch:uid(),ad:{next:ad.next,objects:ad.objects},enrolled:{windows:false,mac:false,linux:false},clientNetwork:{windows:{on:false,lan:true,dns:'192.168.10.10'},mac:{on:true,lan:true,dns:'192.168.10.10'},linux:{on:true,lan:true,dns:'192.168.10.10'}},on:[true,true,false],lan:[true,true,true],share:false,sharePrincipal:null}};
}
function defaultManager(){
 const configs=Object.fromEntries(templates.map(v=>[v.id,{vcpu:v.vcpu,memory:v.memory,disk:v.disk,network:'LAB.TEST',iso:''}]));
 return {version:1,platform:'Hyper-V',configs,custom:[],switches:[labSwitch],checkpoints:[],activity:[{time:stamp(),action:'Host opened',detail:'WII-HOST01'}]};
}
let domain, state, broken='',view='machines',selected='DC01',selectedSwitch='LAB.TEST',rootOpen=true,machinesOpen=true,switchesOpen=true,dialogHandler=null;
const restarting=new Set();
function load(){
 try{
  const rawDomain=localStorage.getItem(domainKey);
  domain=rawDomain?JSON.parse(rawDomain):defaultDomain();
  const d=domain?.data;
  if(!domain?.revision||!d?.epoch||!Array.isArray(d.ad?.objects)||!Array.isArray(d.on)||d.on.length!==3||!Array.isArray(d.lan)||d.lan.length!==3||!d.enrolled||!['windows','mac','linux'].every(k=>typeof d.clientNetwork?.[k]?.on==='boolean'&&typeof d.clientNetwork[k].lan==='boolean'))throw Error('Invalid shared training state. Open Server Practice Environment to review your session.');
  if(!rawDomain)localStorage.setItem(domainKey,JSON.stringify(domain));
  const raw=localStorage.getItem(managerKey);
  state=raw?JSON.parse(raw):defaultManager();
  if(state?.version!==1||!Object.hasOwn(platforms,state.platform)||!Array.isArray(state.custom)||!Array.isArray(state.switches)||!state.switches.some(x=>x.id==='LAB.TEST')||!Array.isArray(state.checkpoints)||!Array.isArray(state.activity)||!templates.every(t=>state.configs?.[t.id]))throw Error('Invalid virtualization settings. Existing browser data has not been overwritten.');
  if(!raw){
   const dc=machine('DC01');
   state.checkpoints.push({id:uid(),machine:'DC01',name:'DC01 – Baseline configuration',description:'Initial virtual hardware and connectivity (not directory data).',time:stamp(),snapshot:capture(dc)});
   localStorage.setItem(managerKey,JSON.stringify(state));
  }
  broken='';
 }catch(e){
  broken='Browser storage unavailable or invalid. No changes can be saved.';
  // Never overwrite existing data when storage cannot be read or parsed.
  domain=defaultDomain();state=defaultManager();
 }
}
function requireStorage(){load();if(broken)throw Error(broken)}
function saveManager(){if(broken)throw Error(broken);localStorage.setItem(managerKey,JSON.stringify(state))}
function updateDomain(vm,patch){
 if(!vm.builtin)return;
 // Always read the newest revision; change only this machine's power / NIC.
 const latest=JSON.parse(localStorage.getItem(domainKey));
 if(!latest?.data?.ad?.objects)throw Error('Shared domain cannot be updated.');
 const d=latest.data;
 if(vm.client){if(patch.on!==undefined)d.clientNetwork[vm.client].on=patch.on;if(patch.lan!==undefined)d.clientNetwork[vm.client].lan=patch.lan}
 else {if(patch.on!==undefined)d.on[vm.slot]=patch.on;if(patch.lan!==undefined)d.lan[vm.slot]=patch.lan}
 latest.revision=uid();localStorage.setItem(domainKey,JSON.stringify(latest));domain=latest;
}
function log(action,detail){state.activity.unshift({time:stamp(),action,detail});state.activity=state.activity.slice(0,50)}
function machine(id){
 const t=templates.find(t=>t.id===id);
 if(!t)return state.custom.find(v=>v.id===id);
 const c=state.configs[id],d=domain.data,net=t.client?d.clientNetwork[t.client]:{on:d.on[t.slot],lan:d.lan[t.slot]};
 return {...t,...c,builtin:true,installed:true,on:net.on,lan:net.lan,network:net.lan?'LAB.TEST':c.network==='LAB.TEST'?'Disconnected':c.network};
}
function all(){return [...templates.map(t=>machine(t.id)),...state.custom]}
function networkOf(v){return v.network||'Disconnected'}
function chosen(){return machine(selected)||machine('DC01')}
function time(s){return new Date(s).toLocaleString([], {dateStyle:'short',timeStyle:'short'})}
function platform(){return platforms[state.platform]}
function capture(v){return {vcpu:v.vcpu,memory:v.memory,disk:v.disk,network:networkOf(v),iso:v.iso||'',on:!!v.on,installed:!!v.installed}}
function btn(action,label,icon='',options={}){
 return '<button type="button" data-action="'+esc(action)+'"'+(options.id?' data-id="'+esc(options.id)+'"':'')+(options.primary?' class="primary"':'')+(options.disabled?' disabled':'')+'>'+(icon?ico(icon):'')+esc(label)+'</button>';
}
function table(headers,rows){return '<div class="table-wrap"><table><thead><tr>'+headers.map(h=>'<th scope="col">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>'}
function stateLabel(v){return '<span class="state '+(v.on?'running':'')+'"><i></i>'+(restarting.has(v.id)?'Restarting':v.on?'Running':'Off')+'</span>'}
function say(msg){$('feedback').textContent=msg}
function renderTree(){
 const active=(cond)=>cond?' active':'';
 $('tree').innerHTML='<button class="tree-root" type="button" data-action="tree-root" aria-expanded="'+rootOpen+'"><span class="chev">'+(rootOpen?'⌄':'›')+'</span>'+ico('server')+'WII-HOST01</button>'+
 (rootOpen?'<button class="tree-group'+active(view==='machines')+'" type="button" data-action="tree-machines" aria-expanded="'+machinesOpen+'"><span class="chev">'+(machinesOpen?'⌄':'›')+'</span>'+ico('monitor')+'Virtual machines ('+all().length+')</button>'+
 (machinesOpen?'<div class="tree-items">'+all().map(v=>'<button type="button" class="tree-child'+active(view==='machines'&&v.id===selected)+'" data-action="select-vm" data-id="'+esc(v.id)+'">'+ico('monitor')+esc(v.name)+'</button>').join('')+'</div>':'')+
 '<button class="tree-group'+active(view==='switches')+'" type="button" data-action="tree-switches" aria-expanded="'+switchesOpen+'"><span class="chev">'+(switchesOpen?'⌄':'›')+'</span>'+ico('network')+esc(platform().switches)+' ('+state.switches.length+')</button>'+
 (switchesOpen?'<div class="tree-items">'+state.switches.map(s=>'<button class="tree-child'+active(view==='switches'&&selectedSwitch===s.id)+'" type="button" data-action="select-switch" data-id="'+esc(s.id)+'">'+ico('switch')+esc(s.id)+'</button>').join('')+'</div>':'')+
 '<button class="tree-leaf'+active(view==='disks')+'" type="button" data-action="show-disks">'+ico('disk')+'Virtual disks</button>'+
 '<button class="tree-leaf'+active(view==='checkpoints')+'" type="button" data-action="show-checkpoints">'+ico('layers')+esc(platform().points)+'</button>':'');
}
function renderInventory(){
 const v=chosen();
 if(view==='machines'){
  $('inventory').innerHTML='<h2>Virtual machines</h2>'+table(['Name','State','vCPU','Memory','Disk'],all().map(m=>'<tr class="'+(m.id===v.id?'selected':'')+'" data-machine="'+esc(m.id)+'"><td><button class="name-button" type="button" data-action="select-vm" data-id="'+esc(m.id)+'" aria-pressed="'+(m.id===v.id)+'">'+ico('monitor')+'<span>'+esc(m.name)+'<small>'+esc(m.os)+'</small></span></button></td><td>'+stateLabel(m)+'</td><td>'+esc(m.vcpu)+'</td><td>'+esc(m.memory)+' GB</td><td>'+esc(m.disk)+' GB</td></tr>'));
 }else if(view==='switches'){
  $('inventory').innerHTML='<div class="section-tools"><h2>'+esc(platform().switches)+'</h2>'+btn('new-switch','New switch','plus',{primary:true,disabled:!!broken})+'</div>'+table(['Name','Type','Network','VMs'],state.switches.map(s=>'<tr class="'+(s.id===selectedSwitch?'selected':'')+'"><td><button class="name-button" data-action="select-switch" data-id="'+esc(s.id)+'" type="button">'+ico('switch')+esc(s.id)+'</button></td><td>'+esc(s.type)+'</td><td>'+esc(s.network)+'</td><td>'+all().filter(m=>networkOf(m)===s.id).length+'</td></tr>'));
 }else if(view==='disks'){
  $('inventory').innerHTML='<h2>Virtual disks</h2>'+table(['Machine','Disk format','Capacity','Mode'],all().map(m=>'<tr><td><button type="button" class="name-button" data-action="select-vm" data-id="'+esc(m.id)+'">'+ico('disk')+esc(m.name)+'</button></td><td>'+diskFormat()+'</td><td>'+m.disk+' GB</td><td>Dynamic (simulated)</td></tr>'))+'<p class="empty">Select a machine and use Settings to change its virtual disk capacity while powered off.</p>';
 }else{
  $('inventory').innerHTML='<h2>'+esc(platform().points)+'</h2>'+checkpointTable(state.checkpoints,true);
 }
}
function descriptionRows(v){return [['Operating system',v.os],['Role',v.role||'Custom training VM'],['CPU',v.vcpu+' vCPU'],['Memory',v.memory+' GB'],['Virtual disk',v.disk+' GB'],['Network adapter',networkOf(v)==='LAB.TEST'?'LAB.TEST · Internal lab switch':networkOf(v)],...(v.builtin?[]:[['Boot media',v.iso||'None'],['Guest OS',v.installed?'Installed':'Not installed']])]}
function preview(v){
 if(!v.on)return '<div class="preview off" aria-hidden="true"><span>'+ico('power')+' Powered off</span></div>';
 if(!v.installed)return '<div class="preview off" aria-hidden="true"><span>'+ico('terminal')+' '+(v.iso?'Virtual installation media':'No boot media')+'</span></div>';
 const theme=v.os==='Linux'?'linux':v.os==='Windows'?'windows':'';
 return '<div class="preview '+theme+'" aria-hidden="true"><div class="preview-icons"><span>'+ico('monitor')+'Computer</span><span>'+ico('folder')+'Files</span><span>'+ico('settings')+'Settings</span></div><div class="preview-mark">WII</div><div class="preview-taskbar"><b>WII</b>'+ico('monitor')+ico('folder')+ico('settings')+'<span>'+ico('network')+'</span></div></div>';
}
function renderDetails(){
 if(view==='switches'){
  const sw=state.switches.find(x=>x.id===selectedSwitch)||state.switches[0];
  selectedSwitch=sw.id;
  const members=all().filter(m=>networkOf(m)===sw.id);
  $('details').innerHTML='<h2>'+esc(sw.id)+'</h2><dl>'+[['Type',sw.type],['Address range',sw.network],['Attached machines',members.map(m=>m.name).join(', ')||'None'],['LAB.TEST access',sw.id==='LAB.TEST'?'Domain controller and DNS':'Isolated from LAB.TEST']].map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl><div class="detail-actions">'+btn('delete-switch','Delete switch','',{disabled:!!broken||sw.id==='LAB.TEST'||members.length>0})+'</div><p class="empty">The manager represents network modes only; no host network is modified.</p>';
  return;
 }
 const v=chosen();
 $('details').innerHTML='<h2>'+esc(v.name)+'</h2>'+preview(v)+'<dl>'+descriptionRows(v).map(([k,val])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(val)+'</dd></div>').join('')+'</dl><div class="detail-actions">'+(v.builtin?'<a class="button primary" href="'+v.console+'" target="_blank" rel="noopener">'+ico('monitor')+'Open console</a>':btn('open-console','Open console','monitor',{primary:true,disabled:!!broken||!v.on||restarting.has(v.id)}))+btn('settings','Edit settings','settings',{disabled:!!broken||restarting.has(v.id)})+(!v.builtin?btn('delete-vm','Delete VM','',{disabled:!!broken||v.on||restarting.has(v.id)}):'')+'</div>';
}
function checkpointTable(items,includeMachine=false){
 if(!items.length)return '<div class="empty">No '+platform().points.toLowerCase()+' yet. Select a virtual machine and create one.</div>';
 const rows=items.slice().reverse().map(c=>'<tr><td>'+esc(c.name)+(includeMachine?'<br><small>'+esc(machine(c.machine)?.name||c.machine)+'</small>':'')+'</td><td>'+esc(time(c.time))+'</td><td>'+esc(c.description||'Virtual hardware and connectivity')+'</td><td><div class="small-actions">'+btn('restore-point','Restore','',{id:c.id,disabled:!!broken})+btn('delete-point','Delete','',{id:c.id,disabled:!!broken})+'</div></td></tr>');
 return table(['Name','Created','Description','Actions'],rows);
}
function render(){
 if(!machine(selected))selected='DC01';
 const v=chosen(),p=platform(),unavailable=!!broken||view==='switches'||restarting.has(v.id);
 $('platforms').innerHTML=Object.entries(platforms).map(([name,x])=>'<button type="button" data-action="platform" data-id="'+name+'" aria-pressed="'+(state.platform===name)+'"'+(broken?' disabled':'')+'>'+ico(x.icon)+esc(name)+'</button>').join('');
 $('host-title').textContent=state.platform+' · WII training host';
 $('storage-status').textContent=broken;
 $('toolbar').innerHTML=btn('new-vm','New virtual machine','plus',{primary:true,disabled:!!broken})+btn('start','Start','play',{disabled:unavailable||v.on})+btn('shutdown','Shut down','stop',{disabled:unavailable||!v.on})+btn('restart','Restart','restart',{disabled:unavailable||!v.on})+btn('point',p.point,'layers',{disabled:unavailable})+btn('settings','Settings','settings',{disabled:unavailable});
 renderTree();renderInventory();renderDetails();
 $('count').textContent=all().length+' virtual machines · '+all().filter(m=>m.on).length+' running';
 $('checkpoint-heading').innerHTML=ico('camera')+esc(p.points)+' ('+esc(v.name)+')';
 $('checkpoints').innerHTML=checkpointTable(state.checkpoints.filter(c=>c.machine===v.id));
 $('activity-heading').innerHTML=ico('list')+'Recent activity';
 $('activity').innerHTML=table(['Time','Activity','Details'],state.activity.slice(0,8).map(a=>'<tr><td>'+esc(time(a.time))+'</td><td>'+esc(a.action)+'</td><td>'+esc(a.detail)+'</td></tr>'));
}
function mutate(fn,message){
 requireStorage();fn();saveManager();render();say(message);
}
function openDialog(title,body,submitLabel,handler,extra=''){
 $('dialog-title').textContent=title;$('dialog-body').innerHTML=body;$('dialog-error').textContent='';
 $('dialog-actions').innerHTML=extra+btn('cancel','Cancel')+(submitLabel?'<button class="primary" type="submit">'+esc(submitLabel)+'</button>':'');
 dialogHandler=handler;$('dialog').showModal();
}
function closeDialog(){$('dialog').close();dialogHandler=null}
function options(items,selectedValue){return items.map(([v,t])=>'<option value="'+esc(v)+'"'+(v===selectedValue?' selected':'')+'>'+esc(t)+'</option>').join('')}
function selectField(name,label,items,value,disabled=false){return '<label>'+esc(label)+'<select name="'+name+'"'+(disabled?' disabled':'')+'>'+options(items,value)+'</select></label>'}
function numeric(name,label,value,min,max){return '<label>'+esc(label)+'<input type="number" name="'+name+'" value="'+value+'" min="'+min+'" max="'+max+'" step="1" required></label>'}
function validateInteger(fd,key,min,max){const n=Number(fd.get(key));if(!Number.isInteger(n)||n<min||n>max)throw Error(key+' must be between '+min+' and '+max+'.');return n}
const osChoices=['Windows Server','Windows','Linux'];
const mediaChoices=['','Windows Server training ISO','Windows training ISO','Linux training ISO'];
function switchOptions(){return [['Disconnected','Disconnected'],...state.switches.map(s=>[s.id,s.id+' · '+s.type])]}
function fields(v,newVM=false){
 return (newVM?'<label>Machine name<input name="name" placeholder="e.g. TEST01" required maxlength="20" pattern="[A-Za-z][A-Za-z0-9\\-]{0,19}" autocomplete="off"></label>'+selectField('os','Guest operating system',osChoices.map(o=>[o,o]),v.os):'<p>'+esc(v.name)+' · '+esc(v.os)+'</p>')+
 '<div class="form-grid">'+numeric('vcpu','Virtual processors',v.vcpu,1,16)+numeric('memory','Memory (GB)',v.memory,1,32)+numeric('disk','Disk capacity (GB)',v.disk,10,512)+selectField('network','Virtual network',switchOptions(),networkOf(v))+'</div>'+
 (!v.builtin?selectField('iso','Installation media (simulated)',mediaChoices.map(x=>[x,x||'No media attached']),v.iso||''):'<p>Built-in machines are preinstalled. Their network and power are shared with the existing lab.</p>');
}
function settingsFrom(fd){
 const network=String(fd.get('network')),iso=String(fd.get('iso')||'');
 if(network!=='Disconnected'&&!state.switches.some(s=>s.id===network))throw Error('Select an existing virtual network.');
 if(!mediaChoices.includes(iso))throw Error('Select a training media option.');
 return {vcpu:validateInteger(fd,'vcpu',1,16),memory:validateInteger(fd,'memory',1,32),disk:validateInteger(fd,'disk',10,512),network,iso};
}
function createVM(){
 openDialog('New virtual machine',fields({os:'Windows',vcpu:2,memory:4,disk:64,network:'LAB.TEST',iso:''},true)+'<p>Choose fictional installation media. No real ISO files are downloaded or uploaded.</p>','Create machine',fd=>{
  mutate(()=>{
   const name=String(fd.get('name')).trim().toUpperCase(),os=String(fd.get('os'));
   if(!/^[A-Z][A-Z0-9-]{0,19}$/.test(name)||reserved.has(name)||all().some(m=>m.name===name))throw Error('Enter a unique, non-reserved machine name (letters, numbers and hyphens).');
   if(!osChoices.includes(os)||state.custom.length>=25)throw Error('Choose a supported guest OS. The host supports up to 25 custom practice machines.');
   const cfg=settingsFrom(fd);
   const v={id:uid(),name,os,role:'Custom training VM',...cfg,on:false,installed:false};state.custom.push(v);selected=v.id;view='machines';machinesOpen=true;log('VM created',name);
  },'Virtual machine created.');
 });
}
function editVM(){
 const v=chosen(),id=v.id;
 if(v.on){openDialog(v.name+' · Settings','<p>Shut down this machine to edit virtual hardware, installation media or network settings.</p><dl>'+descriptionRows(v).map(([k,val])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(val)+'</dd></div>').join('')+'</dl>',null,null);return}
 openDialog('Edit settings',fields(v),'Save settings',fd=>{
  mutate(()=>{
   const m=machine(id);if(!m||m.on)throw Error('The machine must be powered off.');
   const cfg=settingsFrom(fd);
   if(m.builtin){updateDomain(m,{lan:cfg.network==='LAB.TEST'});state.configs[id]=cfg}
   else Object.assign(m,cfg);
   log('Settings updated',m.name);view='machines';selected=id;
  },'Virtual hardware settings saved.');
 });
}
function power(on){
 const id=chosen().id;
 mutate(()=>{
  const v=machine(id);if(!v)throw Error('Machine no longer exists.');
  if(v.builtin)updateDomain(v,{on});else v.on=on;
  log(on?'VM started':'VM shut down',v.name+' (WII-HOST01)');
 },on?'Virtual machine started.':'Virtual machine shut down.');
}
function restartVM(){
 const id=chosen().id;
 requireStorage();
 const v=machine(id);if(!v?.on||restarting.has(id))return;
 restarting.add(id);
 try{
  mutate(()=>{const m=machine(id);if(m.builtin)updateDomain(m,{on:false});else m.on=false;log('VM restarting',m.name)},'Restarting '+v.name+'…');
 }catch(e){restarting.delete(id);throw e}
 setTimeout(()=>{
  restarting.delete(id);
  try{
   mutate(()=>{const m=machine(id);if(!m)return;if(m.builtin)updateDomain(m,{on:true});else m.on=true;log('VM restarted',m.name)},v.name+' restart complete.');
  }catch(e){render();say('Restart could not finish. Start the machine manually. '+e.message)}
 },900);
}
function addPoint(){
 const v=chosen(),id=v.id,p=platform().point;
 openDialog('Create '+p.toLowerCase(),'<label>Name<input name="name" maxlength="65" required value="'+esc(v.name+' – '+p)+'"></label><label>Description<input name="description" maxlength="120" placeholder="e.g. Before updating virtual hardware"></label><p>Captures VM hardware, power and network settings. Directory accounts, passwords, permissions and guest files are not included.</p>','Create '+p.toLowerCase(),fd=>{
  mutate(()=>{
   const m=machine(id);if(!m)throw Error('Machine no longer exists.');
   const name=String(fd.get('name')).trim(),description=String(fd.get('description')).trim();
   if(!name||state.checkpoints.length>=100)throw Error('Enter a name. Maximum 100 saved configurations.');
   state.checkpoints.push({id:uid(),machine:id,name,description,time:stamp(),snapshot:capture(m)});
   log(p+' created',name);
  },p+' created.');
 });
}
function restorePoint(id){
 const c=state.checkpoints.find(c=>c.id===id);if(!c)return;
 openDialog('Restore '+platform().point.toLowerCase(),'<p>Restore '+esc(c.name)+'? This replaces virtual hardware, power and network settings for that machine. Existing Active Directory accounts and permissions remain unchanged.</p>','Restore',()=>{
  mutate(()=>{
   const point=state.checkpoints.find(c=>c.id===id),m=point&&machine(point.machine);if(!m)throw Error('The saved machine no longer exists.');
   const cfg=clone(point.snapshot);
   if(cfg.network!=='Disconnected'&&!state.switches.some(s=>s.id===cfg.network))throw Error('The original network no longer exists. Re-create it before restoring.');
   if(m.builtin){updateDomain(m,{on:cfg.on,lan:cfg.network==='LAB.TEST'});state.configs[m.id]={vcpu:cfg.vcpu,memory:cfg.memory,disk:cfg.disk,network:cfg.network,iso:cfg.iso}}
   else Object.assign(m,cfg);
   selected=m.id;view='machines';log('Saved configuration restored',point.name);
  },'Saved configuration restored. Directory data was not changed.');
 });
}
function deletePoint(id){
 const c=state.checkpoints.find(x=>x.id===id);if(!c)return;
 openDialog('Delete saved configuration','<p>Delete '+esc(c.name)+'? The current virtual machine is not changed.</p>','Delete',()=>{
  mutate(()=>{state.checkpoints=state.checkpoints.filter(x=>x.id!==id);log('Saved configuration deleted',c.name)},'Saved configuration deleted.');
 });
}
function createSwitch(){
 openDialog('New virtual network','<label>Name<input name="name" maxlength="24" required pattern="[A-Za-z][A-Za-z0-9.\\-]{0,23}" placeholder="e.g. TEST-NET"></label>'+selectField('type','Network type',[['Internal','Internal'],['NAT','NAT (simulated)'],['Private','Private']],'Private')+'<p>New networks are isolated from LAB.TEST. The simulation does not create a real adapter, bridge, DHCP server or internet connection.</p>','Create network',fd=>{
  mutate(()=>{
   const id=String(fd.get('name')).trim().toUpperCase(),type=String(fd.get('type'));
   if(!/^[A-Z][A-Z0-9.-]{0,23}$/.test(id)||state.switches.some(s=>s.id===id)||id==='DISCONNECTED'||state.switches.length>=12||!['Internal','NAT','Private'].includes(type))throw Error('Choose a unique valid name and a network type (maximum 12 networks).');
   const used=new Set(state.switches.map(s=>s.network));let n=20;while(used.has('192.168.'+n+'.0/24'))n++;
   state.switches.push({id,type,network:'192.168.'+n+'.0/24'});selectedSwitch=id;switchesOpen=true;view='switches';log('Network created',id+' · '+type);
  },'Virtual network created.');
 });
}
function deleteSwitch(){
 const id=selectedSwitch;
 openDialog('Delete network','<p>Delete '+esc(id)+'? Unused networks can be removed. LAB.TEST is protected.</p>','Delete',()=>{
  mutate(()=>{if(id==='LAB.TEST'||all().some(v=>networkOf(v)===id))throw Error('The network is protected or still attached to a virtual machine.');state.switches=state.switches.filter(s=>s.id!==id);selectedSwitch='LAB.TEST';log('Network deleted',id)},'Virtual network deleted.');
 });
}
function deleteVM(){
 const v=chosen(),id=v.id;
 if(v.builtin||v.on)return say('Only powered-off custom machines can be deleted.');
 openDialog('Delete virtual machine','<p>Delete '+esc(v.name)+' and its saved configurations? Built-in lab machines and directory accounts are unaffected.</p>','Delete',()=>{
  mutate(()=>{const m=machine(id);if(!m||m.builtin||m.on)throw Error('Only powered-off custom machines can be deleted.');state.custom=state.custom.filter(x=>x.id!==id);state.checkpoints=state.checkpoints.filter(c=>c.machine!==id);selected='DC01';view='machines';log('VM deleted',m.name)},'Custom virtual machine deleted.');
 });
}
function customIP(v){
 const s=state.switches.find(s=>s.id===v.network);if(!s)return 'Disconnected';
 const i=state.custom.findIndex(x=>x.id===v.id);return s.network.split('.').slice(0,3).join('.')+'.'+(100+i);
}
function guestCommand(v,cmd){
 const c=cmd.trim().toLowerCase();
 if(c==='help')return 'hostname · ipconfig · ip addr · ping dc01.lab.test · nslookup dc01.lab.test · clear';
 if(c==='hostname')return v.name;
 if(c==='ipconfig'||c==='ip addr')return 'Virtual adapter: '+networkOf(v)+'\nIPv4: '+customIP(v)+(v.network==='LAB.TEST'?'\nTraining DNS: 192.168.10.10':'');
 if(c==='ping dc01'||c==='ping dc01.lab.test'||c==='ping 192.168.10.10'||c==='nslookup dc01.lab.test'||c==='nslookup dc01'){
  const dc=machine('DC01');
  return v.network==='LAB.TEST'&&dc.on&&dc.lan?(c.startsWith('nslookup')?'dc01.lab.test → 192.168.10.10':'Reply from 192.168.10.10 · simulated connection successful'):'DC01 unavailable on this virtual network. Verify the LAB.TEST switch and DC01 power/NIC.';
 }
 return 'This command is not part of the WII simulated guest. Type help.';
}
function openGuest(){
 const id=chosen().id,v=machine(id);if(!v||v.builtin)return;
 if(!v.on)return say('Start '+v.name+' before opening its guest console.');
 if(!v.installed){
  const eligible=v.iso===v.os+' training ISO';
  openDialog(v.name+' · Virtual boot','<p>'+esc(v.iso||'No boot media attached')+'</p><p>'+(eligible?'Ready to perform a simulated guest OS installation.':'Shut down the VM and attach matching training media in Settings before installing.')+'</p>',eligible?'Install training OS':null,eligible?()=>{
   mutate(()=>{const m=machine(id);if(!m?.on||m.installed||m.iso!==m.os+' training ISO')throw Error('The machine no longer has matching boot media.');m.installed=true;log('Training OS installed',m.name+' · '+m.os)},'Training OS installed. Open console to practise commands.');
  }:null);
  return;
 }
 openDialog(v.name+' · '+v.os+' console','<p>Original WII command simulation. No commands run on your computer.</p><pre id="console-output">'+esc(v.name+' > Type help for supported commands.')+'</pre><label>Command<input name="command" placeholder="help" autocomplete="off" maxlength="100"></label>','Run command',fd=>{
  requireStorage();const m=machine(id);if(!m?.on||!m.installed)throw Error('The guest is no longer running.');
  const input=String(fd.get('command')).trim();if(!input)return false;
  const out=$('console-output');out.textContent=input.toLowerCase()==='clear'?'':(out.textContent+'\n> '+input+'\n'+guestCommand(m,input)).slice(-6000);
  $('dialog-form').elements.command.value='';out.scrollTop=out.scrollHeight;return false;
 });
}
function resetManager(){
 openDialog('Reset virtualization settings','<p>Remove custom virtual machines, networks, saved configurations and activity? Existing server power, network and Active Directory data will remain unchanged.</p>','Reset settings',()=>{
  requireStorage();state=defaultManager();selected='DC01';selectedSwitch='LAB.TEST';view='machines';saveManager();render();say('Virtualization settings reset. Shared lab data was preserved.');
 });
}
$('dialog-form').addEventListener('submit',e=>{
 e.preventDefault();$('dialog-error').textContent='';
 try{if(dialogHandler&&dialogHandler(new FormData(e.currentTarget))!==false)closeDialog()}
 catch(err){$('dialog-error').textContent=err.message}
});
$('dialog').addEventListener('close',()=>{dialogHandler=null});
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-action]');if(!b){const row=e.target.closest('tr[data-machine]');if(row&&machine(row.dataset.machine)){selected=row.dataset.machine;view='machines';render()}return}if(b.disabled)return;
 const {action,id}=b.dataset;
 try{
  if(action==='cancel')return closeDialog();
  if(action==='tree-root'){rootOpen=!rootOpen;return renderTree()}
  if(action==='tree-machines'){machinesOpen=view==='machines'?!machinesOpen:true;view='machines';render();return}
  if(action==='tree-switches'){switchesOpen=view==='switches'?!switchesOpen:true;view='switches';render();return}
  if(action==='select-vm'){if(machine(id)){selected=id;view='machines';render()}return}
  if(action==='select-switch'){selectedSwitch=id;view='switches';render();return}
  if(action==='show-disks'){view='disks';render();return}
  if(action==='show-checkpoints'){view='checkpoints';render();return}
  requireStorage();
  if(action==='platform'){if(Object.hasOwn(platforms,id))mutate(()=>{state.platform=id;log('Platform mode selected',id)},'Platform mode changed. The training host is shared.');return}
  const handlers={'new-vm':createVM,'settings':editVM,'start':()=>power(true),'shutdown':()=>power(false),'restart':restartVM,'point':addPoint,'restore-point':()=>restorePoint(id),'delete-point':()=>deletePoint(id),'new-switch':createSwitch,'delete-switch':deleteSwitch,'delete-vm':deleteVM,'open-console':openGuest,'reset-manager':resetManager};
  handlers[action]?.();
 }catch(err){say(err.message)}
});
window.addEventListener('storage',e=>{if(e.key===domainKey||e.key===managerKey||e.key===null){load();render();say('Training host updated from another browser tab.')}});
window.addEventListener('focus',()=>{load();render()});
load();render();
})();

/* WII original, browser-only directory simulation. Not Microsoft software. */
window.LabDirectory=(()=>{
'use strict';
const patterns={User:['Control Panel access','Desktop wallpaper'],Computer:['Screen lock timeout','Sign-in banner']};
const choices={'Control Panel access':['Blocked','Allowed'],'Desktop wallpaper':['Ocean','Forest','Default'],'Screen lock timeout':['5 minutes','10 minutes','15 minutes'],'Sign-in banner':['Staff access only','Training environment']};
const init=()=>ensureComputerLayout({next:30,folder:0,objects:[
 {id:1,type:'Container',name:'Users',parent:0},{id:2,type:'Container',name:'Computers',parent:0},{id:3,type:'OU',name:'Domain Controllers',parent:0},
 {id:4,type:'User',name:'Administrator',account:'administrator',parent:1},{id:5,type:'Computer',name:'DC01',parent:3},{id:6,type:'Computer',name:'SRV01',parent:2},
 {id:7,type:'OU',name:'IT Department',parent:0},{id:8,type:'OU',name:'Finance',parent:0},{id:9,type:'OU',name:'Human Resources',parent:0},{id:10,type:'OU',name:'Security Groups',parent:0},
 {id:11,type:'User',name:'Alex Morgan',account:'amorgan',parent:7,locked:true,failed:3,signInCount:2},{id:12,type:'User',name:'Sarah Chen',account:'schen',parent:8,signInCount:3},{id:13,type:'User',name:'Daniel Brooks',account:'dbrooks',parent:9,disabled:true},
 {id:14,type:'Group',name:'TeamDocs Readers',account:'teamdocs-readers',parent:10,groupType:'Security',members:[]},
 {id:15,type:'Group',name:'Staff Announcements',account:'staff-announcements',parent:10,groupType:'Distribution',members:[11,12,13]}
]});
const get=(d,id)=>d.objects.find(o=>o.id===id);
const user=(d,account)=>d.objects.find(o=>o.type==='User'&&o.account===account);
const isFolder=o=>o&&['OU','Container'].includes(o.type);
const protectedObject=o=>o&&(o.id<=6||o.systemManaged===true);
// Public, fictional starter password. Custom lab passwords are hashed with a session-only salt.
// These are training credentials, not a production authentication or password storage system.
const defaultPracticePassword='WII-Lab-2026!';
const hex=bytes=>Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
async function practiceDigest(salt,password){
 if(!globalThis.crypto?.subtle)throw Error('Password simulation requires a secure browser context (HTTPS).');
 return hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(salt+'\u0000'+password)));
}
async function makePracticeCredential(password){
 if(typeof password!=='string'||!password.startsWith('WII-Lab-')||password.length<12||password.length>64)throw Error('Use a fictional practice password starting with WII-Lab- (12 to 64 characters).');
 const salt=hex(crypto.getRandomValues(new Uint8Array(16)));
 return {salt,digest:await practiceDigest(salt,password)};
}
async function passwordMatches(o,password){
 if(!o.practiceCredential)return password===defaultPracticePassword;
 return await practiceDigest(o.practiceCredential.salt,password)===o.practiceCredential.digest;
}
const accountStatus=o=>!o?'Missing':o.disabled?'Disabled':o.locked?'Locked':'Enabled';
const allowed=o=>o&&o.type==='User'&&o.id!==4&&!o.disabled&&!o.locked;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function path(d,id){let names=[],seen=new Set();while(id){if(seen.has(id))return 'Invalid location';seen.add(id);const o=get(d,id);if(!o)return 'Missing location';names.unshift(o.name);id=o.parent}return ['LAB.TEST',...names].join(' / ')}
function descendant(d,id,root){const seen=new Set();while(id&&!seen.has(id)){if(id===root)return true;seen.add(id);id=get(d,id)?.parent||0}return false}
function effective(d,obj){if(!obj||!patterns[obj.type])return [];const applied=new Map(),seen=new Set();for(let i=obj.parent;;i=get(d,i)?.parent||0){if(seen.has(i))break;seen.add(i);for(const p of d.objects.slice().reverse())if(p.type==='GPO'&&p.parent===i&&!p.disabled&&patterns[obj.type].includes(p.setting)&&!applied.has(p.setting))applied.set(p.setting,p);if(!i)break}return [...applied.values()]}
const result=(d,obj)=>effective(d,obj).map(p=>'<div class="ad-rule"><b>'+esc(p.setting)+' · '+esc(p.value)+'</b><br>'+esc(p.name)+' — '+esc(path(d,p.parent))+'</div>').join('')||'<p>No configured policies apply.</p>';
const settings=(d,o)=>Object.fromEntries(effective(d,o).map(p=>[p.setting,p.value]));
const workstationProfiles={PC01:{operatingSystem:'Windows training profile',description:'Windows practice workstation',endpoint:'windows'},MAC01:{operatingSystem:'macOS training profile',description:'macOS practice workstation',endpoint:'mac'},LNX01:{operatingSystem:'Linux training profile',description:'Linux practice workstation',endpoint:'linux'}};
const workstationNames=Object.keys(workstationProfiles);
const workstationOS=['Windows 11 Pro','Windows 10 Enterprise','Windows training profile','macOS training profile','Linux training profile','macOS','Linux','Unspecified'];
const serverRole=o=>o?.type==='Computer'&&(o.id===5||o.name.toUpperCase()==='DC01'||o.computerRole==='Domain controller'?'Domain controller':o.id===6||o.name.toUpperCase()==='SRV01'||o.computerRole==='Member server'||/server/i.test(o.operatingSystem||'')?'Member server':'');
function ensureComputerLayout(d){
 // Idempotent, additive migration: never delete or rename learner objects, nor enroll endpoints.
 const nextId=()=>{d.next=Math.max(d.next,...d.objects.map(o=>o.id+1));return d.next++};
 // Default containers are training representations of directory infrastructure.
 // Preserve existing IDs and names; never replace a learner-created object.
 const defaults=[
  ['Builtin','Container','Built-in security group container','builtinDomain'],
  ['ForeignSecurityPrincipals','Container','Security principals from trusted domains','Container'],
  ['Keys','Container','Directory-managed key objects','Container'],
  ['LostAndFound','Container','Orphaned directory objects','lostAndFound'],
  ['Managed Service Accounts','Container','Managed service account objects','Container'],
  ['Program Data','Container','Application and program data','Container'],
  ['System','Container','Built-in directory system settings','Container'],
  ['NTDS Quotas','Container','Directory quota configuration','msDS-QuotaContainer'],
  ['TPM Devices','Container','Directory-managed TPM device information','msTPM-InformationContainer'],
  ['Infrastructure','SystemObject','Infrastructure master role information','infrastructureUpdate']
 ];
 for(const [name,type,description,directoryClass] of defaults){
  if(!d.objects.some(o=>o.parent===0&&o.name.toLowerCase()===name.toLowerCase()))d.objects.push({id:nextId(),type,name,parent:0,description,directoryClass,systemManaged:true});
 }
 const users=d.objects.find(o=>o.id===1&&o.type==='Container');
 // Stop adding decorative location OUs. Remove only pristine, empty legacy
 // seed objects on the one-time migration; preserve modified/populated OUs.
 if(users&&users.directoryLayoutVersion!==2){
  if(users.directoryLayoutVersion===1){
   const seedNames=new Set(['Amsterdam','Houston','Tokyo']);
   d.objects=d.objects.filter(o=>!(o.type==='OU'&&o.parent===0&&seedNames.has(o.name)&&o.description==='Training site organizational unit'&&Object.keys(o).every(k=>['id','type','name','parent','description'].includes(k))&&!d.objects.some(x=>x.parent===o.id)));
  }
  users.directoryLayoutVersion=2;
  if(d.folder&&!get(d,d.folder))d.folder=0;
 }
 // Domain Users is a standard group, not a decorative OU. Represent primary
 // membership directly on each account and derive group membership by ID.
 // Preserve existing IDs and learner-created groups when migrating.
 let domainUsers=d.objects.find(o=>o.type==='Group'&&o.standardGroup==='Domain Users');
 if(!domainUsers&&!d.objects.some(o=>o.parent===1&&o.name.toLowerCase()==='domain users'||o.account==='domain-users')){
  domainUsers={id:nextId(),type:'Group',name:'Domain Users',account:'domain-users',parent:1,groupType:'Security',groupScope:'Global',description:'All domain user accounts',members:[],standardGroup:'Domain Users',systemManaged:true};d.objects.push(domainUsers);
 }
 if(domainUsers)for(const o of d.objects.filter(x=>x.type==='User')){
  const current=get(d,o.primaryGroupId);
  if(!current||current.type!=='Group'||current.groupType!=='Security'||(current.groupScope||'Global')!=='Global')o.primaryGroupId=domainUsers.id;
  const primary=get(d,o.primaryGroupId);
  if(primary&&!primary.members?.includes(o.id))primary.members=[...new Set([...(primary.members||[]),o.id])];
 }
 for(const [id,description] of [[1,'Default container for user and group accounts'],[2,'Default container for workstation computer accounts'],[3,'Organizational unit for domain controllers']]){
  const o=d.objects.find(x=>x.id===id);if(o&&!o.description)o.description=description;
 }

 const dc=d.objects.find(o=>o.type==='Computer'&&o.id===5);
 if(dc){dc.computerRole='Domain controller';if(!dc.operatingSystem)dc.operatingSystem='Windows Server 2022 (simulation)';if(!dc.description)dc.description='Domain controller';if(dc.parent===2)dc.parent=3;}
 for(const o of d.objects.filter(x=>serverRole(x)==='Domain controller'))if(o.parent===2)o.parent=3;
 const servers=d.objects.filter(o=>serverRole(o)==='Member server');
 let serversOU=d.objects.find(o=>o.type==='OU'&&o.parent===0&&o.name.toLowerCase()==='member servers');
 if(servers.some(o=>o.parent===2)&&!serversOU){
  let name='Member Servers',n=2;while(d.objects.some(o=>o.parent===0&&o.name.toLowerCase()===name.toLowerCase()))name='Member Servers '+n++;
  serversOU={id:nextId(),type:'OU',name,parent:0};d.objects.push(serversOU);
 }
 for(const o of servers){o.computerRole='Member server';if(o.id===6){if(!o.operatingSystem)o.operatingSystem='Windows Server 2022 (simulation)';if(!o.description)o.description='File and storage server'}if(o.parent===2)o.parent=serversOU.id;}
 for(const [name,profile] of Object.entries(workstationProfiles)){
  let o=d.objects.find(x=>x.type==='Computer'&&x.name.toUpperCase()===name);
  if(!o){
   // If another object already occupies the CN, do not overwrite or duplicate it.
   if(d.objects.some(x=>x.parent===2&&x.name.toUpperCase()===name))continue;
   o={id:nextId(),type:'Computer',name,parent:2};d.objects.push(o);
  }
  if(serverRole(o))continue;
  o.computerRole='Workstation';if(!o.operatingSystem)o.operatingSystem=profile.operatingSystem;if(!o.description)o.description=profile.description;
 }
 return d;
}
function join(d,name='PC01'){if(!workstationNames.includes(name))throw Error('Choose a lab workstation.');ensureComputerLayout(d);let pc=d.objects.find(o=>o.type==='Computer'&&o.name===name);if(!pc||serverRole(pc))throw Error('The reserved workstation account is unavailable. Check directory objects.');return pc}
function requestPasswordReset(d,account){
 const o=user(d,account);
 if(!o||o.id===4)throw Error('No fictional employee account found. Contact the training helpdesk for onboarding.');
 if(o.resetRequest==='pending')return false;
 o.resetRequest='pending';return true
}
function saveObject(d,type,data,id=null){
 const old=id==null?null:get(d,id);if(id!=null&&!old)throw Error('The object no longer exists.');
 if(old&&protectedObject(old))throw Error('Protected lab object.');
 if(!['User','Computer','OU','Group','GPO'].includes(type)||old&&old.type!==type)throw Error('Invalid object type.');
 let name=String(data.title||'').trim(),parent=Number(data.parent);
 if(type==='Computer'){name=name.toUpperCase();if(!/^[A-Z0-9][A-Z0-9-]{0,14}$/.test(name)||name.endsWith('-')||/^\d+$/.test(name))throw Error('Use a computer name with up to 15 letters, digits or hyphens.')}
 else if(!/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,47}$/.test(name))throw Error('Use 1–48 letters, digits, spaces, dots, hyphens or underscores.');
 if(!Number.isInteger(parent)||(parent!==0&&!isFolder(get(d,parent))))throw Error('Choose a valid location.');
 if(get(d,parent)?.systemManaged)throw Error('This is a system-managed container. Choose Users, Computers or an organizational unit.');
 if(['OU','GPO'].includes(type)&&parent!==0&&get(d,parent)?.type!=='OU')throw Error('Choose the domain or an organizational unit.');
 if(old&&descendant(d,parent,old.id))throw Error('An object cannot be moved into itself or a child location.');
 if(old?.type==='Computer'&&workstationNames.includes(old.name)&&name!==old.name)throw Error('This lab workstation is fixed. You can move its directory object but not rename it.');
 if(d.objects.some(x=>x!==old&&x.name.toLowerCase()===name.toLowerCase()&&(x.parent===parent||x.type===type&&['GPO','Computer'].includes(type))))throw Error('This name is already in use.');
 const obj={type,name,parent};
 if(type==='Computer'){
  const role=serverRole(old);
  if(role&&parent===2)throw Error('Server accounts belong outside the Computers container.');
  if(!role&&(parent===3||/^member servers(?: \d+)?$/i.test(get(d,parent)?.name||'')))throw Error('Choose Computers or a workstation organizational unit.');
  const os=String(data.operatingSystem??old?.operatingSystem??'Unspecified').trim(),description=String(data.description??old?.description??'').trim();
  if(!role&&!workstationOS.includes(os)&&os!==old?.operatingSystem)throw Error('Choose a supported workstation operating system.');
  if(description.length>120)throw Error('Description must be 120 characters or fewer.');
  Object.assign(obj,{computerRole:role||'Workstation',operatingSystem:os,description});
 }

 if(type==='User'||type==='Group'){
  const account=String(data.account||'').trim().toLowerCase().replace(/@lab\.test$/,'');
  if(!/^[a-z][a-z0-9._-]{0,19}$/.test(account)||account.endsWith('.'))throw Error('Use a unique sign-in or group name up to 20 characters.');
  if(d.objects.some(x=>x!==old&&x.account===account))throw Error('This account name is already in use.');
  if(account==='maya'&&(type!=='User'||name.toLowerCase()!=='maya chen'))throw Error('The TeamDocs walkthrough reserves maya for Maya Chen.');
  if(old?.account==='maya'&&account!=='maya')throw Error('The walkthrough reserves the maya sign-in name.');
  obj.account=account;
 }
 if(type==='User')obj.disabled=data.state==='Disabled';
 if(type==='GPO'){if(!choices[data.setting]?.includes(data.value))throw Error('Choose a valid policy setting and value.');Object.assign(obj,{setting:data.setting,value:data.value,disabled:data.state==='Disabled'})}
 if(type==='Group'){if(old&&d.objects.some(u=>u.type==='User'&&u.primaryGroupId===old.id)&&(data.groupType!=='Security'||(data.groupScope??old.groupScope??'Global')!=='Global'))throw Error('A primary group must remain a global security group.');if(!['Security','Distribution'].includes(data.groupType))throw Error('Choose a group type.');const groupScope=data.groupScope??old?.groupScope??'Global';if(!['Global','Domain Local','Universal'].includes(groupScope))throw Error('Choose a valid group scope.');Object.assign(obj,{groupType:data.groupType,groupScope,members:old?.members||[]})}
 if(old){Object.assign(old,obj);return old}
 const added={id:d.next++,...obj};d.objects.push(added);if(type==='User'){const g=d.objects.find(x=>x.standardGroup==='Domain Users');if(g){added.primaryGroupId=g.id;g.members=[...new Set([...(g.members||[]),added.id])]}}return added;
}
function updateDirectoryObject(d,id,data,move=false){
 const o=get(d,id);if(!o||protectedObject(o))throw Error('Choose an editable directory object.');
 if(move&&o.protectedFromDeletion)throw Error('Remove accidental deletion protection before moving.');
 const parent=move?Number(data.parent):o.parent;
 const updated=saveObject(d,o.type,{title:data.name??o.name,parent,account:data.account??o.account,groupType:data.groupType??o.groupType,groupScope:data.groupScope??o.groupScope,state:data.state??(o.disabled?'Disabled':'Enabled'),operatingSystem:data.operatingSystem??o.operatingSystem,description:data.description??o.description,setting:o.setting,value:o.value},o.id);
 const general=['description','displayName','givenName','initials','surname','office','mail','webPage','street','city','region','postalCode','country','profilePath','logonScript','homeDirectory','telephone','mobile','homePhone','fax','ipPhone','jobTitle','department','company','manager','managedBy'];
 for(const k of general)if(Object.hasOwn(data,k)){const v=String(data[k]).trim();if(v.length>120)throw Error('Practice property values must be 120 characters or fewer.');updated[k]=v;}
 if(data.protectionPresent==='1'&&o.type==='OU')updated.protectedFromDeletion=data.protected==='on';
 return updated;
}
function deleteObject(d,id){const o=get(d,id);if(!o||protectedObject(o)||o.type==='Computer'&&workstationNames.includes(o.name))throw Error('This lab object is protected.');if(o.protectedFromDeletion)throw Error('Remove accidental deletion protection in Object properties before deleting.');if(o.type==='Group'&&d.objects.some(u=>u.type==='User'&&u.primaryGroupId===o.id))throw Error('Change the primary group for its members before deleting this group.');if(d.objects.some(x=>x.parent===id))throw Error('Move or delete the objects inside this OU first.');d.objects=d.objects.filter(x=>x.id!==id);d.objects.filter(x=>x.type==='Group').forEach(g=>g.members=(g.members||[]).filter(n=>n!==id));if(d.folder===id)d.folder=o.parent;return o}
function setMember(d,groupId,userId,add){
 const g=get(d,groupId),u=get(d,userId);
 if(g?.type!=='Group'||u?.type!=='User'||u.id===4)throw Error('Choose a group and a non-administrator user.');
 if(g.systemManaged&&g.standardGroup!=='Domain Users')throw Error('This group is protected.');
 if(!add&&u.primaryGroupId===g.id)throw Error('A primary group cannot be removed. Set another primary group first.');
 g.members=[...new Set(g.members||[])].filter(x=>x!==u.id);if(add)g.members.push(u.id);return g;
}
function setPrimaryGroup(d,userId,groupId){
 const u=get(d,userId),g=get(d,groupId);
 if(u?.type!=='User'||protectedObject(u))throw Error('Choose an editable user.');
 if(g?.type!=='Group'||g.groupType!=='Security'||(g.groupScope||'Global')!=='Global'||!(g.members||[]).includes(u.id))throw Error('Select a global security group the user already belongs to.');
 u.primaryGroupId=g.id;return u;
}
function accountAction(d,id,action,credential){const o=get(d,id);if(o?.type!=='User'||protectedObject(o))throw Error('Choose an editable lab user.');if(action==='unlock'){o.locked=false;o.failed=0}else if(action==='reset'){if(!credential?.salt||!credential?.digest)throw Error('Set a new fictional practice password first.');o.practiceCredential=credential;o.resetCount=(o.resetCount||0)+1;if(o.resetRequest==='pending')o.resetRequest='resolved'}else if(action==='lock'){o.locked=true;o.failed=3}else throw Error('Unknown account action.');return o}
async function attemptSignIn(d,account,password){
 const o=user(d,account);if(!o||o.id===4)return {ok:false,message:'Select a fictional employee account.'};
 if(o.disabled)return {ok:false,message:'Sign-in denied: account disabled.'};
 if(o.locked)return {ok:false,message:'Sign-in denied: account locked. Unlock it in DC01.'};
 if(typeof password!=='string'||!password.length)return {ok:false,message:'Enter a fictional practice password.'};
 const originalCredential=o.practiceCredential;
 const correct=await passwordMatches(o,password);
 if(user(d,account)!==o||o.practiceCredential!==originalCredential)return {ok:false,message:'Account changed. Try again.'};
 if(o.disabled)return {ok:false,message:'Sign-in denied: account disabled.'};
 if(o.locked)return {ok:false,message:'Sign-in denied: account locked. Unlock it in DC01.'};
 if(!correct){o.failed=(o.failed||0)+1;if(o.failed>=3){o.locked=true;return {ok:false,message:'Third failed attempt: account locked. Investigate and unlock on DC01.'}}return {ok:false,message:'Incorrect practice password. '+o.failed+' of 3 failed attempts.'}}
 o.failed=0;o.signInCount=(o.signInCount||0)+1;return {ok:true,message:'Signed in as '+o.account+'@lab.test.'}
}
function shareRead(s,account=s.who){const o=user(s.ad,account);if(!s.share||!allowed(o))return false;const p=get(s.ad,s.sharePrincipal);return p?.type==='User'?p.id===o.id:p?.type==='Group'&&p.groupType==='Security'&&(p.members||[]).includes(o.id)}
function syncLab(s){s.user=!!allowed(user(s.ad,'maya'));if(s.login&&!allowed(user(s.ad,s.who)))s.login=false;if(!s.login||!shareRead(s))s.file=false}
function mount(el,s,render,say,initialMode="folder"){
 const d=ensureComputerLayout(s.ad),button=(label,a,id=0,cl='')=>'<button type="button" class="'+cl+'" data-do="'+a+'" data-id="'+id+'">'+esc(label)+'</button>';
 let mode=['users','groups','policies','requests'].includes(initialMode)?initialMode:'folder',query='';
 // UI-only tree expansion state. Directory objects and account state stay in d.
 const collapsed=new Set();
 const folders=()=>d.objects.filter(isFolder);
 const selector=(id,type,object)=>{const candidates=[{id:0},...folders().filter(f=>!f.systemManaged&&(!['OU','GPO'].includes(type)||f.type==='OU'))].filter(f=>!object||!descendant(d,f.id,object.id));return '<label>Location<select name="parent">'+candidates.map(o=>'<option value="'+o.id+'" '+(o.id===id?'selected':'')+'>'+esc(path(d,o.id))+'</option>').join('')+'</select></label>'};
 const glyphs={
  root:'M3 5h18v14H3z M3 9h18 M7 14h4 M7 17h9',
  folder:'M3 7V4h7l3 3h8v13H3z M3 10h18',
  OU:'M3 7V4h7l3 3h8v13H3z M8 14h8 M12 11v6',
  User:'M12 3a4 4 0 1 0 0 8 4 4 0 1 0 0-8 M4 21v-2a8 6 0 0 1 16 0v2z',
  Group:'M8 4a3 3 0 1 0 0 6 3 3 0 1 0 0-6 M3 20v-3a5 5 0 0 1 10 0v3z M16 5a3 3 0 0 1 0 6 M16 14a5 5 0 0 1 5 5v1',
  Computer:'M3 4h18v13H3z M12 17v4 M8 21h8',
  GPO:'M5 3h14v18H5z M9 8h6 M9 13l2 2 4-4 M9 18h6',
  requests:'M4 12a8 8 0 1 1 3 6 M4 12V5 M4 12h7 M12 8v4l3 2',
  up:'M12 20V4 M6 10l6-6 6 6'
 };
 const glyph=(key)=>'<svg class="ad-glyph" aria-hidden="true" viewBox="0 0 24 24"><path d="'+(glyphs[key]||glyphs.folder)+'"/></svg>';
 const action=(label,a,id=0,cl='',symbol='')=>'<button type="button" class="'+cl+'" data-do="'+a+'" data-id="'+id+'">'+(symbol?glyph(symbol):'')+'<span>'+esc(label)+'</span></button>';
 const sortByName=(a,b)=>a.name.localeCompare(b.name,undefined,{sensitivity:'base'});
 const modeTitle=()=>mode==='folder'?path(d,d.folder):mode==='policies'?'Group Policy Management':mode==='users'?'Domain users':mode==='requests'?'Password reset requests':'Domain groups';
 function revealFolder(id){const seen=new Set();let current=id;while(!seen.has(current)){seen.add(current);collapsed.delete(current);if(!current)break;current=get(d,current)?.parent||0}}
 function treeNode(o,n=0){
  const id=o?.id||0,name=o?.name||'LAB.TEST',kids=folders().filter(f=>f.parent===id).sort(sortByName),open=!collapsed.has(id);
  const toggle=kids.length?'<button type="button" class="ad-disclosure" data-do="toggleFolder" data-id="'+id+'" aria-expanded="'+open+'" aria-label="'+esc((open?'Collapse ':'Expand ')+name)+'" title="'+esc((open?'Collapse ':'Expand ')+name)+'"><span aria-hidden="true">'+(open?'−':'+')+'</span></button>':'<span class="ad-disclosure-space" aria-hidden="true"></span>';
  return '<div class="ad-branch" style="--depth:'+Math.min(n,10)+'"><div class="ad-tree-row">'+toggle+action(name,'folder',id,'ad-folder',o?.type==='OU'?'OU':o?'folder':'root')+'</div></div>'+(open?kids.map(child=>treeNode(child,n+1)).join(''):'')
 }
 const typeLabel={User:'New user',Computer:'New computer',OU:'New OU',Group:'New group',GPO:'New GPO'};
 const objectType=o=>o.directoryClass|| (o.type==='OU'?'Organizational unit':o.type==='GPO'?'Group Policy Object':o.type==='Group'?o.groupType+' group':o.type);
 const summary=o=>o.type==='User'?o.account+'@lab.test'+(o.resetRequest==='pending'?' · Password reset requested':o.resetRequest==='resolved'?' · Reset completed':''):o.type==='Group'?o.account+' · '+(o.members||[]).length+' member(s)':o.type==='GPO'?o.setting+' = '+o.value:o.type==='Computer'?[o.operatingSystem||'Unspecified',o.description||o.name+'.lab.test'].join(' · '):o.description||d.objects.filter(x=>x.parent===o.id).length+' object(s)';
 const statusText=o=>o.type==='User'?accountStatus(o):o.type==='GPO'?(o.disabled?'Disabled':'Enabled'):'—';
 function getItems(){
  const q=query.trim().toLowerCase();
  return d.objects.filter(o=>q?[o.name,o.account,o.type,statusText(o),objectType(o),summary(o),path(d,o.parent)].some(v=>String(v||'').toLowerCase().includes(q)):mode==='policies'?o.type==='GPO':mode==='users'?o.type==='User':mode==='groups'?o.type==='Group':mode==='requests'?o.type==='User'&&o.resetRequest==='pending':o.parent===d.folder).sort(sortByName);
 }
 function rows(items=getItems()){
  const showLocation=!!query.trim()||mode!=='folder';
  return items.length?items.map(o=>{
   const status=statusText(o),symbol=o.type==='Container'?'folder':o.type;
   return '<tr><td><div class="ad-name-cell">'+action(o.name,isFolder(o)?'folder':'properties',o.id,'ad-object',symbol)+(isFolder(o)&&!protectedObject(o)?button('Properties','properties',o.id,'ad-folder-props'):'')+'</div></td><td>'+esc(objectType(o))+'</td><td>'+(status==='—'?'<span class="ad-empty-status">—</span>':'<span class="ad-state '+status.toLowerCase()+'">'+esc(status)+'</span>')+'</td><td><div class="ad-object-detail">'+esc(summary(o))+'</div>'+(showLocation?'<small class="ad-object-location">'+esc(path(d,o.parent))+'</small>':'')+'</td></tr>'
  }).join(''):'<tr><td colspan="4" class="ad-empty">'+(mode==='requests'&&!query.trim()?'No pending password reset requests.':'No matching objects.')+'</td></tr>'
 }
 const contextHeader=(title)=>'<div class="ad-console-header"><div class="ad-console-identity">'+glyph('root')+'<b>'+esc(title)+'</b><span>LAB.TEST</span></div><span class="ad-live">Connected · Simulation</span></div>';
 const challenge='<details class="ad-mission"><summary>Practice challenges</summary><ol><li>Unlock Alex Morgan, enroll PC01 in Device settings and test sign-in.</li><li>Create a Support OU and a fictional user. Move the user, link a Control Panel restriction and test it on PC01.</li><li>Add the user to TeamDocs Readers, grant that security group access on SRV01 and verify access on PC01. Remove membership and retry.</li><li>For the original TeamDocs exercise, create Maya Chen with sign-in maya.</li></ol></details><p class="ad-console-note">Fictional data only. Membership is direct, policy changes apply immediately and failed sign-in locks a user after three attempts in this training model.</p>';
 function list(){
  const items=getItems();
  const up=mode==='folder'&&d.folder!==0?action('Up','up',0,'ad-command ad-up','up'):'';
  el.innerHTML='<div class="ad-console">'+contextHeader('Directory console')+
   '<div class="ad-tools ad-commandbar" aria-label="Create directory objects">'+Object.entries(typeLabel).map(([k,l])=>action(l,k,0,'ad-command',k)).join('')+'</div>'+
   '<div class="ad-split"><div class="ad-tree" aria-label="Directory navigation"><div class="ad-tree-label">Directory tree</div><div class="ad-tree-nodes">'+treeNode(null)+'</div><div class="ad-tree-label ad-view-label">Directory views</div><div class="ad-filters">'+action('Domain users','users',0,'ad-view','User')+action('Domain groups','groups',0,'ad-view','Group')+action('Group Policy','policies',0,'ad-view','GPO')+action('Reset requests ('+d.objects.filter(o=>o.resetRequest==='pending').length+')','requests',0,'ad-view','requests')+'</div></div>'+
   '<div class="ad-items"><div class="ad-location-bar">'+up+'<strong id="adLocation">'+esc(query.trim()?'Search results':modeTitle())+'</strong><label class="ad-search"><span>Search</span><input id="adSearch" type="search" placeholder="Name, account or status" autocomplete="off"></label></div>'+
   '<div class="ad-table-scroll" tabindex="0" role="region" aria-label="Directory object list"><table class="ad-table"><thead><tr><th scope="col">Name</th><th scope="col">Type</th><th scope="col">Status</th><th scope="col">Details</th></tr></thead><tbody id="adRows">'+rows(items)+'</tbody></table></div><div class="ad-statusbar"><span id="adCount" role="status">'+items.length+' object(s)</span><span>DC01 · LAB.TEST</span></div></div></div>'+challenge+'</div>';
  if(mode==='folder')el.querySelector('.ad-folder[data-id="'+d.folder+'"]')?.setAttribute('aria-current','true');
  else el.querySelector('[data-do="'+mode+'"]')?.setAttribute('aria-current','true');
  const field=el.querySelector('#adSearch');field.value=query;field.oninput=()=>{query=field.value;const matches=getItems();el.querySelector('#adRows').innerHTML=rows(matches);el.querySelector('#adLocation').textContent=query.trim()?'Search results':modeTitle();el.querySelector('#adCount').textContent=matches.length+' object(s)'}
 }
 function finish(message,folder){if(folder!==undefined)d.folder=folder;syncLab(s);render();say(message)}
 function form(type,o){
  const editing=!!o,policy=type==='GPO',group=type==='Group',u=type==='User',locked=protectedObject(o);
  let parent=o?.parent??(get(d,d.folder)?.type==='Container'&&['OU','GPO'].includes(type)?0:d.folder||({User:1,Computer:2,Group:10}[type]||0));
  const opt=a=>a.map(v=>'<option>'+esc(v)+'</option>').join('');
  el.innerHTML='<div class="ad-property-sheet">'+contextHeader(editing?'Object properties':'Create directory object')+'<div class="ad-property-nav">'+button('← Directory console','back')+'<span>'+esc(editing?path(d,o.parent):modeTitle())+'</span></div><form class="ad-form"><div class="ad-form-title">'+glyph(type)+'<h3>'+esc(editing?o.name+' · '+objectType(o):typeLabel[type])+'</h3></div>'+
   '<label>'+({User:'Display name',Computer:'Computer name',OU:'Organizational unit name',Group:'Group name',GPO:'Group Policy Object name'}[type]||'Name')+'<input name="title" value="'+esc(o?.name||'')+'" required maxlength="48" '+(locked?'disabled':'')+'></label>'+
   (type==='Computer'?'<label>Operating system<select name="operatingSystem" '+(locked?'disabled':'')+'>'+[...new Set([o?.operatingSystem||'Unspecified',...workstationOS])].map(v=>'<option value="'+esc(v)+'" '+(v===(o?.operatingSystem||'Unspecified')?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label><label>Description<input name="description" maxlength="120" value="'+esc(o?.description||'')+'" '+(locked?'disabled':'')+'></label>':'')+
   (u||group?'<label>'+(u?'Sign-in name · @lab.test':'Group account name')+'<input name="account" value="'+esc(o?.account||'')+'" required maxlength="29" '+(locked?'disabled':'')+'></label>':'')+
   (u&&!editing?'<div class="ad-rule">Fictional practice password only. Leave both fields empty to use the public starter password <b>WII-Lab-2026!</b>. To choose your own, start with WII-Lab- and use 12 to 64 characters. Never enter a real password.</div><label>Practice password (optional)<input type="password" id="adNewPassword" autocomplete="new-password" maxlength="64"></label><label>Confirm practice password<input type="password" id="adConfirmPassword" autocomplete="new-password" maxlength="64"></label>':'')+
   (locked?'<p>Protected lab object · '+esc(path(d,o.parent))+'</p>':selector(parent,type,o))+
   (group?'<label>Group type<select name="groupType">'+opt(['Security','Distribution'])+'</select></label><p>Only Security groups can grant TeamDocs access. Distribution groups model mailing lists.</p>':'')+
   (policy?'<label>Configuration<select name="scope"><option>User</option><option>Computer</option></select></label><label>Setting<select name="setting"></select></label><label>Value<select name="value"></select></label><p>Policies apply immediately. Closest OU takes precedence; newest link wins at the same location.</p>':'')+
   ((u&&!locked)||policy?'<label>'+(u?'Account enabled state':'Policy link')+'<select name="state">'+opt(['Enabled','Disabled'])+'</select></label>':'')+
   (editing&&u?'<div class="ad-rule"><b>Account status · '+accountStatus(o)+'</b><br>Failed sign-ins: '+(o.failed||0)+' · Simulated resets: '+(o.resetCount||0)+'<br>Access history: '+(o.signInCount?'Returning user':'First-time user')+'<br>Reset request: '+(o.resetRequest==='pending'?'Pending':o.resetRequest==='resolved'?'Completed':'None')+'</div>':'')+
   (editing&&u&&!locked?'<div class="ad-tools">'+button('Unlock account','unlock',o.id)+button('Simulate lockout','lock',o.id)+'</div><details class="ad-mission"><summary>Reset practice password</summary><p>Enter a new fictional password starting with WII-Lab- (12 to 64 characters). Reset changes the password; unlocking is a separate action.</p><label>New practice password<input type="password" id="adNewPassword" autocomplete="new-password" maxlength="64"></label><label>Confirm practice password<input type="password" id="adConfirmPassword" autocomplete="new-password" maxlength="64"></label>'+button('Set new practice password','reset',o.id)+'</details>':'')+
   (editing&&group?'<h4>Group members</h4>'+((o.members||[]).map(id=>{const m=get(d,id);return m?'<div class="ad-row"><span>'+esc(m.name)+'</span>'+button('Remove','removeMember',id)+'</div>':''}).join('')||'<p>No members yet.</p>')+'<label>Add direct user member<select id="adMember"><option value="">Select user</option>'+d.objects.filter(x=>x.type==='User'&&x.id!==4&&!(o.members||[]).includes(x.id)).map(x=>'<option value="'+x.id+'">'+esc(x.name+' · '+x.account)+'</option>').join('')+'</select></label>'+button('Add member','addMember',o.id):'')+
   (editing&&u?'<h4>Member of</h4><p>'+esc(d.objects.filter(g=>g.type==='Group'&&(g.members||[]).includes(o.id)).map(g=>g.name+' ('+g.groupType+')').join(', ')||'No direct group memberships')+'</p>':'')+
   (editing&&patterns[type]?'<h4>Resultant policy</h4>'+result(d,o):'')+
   '<p role="alert"></p><div class="ad-tools">'+(!locked?'<button type="submit">'+(editing?'Save changes':policy?'Create and link':'Create '+type.toLowerCase())+'</button>':'')+(editing&&!locked&&!(o.type==='Computer'&&workstationNames.includes(o.name))?button('Delete object','delete',o.id,'ad-danger'):'')+button(editing?'Back':'Cancel','back')+'</div></form></div>';
  const f=el.querySelector('form'),c=f.elements,error=t=>el.querySelector('[role=alert]').textContent=t;
  if(c.state)c.state.value=o?.disabled?'Disabled':'Enabled';
  if(c.groupType)c.groupType.value=o?.groupType||'Security';
  if(policy){c.scope.value=patterns.Computer.includes(o?.setting)?'Computer':'User';c.setting.onchange=()=>c.value.innerHTML=opt(choices[c.setting.value]);c.scope.onchange=()=>{c.setting.innerHTML=opt(patterns[c.scope.value]);c.setting.onchange()};c.scope.onchange();if(o){c.setting.value=o.setting;c.setting.onchange();c.value.value=o.value}}
  let busy=false;
  async function customCredential(required=false){
   const p=f.querySelector('#adNewPassword'),q=f.querySelector('#adConfirmPassword');
   const value=p?.value||'',confirmed=q?.value||'';
   if(!required&&!value&&!confirmed)return null;
   if(value!==confirmed)throw Error('Practice passwords do not match.');
   if(!value)throw Error('Enter and confirm a new practice password.');
   const credential=await makePracticeCredential(value);
   if(p)p.value='';if(q)q.value='';
   return credential;
  }
  f.onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;try{
   const data=Object.fromEntries(new FormData(f));
   const credential=u&&!editing?await customCredential():null;
   if(!f.isConnected)return;
   const priorAccount=o?.account;
   const x=saveObject(d,type,data,o?.id);
   if(credential)x.practiceCredential=credential;
   if(priorAccount===s.who&&x.account!==s.who)s.login=false;
   finish((editing?'Updated ':'Created ')+type+' · '+x.name,x.parent)
  }catch(err){if(f.isConnected)error(err.message)}finally{busy=false}};
  // Enter in a reset field activates the password-reset action, not Save changes.
  if(editing&&u)for(const field of f.querySelectorAll('#adNewPassword,#adConfirmPassword')){
   field.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();f.querySelector('[data-do="reset"]')?.click()}})
  }
  f.onclick=async e=>{const b=e.target.closest('[data-do]');if(!b||b.dataset.do==='back')return;e.stopPropagation();if(busy)return;busy=true;const a=b.dataset.do,id=+b.dataset.id;try{
   if(a==='delete'){if(confirm('Delete this fictional object?')){deleteObject(d,id);finish('Deleted '+o.name,o.parent)}}
   else if(a==='addMember'){const n=Number(el.querySelector('#adMember').value);if(!n)throw Error('Select a user to add.');setMember(d,o.id,n,true);finish('Added group member · '+get(d,n).name,o.parent)}
   else if(a==='removeMember'){setMember(d,o.id,id,false);finish('Removed group member · '+get(d,id).name,o.parent)}
   else if(['lock','unlock','reset'].includes(a)){
    const credential=a==='reset'?await customCredential(true):null;
    if(!f.isConnected)return;
    accountAction(d,id,a,credential);
    finish((a==='reset'?'Practice password changed':a==='unlock'?'Unlocked account':'Simulated account lockout')+' · '+o.account,o.parent)
   }
  }catch(err){if(f.isConnected)error(err.message)}finally{busy=false}};
 }
 el.onclick=e=>{const b=e.target.closest('[data-do]');if(!b)return;const id=+b.dataset.id,a=b.dataset.do;
  if(a==='folder'){if(id!==0&&!isFolder(get(d,id)))return;d.folder=id;mode='folder';query='';revealFolder(id);list();el.querySelector('.ad-folder[data-id="'+id+'"]')?.focus?.({preventScroll:true})}
  else if(a==='toggleFolder'){if(collapsed.has(id))collapsed.delete(id);else collapsed.add(id);list();el.querySelector('[data-do="toggleFolder"][data-id="'+id+'"]')?.focus?.({preventScroll:true})}
  else if(a==='up'){if(mode==='folder'&&d.folder!==0){d.folder=get(d,d.folder)?.parent||0;query='';revealFolder(d.folder);list()}}
  else if(['policies','users','groups','requests'].includes(a)){mode=a;query='';list()}
  else if(a==='back')list();
  else if(a==='properties'){const o=get(d,id);if(o)form(o.type,o)}
  else if(typeLabel[a])form(a);
 };
 list();
}
return {init,ensureComputerLayout,protectedObject,workstationProfiles,workstationOS,serverRole,mount,join,result,settings,saveObject,updateDirectoryObject,deleteObject,setMember,setPrimaryGroup,accountAction,attemptSignIn,shareRead,syncLab,accountStatus,user,get,allowed,makePracticeCredential,defaultPracticePassword,requestPasswordReset};
})();

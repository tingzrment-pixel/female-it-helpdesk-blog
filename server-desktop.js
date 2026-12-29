/* Women In IT original server training desktop. All commands are interpreted locally. */
(()=>{
'use strict';
if(!document.documentElement.classList.contains('wii-server-desktop-mode'))return;
const root=document.getElementById('wii-server-desktop'),$=id=>document.getElementById(id),A=window.WIIServerLab,D=window.LabDirectory;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={manager:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M8 9v11M12 13h5m-5 4h5"/>',ad:'<rect x="9" y="3" width="6" height="6" rx="1"/><rect x="2" y="15" width="7" height="6" rx="1"/><rect x="15" y="15" width="7" height="6" rx="1"/><path d="M12 9v3M5.5 15v-3h13v3"/>',dns:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18"/>',dhcp:'<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M6 7.5h2M6 16.5h2M13 7.5h5M13 16.5h5"/>',ps:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 9 4 3-4 3m6 0h4"/>',start:'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>'};
Object.assign(icons,{all:'<rect x="3" y="3" width="14" height="11" rx="1"/><rect x="10" y="10" width="11" height="11" rx="1"/><path d="M4 18h3"/>',user:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 6 0 0 1 16 0v2Z"/>',groups:'<circle cx="8" cy="7" r="3"/><path d="M2 21v-3a6 5 0 0 1 12 0v3ZM16 4a3 3 0 0 1 0 6M17 14a5 5 0 0 1 5 5v2"/>',policy:'<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M9 7h6m-6 6 2 2 4-4m-6 7h6"/>',event:'<rect x="6" y="3" width="12" height="18" rx="1"/><path d="M9 7h6m-6 5h6m-6 5h4"/>',reset:'<path d="M4 12a8 8 0 1 1 3 6M4 12V5M4 12h7M12 8v4l3 2"/>',search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',screen:'<rect x="3" y="4" width="18" height="13" rx="1"/><path d="M12 17v4m-4 0h8"/>',checks:'<path d="M4 18h16M7 18v-6m5 6V5m5 13V9"/>',fullscreen:'<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>'});
const svg=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[k]+'</svg>';
const tools={manager:'Server Manager',ad:'Active Directory Users and Computers',dns:'DNS Console',dhcp:'DHCP Console',ps:'PowerShell'};
let store,serverState=null,storageError='',selectedUser='',selectedFolder=0,adAction='',managerView='dashboard',dnsAction='',dhcpView='reservations',dhcpAction=false,focus='manager',z=20,busy=false;
const windows=new Map(),defaults={manager:[22,25,610,390],ad:[200,155,640,420],dns:[100,65,650,420],dhcp:[125,90,650,420],ps:[350,415,490,225]};
try{store=A.createStore(localStorage,D);serverState=store.load()}catch(e){storageError=e.message}
const table=(cols,rows)=>'<div class="sw-table"><table><thead><tr>'+cols.map(x=>'<th scope="col">'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const msg=(s,error=false)=>{const n=$('sw-status');n.textContent=s;n.dataset.error=String(error);};
const field=(label,name,placeholder='',type='text')=>'<label>'+esc(label)+'<input name="'+name+'" type="'+type+'" placeholder="'+esc(placeholder)+'" maxlength="64" required autocomplete="off"></label>';
const folders=(d,ouOnly=false)=>[{id:0,name:'LAB.TEST'},...d.ad.objects.filter(o=>o.type==='OU'||(!ouOnly&&o.type==='Container'))];
const options=(list,chosen)=>list.map(x=>'<option value="'+esc(x.id)+'"'+(String(x.id)===String(chosen)?' selected':'')+'>'+esc(x.id===0?'LAB.TEST':x.name)+'</option>').join('');
const toolbar=(items)=>'<div class="sw-toolbar" role="group" aria-label="Console actions">'+items.join('')+'</div>';
const toolButton=(text,attr,value,disabled=false)=>'<button type="button" data-'+attr+'="'+esc(value)+'" '+(disabled?'disabled':'')+'>'+esc(text)+'</button>';
const toolLink=(text,href)=>'<a href="'+href+'">'+esc(text)+'</a>';
const glyph=(type)=>type==='User'?'♟':type==='Group'?'♟♟':type==='Computer'?'▣':'▰';
function renderManager(d){
 const status=d.on[0]&&d.lan[0],cards=Object.entries(A.services).map(([id,label])=>'<article><span class="sw-role-icon">'+svg(id==='NTDS'?'ad':id==='DNS'?'dns':'dhcp')+'</span><b>'+esc(label)+'</b><span class="sw-service '+(status&&d.server.services[id]==='Running'?'':'off')+'">● '+esc(status?d.server.services[id]:'Unavailable')+'</span><button type="button" data-service="'+id+'" data-run="'+(d.server.services[id]!=='Running')+'" '+(!status?'disabled':'')+'>'+(d.server.services[id]==='Running'?'Stop':'Start')+'</button></article>').join('');
 const nav='<aside class="sw-manager-nav" aria-label="Server sections">'+['Dashboard','Local server','Server inventory'].map((x,i)=>'<button type="button" data-manager-view="'+['dashboard','local','inventory'][i]+'" class="'+(managerView===['dashboard','local','inventory'][i]?'selected':'')+'">'+svg('manager')+esc(x)+'</button>').join('')+['ad','dns','dhcp'].map(k=>'<button type="button" data-open="'+k+'">'+svg(k)+esc(k==='ad'?'AD DS':k.toUpperCase())+'</button>').join('')+toolLink('File and storage services','/lab?view=classic#srv01')+'</aside>';
 let content;
 if(managerView==='local')content='<h2>Local server · DC01</h2>'+table(['Property','Value'],[['Computer name','DC01'],['Domain','LAB.TEST'],['IPv4 address',A.DC],['Connection',status?'Online':'Offline'],['Environment','Browser simulation']]);
 else if(managerView==='inventory')content='<h2>Server inventory</h2>'+table(['Server','Role','Connection'],[['DC01','Domain controller',status?'Online':'Offline'],['SRV01','File server',d.on[1]&&d.lan[1]?'Online':'Offline'],['LIN01','Linux system',d.on[2]&&d.lan[2]?'Online':'Offline']]);
 else content='<div class="sw-console-heading"><div><h2>Server Manager</h2><p>DC01 · LAB.TEST</p></div><span class="sw-pill">'+(status?'Online':'Offline')+'</span></div><div class="sw-role-grid">'+cards+'</div><div class="sw-manager-stats"><div><span>Directory users</span><strong>'+A.users(d).length+'</strong></div><div><span>DNS records</span><strong>'+d.server.dns.length+'</strong></div><div><span>DHCP reservations</span><strong>'+d.server.dhcp.reservations.length+'</strong></div></div>';
 return toolbar([toolButton('Dashboard','manager-view','dashboard'),toolButton('Refresh','refresh-console','manager'),toolLink('Advanced tools','/lab?view=classic')])+'<div class="sw-manager-layout">'+nav+'<div class="sw-manager-body">'+content+'</div></div>';
}
function renderAD(d){
 const users=A.users(d);if(!users.some(o=>o.account===selectedUser))selectedUser=users.find(o=>o.id!==4)?.account||'';
 if(!folders(d).some(o=>o.id===selectedFolder))selectedFolder=0;
 const staff=users.find(o=>o.account===selectedUser),disabled=!staff||staff.id===4,sel=d.ad.objects.find(o=>o.id===selectedFolder);
 const tree=folders(d).map(o=>'<button type="button" data-ad-folder="'+o.id+'" class="sw-tree-node '+(o.id===selectedFolder?'selected':'')+'" aria-pressed="'+(o.id===selectedFolder)+'"><span aria-hidden="true">'+(o.id===0?'▦':'▰')+'</span>'+esc(o.name)+'</button>').join('');
 const objects=(selectedFolder===0?d.ad.objects.filter(o=>['User','Group','Computer'].includes(o.type)):d.ad.objects.filter(o=>o.parent===selectedFolder));
 let panel='';
 if(adAction==='user')panel='<form data-form="user"><h3>Create user</h3><div class="sw-fields">'+field('Full name','name','Alice Chen')+field('Sign-in name','login','alice.chen')+'<label>Organization<select name="parent">'+options(folders(d),selectedFolder||d.ad.objects.find(o=>o.type==='OU'&&o.name.toLowerCase()==='it department')?.id||1)+'</select></label></div><div class="sw-buttons"><button type="submit" class="sw-primary">Create user</button>'+toolButton('Cancel','ad-action','')+'</div></form>';
 else if(adAction==='ou')panel='<form data-form="ou"><h3>Create organizational unit</h3><div class="sw-fields">'+field('OU name','name','Support')+'<label>Parent<select name="parent">'+options(folders(d,true),sel?.type==='OU'?selectedFolder:0)+'</select></label></div><div class="sw-buttons"><button type="submit" class="sw-primary">Create OU</button>'+toolButton('Cancel','ad-action','')+'</div></form>';
 else if(adAction==='reset'||adAction==='unlock')panel='<form data-form="account"><h3>'+(adAction==='reset'?'Reset password':'Unlock account')+'</h3><div class="sw-fields"><label>Employee<select name="login" id="sw-user-select">'+users.filter(o=>o.id!==4).map(o=>'<option value="'+esc(o.account)+'"'+(o.account===selectedUser?' selected':'')+'>'+esc(o.name)+' · '+esc(o.account)+'</option>').join('')+'</select></label>'+(adAction==='reset'?'<label>New fictional password<input name="password" type="password" autocomplete="new-password" maxlength="64" placeholder="WII-Lab-…" required></label>':'')+'</div><div class="sw-buttons"><button type="submit" name="operation" value="'+adAction+'" class="sw-primary" '+(disabled?'disabled':'')+'>'+(adAction==='reset'?'Reset password':'Unlock account')+'</button>'+toolButton('Cancel','ad-action','')+'</div></form>';
 const rows=objects.map(o=>[o.type==='User'?'<button type="button" data-select-user="'+esc(o.account)+'" class="sw-object '+(selectedUser===o.account?'selected':'')+'"><span aria-hidden="true">'+glyph(o.type)+'</span>'+esc(o.name)+'</button>':'<span class="sw-object-label"><span aria-hidden="true">'+glyph(o.type)+'</span>'+esc(o.name)+'</span>',esc(o.type),esc(o.account||d.ad.objects.find(x=>x.id===o.parent)?.name||'LAB.TEST'),o.type==='User'?'<span class="sw-user-state '+(D.accountStatus(o)==='Enabled'?'':'off')+'">'+esc(D.accountStatus(o))+'</span>':'—']);
 return toolbar([toolButton('New user','ad-action','user'),toolButton('New OU','ad-action','ou'),toolButton('Reset password','ad-action','reset',disabled),toolButton('Unlock account','ad-action','unlock',disabled),toolButton('Refresh','refresh-console','ad')])+'<div class="sw-dir-layout"><aside><h3>Directory tree</h3>'+tree+'</aside><div class="sw-directory-body"><div class="sw-location"><b>'+esc(sel?.name||'LAB.TEST')+'</b><span>'+objects.length+' objects</span></div>'+panel+table(['Name','Type','Account / location','Status'],rows)+(objects.length?'':'<p>No objects in this location.</p>')+'<div class="sw-selection">Selected account: '+esc(staff?.name||'None')+'</div></div></div>';
}
function renderDNS(d){
 const form=dnsAction==='add'?'<form data-form="dns"><h3>New host (A)</h3><div class="sw-fields">'+field('Host name','name','intranet')+field('IPv4 address','ip','192.168.10.25')+'</div><button class="sw-primary" type="submit">Add record</button> '+toolButton('Cancel','dns-action','')+'</form>':dnsAction==='lookup'?'<form data-form="lookup"><h3>Resolve host</h3><div class="sw-fields">'+field('Host name','name','intranet.lab.test')+'</div><button type="submit">Resolve</button> '+toolButton('Cancel','dns-action','')+'</form>':'';
 return toolbar([toolButton('New host (A)','dns-action','add'),toolButton('Resolve host','dns-action','lookup'),toolButton('Refresh','refresh-console','dns')])+'<div class="sw-dir-layout"><aside><h3>DNS · DC01</h3><div class="sw-folder">▰ Forward lookup zones</div><div class="sw-tree-node selected">▰ lab.test</div></aside><div class="sw-directory-body"><div class="sw-location"><b>lab.test</b><span>'+esc(d.server.services.DNS)+'</span></div>'+form+table(['Name','Type','IP address'],d.server.dns.map(x=>[esc(x.name),'A',esc(x.ip)]))+'</div></div>';
}
function renderDHCP(d){
 const dh=d.server.dhcp,rows=dh[dhcpView].map(x=>[esc(x.name),esc(x.ip),esc(x.mac)]);
 const form=dhcpAction?'<form data-form="dhcp"><h3>New reservation</h3><div class="sw-fields">'+field('Client name','name','training-pc')+field('IPv4 address','ip','192.168.10.60')+field('Client MAC','mac','02-00-00-00-00-60')+'</div><button class="sw-primary" type="submit">Add reservation</button> '+toolButton('Cancel','dhcp-action','close')+'</form>':'';
 return toolbar([toolButton('New reservation','dhcp-action','open'),toolButton('Refresh','refresh-console','dhcp')])+'<div class="sw-dir-layout"><aside><h3>DHCP · DC01</h3><div class="sw-folder">▰ IPv4 · '+esc(dh.scope)+'</div><button type="button" data-dhcp-view="reservations" class="sw-tree-node '+(dhcpView==='reservations'?'selected':'')+'">Reservations</button><button type="button" data-dhcp-view="leases" class="sw-tree-node '+(dhcpView==='leases'?'selected':'')+'">Address leases</button></aside><div class="sw-directory-body"><div class="sw-location"><b>'+(dhcpView==='reservations'?'Reservations':'Address leases')+'</b><span>'+esc(d.server.services.DHCPServer)+'</span></div>'+form+table(['Client','IP address','Client ID'],rows)+(rows.length?'':'<p>No reservations yet.</p>')+'<p>Scope: '+esc(dh.start)+' – '+esc(dh.end)+'</p></div></div>';
}
const renderers={manager:renderManager,ad:renderAD,dns:renderDNS,dhcp:renderDHCP};
function refresh(){let changed=false;try{const next=store.load();changed=JSON.stringify(next)!==JSON.stringify(serverState);serverState=next;storageError='';}catch(e){storageError=e.message;msg(storageError,true);updateNetwork();return}if(changed)for(const [k,w] of windows){if(renderers[k])w.querySelector('.sw-window-content').innerHTML=renderers[k](serverState)}renderGuide();updateNetwork();}
// Browser-local clock and a simulation-only desktop tray.
let volume=70,previousVolume=70;
function updateClock(){
 const now=new Date(),clock=$('sw-clock-time'),day=$('sw-clock-date');
 clock.textContent=now.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});
 day.textContent=now.toLocaleDateString([], {month:'short',day:'numeric',year:'numeric'});
 clock.setAttribute('datetime',now.toISOString());
}
function updateNetwork(){
 const btn=$('sw-network'),detail=$('sw-network-detail');
 const connected=!!(serverState?.on[0]&&serverState?.lan[0])&&!storageError;
 const status=storageError?'State unavailable':connected?'Connected':serverState?.on[0]?'Network disconnected':'DC01 powered off';
 btn.dataset.connection=connected?'connected':'disconnected';
 btn.setAttribute('aria-label','Simulated network: '+status);btn.title='Network: '+status;detail.textContent=status;
}
function updateVolume(){
 const btn=$('sw-volume'),muted=volume===0;
 btn.dataset.muted=String(muted);btn.setAttribute('aria-label',muted?'Simulated volume muted':'Simulated volume '+volume+' percent');btn.title=muted?'Volume muted':'Volume: '+volume+'%';
 btn.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+(muted?'M3 9h4l5-4v14l-5-4H3zM16 9l5 6m0-6l-5 6':volume<=35?'M3 9h4l5-4v14l-5-4H3zM16 9a4.5 4.5 0 0 1 0 6':'M3 9h4l5-4v14l-5-4H3zM16 9a4.5 4.5 0 0 1 0 6M18.5 6a8 8 0 0 1 0 12')+'"/></svg>';
 $('sw-volume-level').textContent=volume+'%';$('sw-volume-slider').value=String(volume);$('sw-mute').textContent=muted?'Unmute':'Mute';
}
function closeTray(){for(const id of ['network','volume']){$('sw-'+id+'-popover').hidden=true;$('sw-'+id).setAttribute('aria-expanded','false')}}
function toggleTray(id){const pop=$('sw-'+id+'-popover'),willOpen=pop.hidden;closeTray();$('sw-start-menu').hidden=true;$('sw-start').setAttribute('aria-expanded','false');pop.hidden=!willOpen;$('sw-'+id).setAttribute('aria-expanded',String(willOpen));}
function renderGuide(){if(!serverState)return;const checks=A.checks(serverState);$('sw-progress').textContent=checks.filter(x=>x.pass).length+' / '+checks.length+' complete';$('sw-checks').innerHTML=checks.map(c=>'<li class="'+(c.pass?'done':'')+'"><span aria-hidden="true">'+(c.pass?'✓':'○')+'</span>'+esc(c.label)+'</li>').join('');$('sw-guide-result').textContent=checks.every(c=>c.pass)?'All requirements met. Ready for resolution.':'Complete the remaining ticket requirements.';}
function terminal(w){w.querySelector('.sw-window-content').innerHTML='<div class="sw-terminal"><pre class="sw-output" role="log" aria-live="polite">WII PowerShell training console\nDC01 · LAB.TEST · simulated commands only\nType help to list the supported subset.\n</pre><form data-form="command" class="sw-command"><label for="sw-command-input">PS LAB:\\&gt;</label><input id="sw-command-input" name="command" autocomplete="off" spellcheck="false" maxlength="500" aria-label="Simulated PowerShell command"><button type="submit">Run</button></form></div>'}
function appendTerminal(w,s){const pre=w.querySelector('.sw-output');pre.textContent=(pre.textContent+s+'\n').slice(-24000);pre.scrollTop=pre.scrollHeight}
function constrain(w){const stage=$('sw-stage');if(!stage.clientWidth||w.classList.contains('maximized'))return;const width=Math.min(w.offsetWidth,stage.clientWidth),height=Math.min(w.offsetHeight,stage.clientHeight);w.style.left=Math.max(0,Math.min(parseFloat(w.style.left)||0,Math.max(0,stage.clientWidth-width)))+'px';w.style.top=Math.max(0,Math.min(parseFloat(w.style.top)||0,Math.max(0,stage.clientHeight-height)))+'px'}
function setFocus(k){focus=k;for(const [id,w] of windows){w.classList.toggle('focused',id===k);if(id===k){w.style.zIndex=String(++z);w.hidden=false}}renderTaskbar()}
function renderTaskbar(){const n=$('sw-tasks');n.innerHTML=[...windows].map(([k,w])=>'<button type="button" data-open="'+k+'" class="'+(k===focus&&!w.hidden?'active':'')+'" aria-label="Open '+esc(tools[k])+'">'+svg(k)+'<span>'+esc(tools[k])+'</span></button>').join('')}
function filterStart(q=''){
 const query=q.trim().toLowerCase();
 const menu=$('sw-start-menu');
 let count=0;
 menu.querySelectorAll('.sw-start-app').forEach(n=>{n.hidden=!n.dataset.startName.includes(query);if(!n.hidden)count++});
 menu.querySelectorAll('[data-start-group]').forEach(n=>{n.hidden=[...n.querySelectorAll('.sw-start-app')].every(x=>x.hidden)});
 $('sw-start-empty').hidden=count!==0;
}
function toggleStart(willOpen){
 const menu=$('sw-start-menu');menu.hidden=!willOpen;$('sw-start').setAttribute('aria-expanded',String(willOpen));
 if(willOpen){$('sw-start-search-wrap').hidden=true;$('sw-start-find').setAttribute('aria-expanded','false');$('sw-start-search').value='';filterStart();$('sw-start-dismiss').focus?.();}
 else $('sw-start').focus?.();
}
function open(k){
 if(!tools[k]||storageError){if(storageError)msg(storageError,true);return}
 let w=windows.get(k);if(!w){
  w=document.createElement('section');w.className='sw-window';w.dataset.window=k;w.setAttribute('aria-label',tools[k]);const [x,y,width,height]=defaults[k];Object.assign(w.style,{left:x+'px',top:y+'px',width:width+'px',height:height+'px'});
  w.innerHTML='<header class="sw-window-bar" tabindex="0">'+svg(k)+'<strong>'+esc(tools[k])+'</strong><span class="sw-window-controls"><button type="button" data-window-action="min" aria-label="Minimize '+esc(tools[k])+'">−</button><button type="button" data-window-action="max" aria-label="Maximize or restore '+esc(tools[k])+'">□</button><button type="button" data-window-action="close" aria-label="Close '+esc(tools[k])+'">×</button></span></header><div class="sw-window-content"></div>';
  $('sw-stage').append(w);windows.set(k,w);if(k==='ps')terminal(w);else w.querySelector('.sw-window-content').innerHTML=renderers[k](serverState);
  const bar=w.querySelector('.sw-window-bar');let drag=null;
  bar.addEventListener('pointerdown',e=>{if(e.button!==0||e.target.closest('button')||w.classList.contains('maximized')||matchMedia('(max-width:700px)').matches)return;setFocus(k);drag={x:e.clientX,y:e.clientY,left:parseFloat(w.style.left)||0,top:parseFloat(w.style.top)||0};bar.setPointerCapture(e.pointerId);e.preventDefault()});
  bar.addEventListener('pointermove',e=>{if(!drag)return;w.style.left=drag.left+e.clientX-drag.x+'px';w.style.top=drag.top+e.clientY-drag.y+'px';constrain(w)});
  bar.addEventListener('pointerup',()=>drag=null);bar.addEventListener('pointercancel',()=>drag=null);
 }
 w.hidden=false;setFocus(k);constrain(w);$('sw-start-menu').hidden=true;$('sw-start').setAttribute('aria-expanded','false');
}
function closeOrMin(w,close){const k=w.dataset.window;if(close){windows.delete(k);w.remove()}else w.hidden=true;if(focus===k){const remaining=[...windows].filter(([,v])=>!v.hidden).sort((a,b)=>Number(b[1].style.zIndex)-Number(a[1].style.zIndex));focus=remaining[0]?.[0]||'';if(focus)setFocus(focus)}renderTaskbar()}
root.addEventListener('pointerdown',e=>{const w=e.target.closest('.sw-window');if(w&&focus!==w.dataset.window)setFocus(w.dataset.window)});
root.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 const redraw=k=>{const w=windows.get(k);if(w&&serverState)w.querySelector('.sw-window-content').innerHTML=renderers[k](serverState)};
 if(b.id==='sw-network'){updateNetwork();toggleTray('network');return}
 if(b.id==='sw-volume'){toggleTray('volume');return}
 if(b.id==='sw-mute'){if(volume>0){previousVolume=volume;volume=0}else volume=previousVolume||70;updateVolume();return}
 if(b.dataset.startManager){managerView=b.dataset.startManager;open('manager');redraw('manager');return}
 if(b.id==='sw-start-dismiss'){toggleStart(false);return}
 if(b.id==='sw-start-find'){const wrap=$('sw-start-search-wrap');wrap.hidden=!wrap.hidden;b.setAttribute('aria-expanded',String(!wrap.hidden));if(!wrap.hidden)$('sw-start-search').focus?.();else{$('sw-start-search').value='';filterStart()}return}
 if(b.id==='sw-start-desktop'){for(const w of windows.values())w.hidden=true;focus='';renderTaskbar();toggleStart(false);return}
 if(b.id==='sw-start-guide'){toggleStart(false);root.querySelector('.sw-guide')?.scrollIntoView?.({block:'nearest',behavior:'smooth'});$('sw-verify').focus?.();return}
 if(b.id==='sw-start-fullscreen'){toggleStart(false);const target=root.querySelector('.sw-shell');try{const op=document.fullscreenElement?document.exitFullscreen?.():target?.requestFullscreen?.();op?.catch(()=>msg('Full screen unavailable in this browser.',true))}catch(e){msg('Full screen unavailable in this browser.',true)}return}
 if(b.dataset.managerView){managerView=b.dataset.managerView;redraw('manager');return}
 if(b.hasAttribute('data-ad-folder')){selectedFolder=Number(b.dataset.adFolder);redraw('ad');return}
 if(b.hasAttribute('data-select-user')){selectedUser=b.dataset.selectUser;redraw('ad');return}
 if(b.hasAttribute('data-ad-action')){adAction=b.dataset.adAction;redraw('ad');return}
 if(b.hasAttribute('data-dns-action')){dnsAction=b.dataset.dnsAction;redraw('dns');return}
 if(b.hasAttribute('data-dhcp-view')){dhcpView=b.dataset.dhcpView;redraw('dhcp');return}
 if(b.hasAttribute('data-dhcp-action')){dhcpAction=b.dataset.dhcpAction==='open';if(dhcpAction)dhcpView='reservations';redraw('dhcp');return}
 if(b.dataset.refreshConsole){refresh();redraw(b.dataset.refreshConsole);msg('Console refreshed.');return}
 if(b.dataset.open){open(b.dataset.open);return}
 if(b.id==='sw-start'){closeTray();toggleStart($('sw-start-menu').hidden);return}
 if(b.dataset.windowAction){const w=b.closest('.sw-window');if(b.dataset.windowAction==='close')closeOrMin(w,true);else if(b.dataset.windowAction==='min')closeOrMin(w,false);else{w.classList.toggle('maximized');constrain(w)}return}
 if(b.dataset.service){try{const result=store.change(x=>A.serviceAction(x,b.dataset.service,b.dataset.run==='true'));refresh();msg(result)}catch(err){msg(err.message,true)}return}
 if(b.id==='sw-verify'){refresh();if(storageError||!serverState)return;msg(A.checks(serverState).every(x=>x.pass)?'Ticket verified: all requirements satisfied.':'Verification complete. Review the remaining items.');return}
 if(b.id==='sw-reset'){if(!confirm('Reset the shared LAB.TEST training domain, including users, DNS, DHCP, service settings and connected workstation enrollments?'))return;try{store.reset();refresh();msg('Shared lab reset to defaults.')}catch(err){msg(err.message,true)}}
});
root.addEventListener('input',e=>{if(e.target.id==='sw-start-search')filterStart(e.target.value);if(e.target.id==='sw-volume-slider'){volume=Math.max(0,Math.min(100,Number(e.target.value)||0));if(volume>0)previousVolume=volume;updateVolume()}});
root.addEventListener('change',e=>{if(e.target.id==='sw-user-select')selectedUser=e.target.value});
root.addEventListener('submit',async e=>{const form=e.target,type=form.dataset.form;if(!type)return;e.preventDefault();if(busy)return;busy=true;const v=Object.fromEntries(new FormData(form));try{let result;
 if(type==='command'){
  const input=form.elements.command,w=form.closest('.sw-window'),line=input.value.trim();input.value='';if(!line)return;
  appendTerminal(w,'PS LAB:\\> '+(/set-adaccountpassword/i.test(line)?'[Password reset command — input hidden]':line));
  try{result=await A.command(store,D,line);if(result?.clear)w.querySelector('.sw-output').textContent='';else appendTerminal(w,String(result||''));refresh();msg('Command completed.')}catch(err){appendTerminal(w,'Error: '+err.message);msg(err.message,true)}input.focus();return;
 }
 if(type==='user'){result=store.change(x=>A.addUser(x,D,{name:v.name,login:v.login,parent:Number(v.parent)}));selectedUser=result.account;selectedFolder=Number(v.parent);adAction='';result='Created '+result.account+'@lab.test'}
 else if(type==='ou'){const ou=store.change(x=>A.addOU(x,D,{name:v.name,parent:Number(v.parent)}));selectedFolder=ou.id;adAction='';result='Created OU '+ou.name}
 else if(type==='account'){const op=e.submitter?.value;selectedUser=v.login;if(op==='unlock')result='Unlocked '+store.change(x=>A.userAction(x,D,v.login,'unlock')).account;else if(op==='reset'){const credential=await D.makePracticeCredential(v.password);form.elements.password.value='';result='Password reset for '+store.change(x=>A.userAction(x,D,v.login,'reset',credential)).account}}
 else if(type==='dns'){result=store.change(x=>A.addDNS(x,v.name,v.ip));dnsAction=''}
 else if(type==='lookup'){const ip=A.resolveDNS(store.load(),v.name);result=ip?v.name+' → '+ip:'Host not found.'}
 else if(type==='dhcp'){result=store.change(x=>A.addReservation(x,v.name,v.ip,v.mac));dhcpAction=false;dhcpView='reservations'}
 refresh();msg(result||'Completed.');
 }catch(err){msg(err.message,true)}finally{busy=false}
});
window.addEventListener('storage',e=>{if(e.key===A.KEY||e.key===null){refresh();msg('Shared training state updated from another tab.')}});
window.addEventListener('resize',()=>{for(const w of windows.values())constrain(w)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeTray();if(e.key==='Escape'&&!$('sw-start-menu').hidden)toggleStart(false)});
root.querySelectorAll('[data-tool-icon]').forEach(n=>n.innerHTML=svg(n.dataset.toolIcon));
updateClock();updateNetwork();updateVolume();window.setInterval?.(updateClock,1000);
if(storageError){msg(storageError,true);$('sw-progress').textContent='Storage unavailable';return}
open('manager');open('ad');open('ps');if(location.hash==='#directory'||matchMedia('(max-width:700px)').matches)setFocus(location.hash==='#directory'?'ad':'manager');renderGuide();msg('Connected to shared LAB.TEST practice state.');
})();

/* Women In IT original server training desktop. All commands are interpreted locally. */
(()=>{
'use strict';
if(!document.documentElement.classList.contains('wii-server-desktop-mode'))return;
const root=document.getElementById('wii-server-desktop'),$=id=>document.getElementById(id),A=window.WIIServerLab,D=window.LabDirectory;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={manager:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M8 9v11M12 13h5m-5 4h5"/>',ad:'<rect x="9" y="3" width="6" height="6" rx="1"/><rect x="2" y="15" width="7" height="6" rx="1"/><rect x="15" y="15" width="7" height="6" rx="1"/><path d="M12 9v3M5.5 15v-3h13v3"/>',dns:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18"/>',dhcp:'<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M6 7.5h2M6 16.5h2M13 7.5h5M13 16.5h5"/>',ps:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 9 4 3-4 3m6 0h4"/>',start:'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>'};
Object.assign(icons,{all:'<rect x="3" y="3" width="14" height="11" rx="1"/><rect x="10" y="10" width="11" height="11" rx="1"/><path d="M4 18h3"/>',user:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 6 0 0 1 16 0v2Z"/>',groups:'<circle cx="8" cy="7" r="3"/><path d="M2 21v-3a6 5 0 0 1 12 0v3ZM16 4a3 3 0 0 1 0 6M17 14a5 5 0 0 1 5 5v2"/>',policy:'<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M9 7h6m-6 6 2 2 4-4m-6 7h6"/>',event:'<rect x="6" y="3" width="12" height="18" rx="1"/><path d="M9 7h6m-6 5h6m-6 5h4"/>',reset:'<path d="M4 12a8 8 0 1 1 3 6M4 12V5M4 12h7M12 8v4l3 2"/>',search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',screen:'<rect x="3" y="4" width="18" height="13" rx="1"/><path d="M12 17v4m-4 0h8"/>',checks:'<path d="M4 18h16M7 18v-6m5 6V5m5 13V9"/>',fullscreen:'<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>'});
const svg=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[k]+'</svg>';
const tools={manager:'Server Manager',ad:'Active Directory Users and Computers',dns:'DNS Manager',dhcp:'DHCP Manager',ps:'PowerShell'};
let store,serverState=null,storageError='',selectedUser='',selectedFolder=0,selectedObject=0,adQuery='',adAction='',managerView='dashboard',dnsAction='',dnsView='forward',dhcpView='leases',dhcpAction='',focus='',z=20,busy=false;
const windows=new Map(),defaults={manager:[28,24,1000,560],ad:[100,82,950,525],dns:[100,65,650,420],dhcp:[125,90,650,420],ps:[350,415,490,225]};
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
 const online=!!(d.on[0]&&d.lan[0]),running=id=>online&&d.server.services[id]==='Running',status=id=>online?d.server.services[id]:'Unavailable';
 const badge=(ok,label)=>'<span class="sw-service sw-health '+(ok?'':'off')+'"><span aria-hidden="true">●</span> '+esc(label)+'</span>';
 const nav='<aside class="sw-manager-nav" aria-label="Server sections"><div class="sw-manager-brand">'+svg('manager')+'<div><b>WII Server Lab</b><small>DC01 · LAB.TEST</small></div></div>'+[['Dashboard','dashboard','manager'],['Local server','local','screen'],['All servers','inventory','all'],['Role service controls','services','checks']].map(([x,k,i])=>'<button type="button" data-manager-view="'+k+'" class="'+(managerView===k?'selected':'')+'">'+svg(i)+esc(x)+'</button>').join('')+'<div class="sw-nav-section">ADMINISTRATION</div>'+[['AD DS','ad'],['DNS','dns'],['DHCP','dhcp'],['PowerShell','ps']].map(([x,k])=>'<button type="button" data-open="'+k+'">'+svg(k)+esc(x)+'</button>').join('')+toolLink('File and storage services','/lab?view=classic#srv01')+toolLink('Tools & diagnostics','/lab?view=classic')+'</aside>';
 const labels={dashboard:'Overview',local:'Local server',inventory:'Server inventory',services:'Role service controls'};
 const serviceRows=Object.entries(A.services).map(([id,label])=>[esc(label),badge(running(id),status(id)),esc(id),toolButton(d.server.services[id]==='Running'?'Stop':'Start','service',id,!online).replace('data-service="'+id+'"','data-service="'+id+'" data-run="'+(d.server.services[id]!=='Running')+'"')]);
 const overview=table(['Service','Status','Identifier','Action'],serviceRows);
 const quick=(icon,title,detail,action)=>'<article class="sw-quick-item"><span class="sw-quick-icon">'+svg(icon)+'</span><div><b>'+title+'</b><small>'+detail+'</small></div>'+action+'</article>';
 const card=(icon,title,state,detail,metric,value,action)=>'<article class="sw-overview-card"><div class="sw-role-top"><span>'+svg(icon)+'<b>'+title+'</b></span>'+state+'</div><p>'+detail+'</p><div class="sw-role-value"><strong>'+esc(value)+'</strong><span>'+metric+'</span></div><div class="sw-role-action">'+action+'</div></article>';
 let content;
 if(managerView==='local')content='<h2>Local server · DC01</h2>'+table(['Property','Value'],[['Computer name','DC01'],['Domain','LAB.TEST'],['IPv4 address',A.DC],['Connection',online?'Online':'Offline'],['Environment','Browser simulation']])+toolButton('Service controls','manager-view','services');
 else if(managerView==='inventory')content='<h2>Server inventory</h2>'+table(['Server','Role','Connection'],[['DC01','Domain controller',online?'Online':'Offline'],['SRV01','File server',d.on[1]&&d.lan[1]?'Online':'Offline'],['LIN01','Linux system',d.on[2]&&d.lan[2]?'Online':'Offline']]);
 else if(managerView==='services')content='<h2>Role service controls</h2><p>Start or stop the installed simulated services.</p>'+overview;
 else content='<section class="sw-manager-welcome"><div><h2>Manage your practice server</h2><p>Quick access to DC01 configuration and training roles.</p></div><div class="sw-quick-grid">'+quick('screen','Configure local server','DC01 · '+esc(A.DC),toolButton('Open','manager-view','local'))+quick('checks','Manage installed roles','AD DS, DNS and DHCP',toolButton('Manage','manager-view','services'))+quick('all','Server inventory','See connected practice servers',toolButton('View','manager-view','inventory'))+'</div></section><div class="sw-section-heading"><h3>Roles and server health</h3><span>Live simulated state</span></div><div class="sw-overview-grid">'+card('ad','AD DS',badge(running('NTDS'),status('NTDS')),'LAB.TEST · Directory services','Directory users',A.users(d).length,toolButton('Manage users and OUs','open','ad'))+card('dns','DNS',badge(running('DNS'),status('DNS')),'Forward zone · lab.test','Host records',d.server.dns.length,toolButton('Open DNS','open','dns'))+card('dhcp','DHCP',badge(running('DHCPServer'),status('DHCPServer')),esc(d.server.dhcp.start)+' – '+esc(d.server.dhcp.end),'Leases · '+d.server.dhcp.reservations.length+' reservations',d.server.dhcp.leases.length,toolButton('Open DHCP','open','dhcp'))+card('screen','Local server',badge(online,online?'Online':'Offline'),'DC01 · '+esc(A.DC),'Connected servers',d.on.filter((v,i)=>v&&d.lan[i]).length,toolButton('View properties','manager-view','local'))+'</div><section class="sw-service-overview"><div class="sw-section-heading"><h3>Service status and actions</h3>'+toolLink('Open event log','/lab?view=classic#event-log')+'</div>'+overview+'</section>';
 return '<div class="sw-manager-layout sw-manager-refresh">'+nav+'<div class="sw-manager-body"><div class="sw-console-crumb"><span>Server Manager <b>› '+esc(labels[managerView]||'Overview')+'</b></span><span class="sw-last-refresh">Updated '+esc(new Date().toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}))+'</span>'+toolButton('Refresh','refresh-console','manager')+'</div>'+content+'</div></div>';
}
function renderAD(d){
 const users=A.users(d);if(!users.some(o=>o.account===selectedUser)&&!selectedObject)selectedUser=users.find(o=>o.id!==4)?.account||'';
 if(!folders(d).some(o=>o.id===selectedFolder))selectedFolder=0;
 const staff=users.find(o=>o.account===selectedUser),disabled=!staff||staff.id===4,sel=d.ad.objects.find(o=>o.id===selectedFolder);
 const picked=d.ad.objects.find(o=>o.id===selectedObject);
 const treeButton=(id,label,depth)=>'<button type="button" data-ad-folder="'+id+'" class="sw-tree-node '+(id===selectedFolder?'selected':'')+'" aria-pressed="'+(id===selectedFolder)+'" style="--indent:'+depth+'"><span aria-hidden="true">'+(id===0?'▦':'▰')+'</span>'+esc(label)+'</button>';
 const makeTree=(parent,depth,seen=new Set())=>folders(d).filter(o=>o.id!==0&&o.parent===parent&&!seen.has(o.id)).map(o=>treeButton(o.id,o.name,depth)+makeTree(o.id,depth+1,new Set([...seen,o.id]))).join('');
 const tree=treeButton(0,'LAB.TEST',0)+makeTree(0,1);
 const allObjects=(selectedFolder===0?d.ad.objects.filter(o=>['User','Group','Computer'].includes(o.type)):d.ad.objects.filter(o=>o.parent===selectedFolder));
 const objects=allObjects.filter(o=>!adQuery||[o.name,o.account,o.type,o.groupType,o.description].some(v=>String(v||'').toLowerCase().includes(adQuery.toLowerCase())));
 const description=o=>o.description|| (o.type==='User'?'Sign-in: '+o.account:o.type==='Group'?(o.groupType||'Group')+' · '+(o.members||[]).length+' members':o.type==='Computer'?'Domain computer':o.type==='OU'?'Organizational unit':o.type);
 const kind=o=>o.type==='Group'?(o.groupType||'Directory')+' group':o.type;
 let panel='';
 if(adAction==='user')panel='<form data-form="user"><h3>Create user</h3><div class="sw-fields">'+field('Full name','name','Alice Chen')+field('Sign-in name','login','alice.chen')+'<label>Organization<select name="parent">'+options(folders(d),selectedFolder||d.ad.objects.find(o=>o.type==='OU'&&o.name.toLowerCase()==='it department')?.id||1)+'</select></label></div><div class="sw-buttons"><button type="submit" class="sw-primary">Create user</button>'+toolButton('Cancel','ad-action','')+'</div></form>';
 else if(adAction==='group')panel='<form data-form="group"><h3>Create group</h3><div class="sw-fields">'+field('Group name','name','IT Support')+field('Group account name','login','it-support')+'<label>Group type<select name="groupType"><option>Security</option><option>Distribution</option></select></label><label>Location<select name="parent">'+options(folders(d),selectedFolder||1)+'</select></label></div><div class="sw-buttons"><button type="submit" class="sw-primary">Create group</button>'+toolButton('Cancel','ad-action','')+'</div></form>';
 else if(adAction==='find')panel='<form data-form="ad-find"><h3>Find in this location</h3><div class="sw-fields"><label>Search directory<input name="query" value="'+esc(adQuery)+'" placeholder="Name, account or type" maxlength="64"></label></div><div class="sw-buttons"><button type="submit" class="sw-primary">Find</button>'+toolButton('Clear','ad-action','clear-search')+'</div></form>';
 else if(adAction==='properties')panel=picked?'<div class="sw-properties"><h3>'+esc(picked.name)+' · Properties</h3>'+table(['Property','Value'],[['Object type',esc(kind(picked))],['Account',esc(picked.account||'Not applicable')],['Location',esc(A.pathOf(d,picked.parent))],['Description',esc(description(picked))],['Status',esc(picked.type==='User'?D.accountStatus(picked):'Present')]])+toolButton('Close','ad-action','')+'</div>':'<p>Choose an object to inspect its properties.</p>';
 else if(adAction==='ou')panel='<form data-form="ou"><h3>Create organizational unit</h3><div class="sw-fields">'+field('OU name','name','Support')+'<label>Parent<select name="parent">'+options(folders(d,true),sel?.type==='OU'?selectedFolder:0)+'</select></label></div><div class="sw-buttons"><button type="submit" class="sw-primary">Create OU</button>'+toolButton('Cancel','ad-action','')+'</div></form>';
 else if(adAction==='reset'||adAction==='unlock')panel='<form data-form="account"><h3>'+(adAction==='reset'?'Reset password':'Unlock account')+'</h3><div class="sw-fields"><label>Employee<select name="login" id="sw-user-select">'+users.filter(o=>o.id!==4).map(o=>'<option value="'+esc(o.account)+'"'+(o.account===selectedUser?' selected':'')+'>'+esc(o.name)+' · '+esc(o.account)+'</option>').join('')+'</select></label>'+(adAction==='reset'?'<label>New fictional password<input name="password" type="password" autocomplete="new-password" maxlength="64" placeholder="WII-Lab-…" required></label>':'')+'</div><div class="sw-buttons"><button type="submit" name="operation" value="'+adAction+'" class="sw-primary" '+(disabled?'disabled':'')+'>'+(adAction==='reset'?'Reset password':'Unlock account')+'</button>'+toolButton('Cancel','ad-action','')+'</div></form>';
 const rows=objects.map(o=>['<button type="button" '+(o.type==='User'?'data-select-user="'+esc(o.account)+'" ':'')+'data-select-object="'+o.id+'" class="sw-object '+(selectedObject===o.id?'selected':'')+'"><span aria-hidden="true">'+glyph(o.type)+'</span>'+esc(o.name)+'</button>',esc(kind(o)),esc(description(o)),o.type==='User'?'<span class="sw-user-state sw-health '+(D.accountStatus(o)==='Enabled'?'':'off')+'">● '+esc(D.accountStatus(o))+'</span>':o.type==='Group'?'<span class="sw-user-state sw-health">● Present</span>':'—']);
 const action=(label,key,icon,off=false)=>'<button type="button" data-ad-action="'+key+'" '+(off?'disabled':'')+'>'+svg(icon)+esc(label)+'</button>';
 const path=selectedFolder?A.pathOf(d,selectedFolder).split(',').slice(0,-2).reverse().map(x=>esc(x.slice(3))).join(' <span>›</span> '):'';
 return '<div class="sw-ad-workspace">'+toolbar([action('New user','user','user'),action('New group','group','groups'),action('New OU','ou','ad'),action('Reset password','reset','reset',disabled),action('Unlock account','unlock','user',disabled),action('Properties','properties','event',!picked),action('Find','find','search'),toolButton('Refresh','refresh-console','ad')])+'<div class="sw-ad-breadcrumb"><span>Directory workspace</span><span>›</span><b>LAB.TEST</b>'+(path?' <span>›</span> '+path:'')+'</div><div class="sw-ad-layout"><aside class="sw-ad-tree"><h3>Domain tree</h3><div class="sw-ad-host">'+svg('ad')+'DC01.lab.test</div>'+tree+'</aside><div class="sw-ad-objects"><div class="sw-ad-list-heading"><h2>'+esc(sel?.name||'LAB.TEST')+'</h2><p>'+objects.length+' objects · '+objects.filter(o=>o.type==='User').length+' users · '+objects.filter(o=>o.type==='Group').length+' groups</p></div>'+panel+table(['Name','Type','Description / account','Status'],rows)+(objects.length?'':'<p class="sw-ad-empty">No matching objects in this location.</p>')+'</div></div><div class="sw-ad-status"><span>Selected: '+esc(picked?.name||'None')+'</span><span>Filter: '+esc(adQuery||'Off')+'</span><span>Domain: LAB.TEST</span><span>DC01 · '+(d.on[0]&&d.lan[0]?'Connected':'Offline')+'</span></div></div>';

}
// Shared network-console components, original WII visual structure.
const netBadge=(active,label)=>'<span class="sw-health '+(active?'':'off')+'">● '+esc(label)+'</span>';
const netTool=(label,attr,value,icon,off=false)=>'<button type="button" data-'+attr+'="'+esc(value)+'" '+(off?'disabled':'')+'>'+svg(icon)+'<span>'+esc(label)+'</span></button>';
const netBranch=(title,depth,icon='manager')=>'<div class="sw-net-branch" style="--depth:'+depth+'">'+svg(icon)+esc(title)+'</div>';
const netNode=(label,attr,id,active,depth,icon='manager')=>'<button type="button" class="sw-net-node '+(active===id?'selected':'')+'" style="--depth:'+depth+'" data-'+attr+'="'+esc(id)+'" aria-pressed="'+(active===id)+'">'+svg(icon)+esc(label)+'</button>';
const netLayout=(title,tools,crumb,tree,heading,sub,content,status)=>'<div class="sw-net-workspace"><div class="sw-net-toolbar" role="group" aria-label="'+esc(title)+' actions">'+tools.join('')+'</div><div class="sw-net-crumb"><b>'+esc(title)+'</b><span>›</span> DC01.lab.test <span>›</span> '+esc(crumb)+'</div><div class="sw-net-layout"><aside class="sw-net-tree"><h3>'+esc(title)+' infrastructure</h3>'+tree+'</aside><div class="sw-net-panel"><div class="sw-net-heading"><h2>'+esc(heading)+'</h2><p>'+esc(sub)+'</p></div><div class="sw-net-content">'+content+'</div></div></div><div class="sw-net-status">'+status.map(x=>'<span>'+esc(x)+'</span>').join('')+'</div></div>';
const netField=(label,name,value,type='text')=>'<label>'+esc(label)+'<input name="'+esc(name)+'" type="'+type+'" value="'+esc(value)+'" maxlength="64" required autocomplete="off"></label>';
function renderDNS(d){
 const online=d.on[0]&&d.lan[0],active=online&&d.server.services.DNS==='Running',zone=dnsView==='reverse'?A.REVERSE:A.DOMAIN,records=A.dnsRecords(d,zone);
 const tree=netBranch('DNS',0,'dns')+netBranch('DC01.lab.test',1,'manager')+netBranch('Forward lookup zones',2,'all')+netNode('lab.test','dns-view','forward',dnsView,3,'event')+netBranch('Reverse lookup zones',2,'all')+netNode(A.REVERSE,'dns-view','reverse',dnsView,3,'event')+netNode('Resolver cache','dns-view','cache',dnsView,2,'reset')+netNode('Zone properties','dns-view','properties',dnsView,2,'policy');
 const toolbar=[netTool('New Host (A)','dns-action','add','event',!active),netTool('New CNAME','dns-action','cname','ad',!active),netTool('New MX','dns-action','mx','event',!active),netTool('New PTR','dns-action','ptr','user',!active),netTool('Resolve','dns-action','lookup','search',!active),netTool('Clear cache','dns-action','clear-cache','reset',!active),netTool('Refresh','refresh-console','dns','checks'),netTool('Properties','dns-view','properties','policy')];
 let form='',heading='',sub='',body='';
 const hostOptions=d.server.dns.map(x=>'<option value="'+esc(x.name+'.lab.test')+'">'+esc(x.name+'.lab.test')+'</option>').join('');
 const chooseHost='<label>Target host (A)<select name="target" required>'+hostOptions+'</select></label>';
 const actions='<div class="sw-buttons"><button class="sw-primary" type="submit">Save record</button>'+toolButton('Cancel','dns-action','')+'</div>';
 if(dnsAction==='add')form='<form data-form="dns"><h3>New host (A)</h3><div class="sw-fields">'+field('Host name','name','intranet')+field('IPv4 address','ip','192.168.10.25')+'</div>'+actions+'</form>';
 if(dnsAction==='cname'||dnsAction==='mx'||dnsAction==='ptr')form='<form data-form="dns-extra"><h3>New '+dnsAction.toUpperCase()+' record</h3><input type="hidden" name="type" value="'+dnsAction.toUpperCase()+'"><div class="sw-fields">'+field(dnsAction==='ptr'?'IPv4 address':dnsAction==='mx'?'Record name (@ for zone)':'Alias name','name',dnsAction==='ptr'?'192.168.10.20':dnsAction==='mx'?'@':'files')+chooseHost+(dnsAction==='mx'?netField('Preference','preference','10','number'):'')+'</div>'+actions+'</form>';
 if(dnsAction==='lookup')form='<form data-form="lookup"><h3>Resolve host or reverse IP</h3><div class="sw-fields">'+field('Host name or IPv4 address','name','dc01.lab.test')+'</div><div class="sw-buttons"><button class="sw-primary" type="submit">Resolve</button>'+toolButton('Cancel','dns-action','')+'</div></form>';
 if(dnsView==='properties'){heading='DNS zone properties';sub='Configured training zones and metadata';body=table(['Property','Value'],[['Forward zone',A.DOMAIN],['Reverse zone',A.REVERSE],['Primary server','DC01.lab.test'],['Default TTL','1 hour'],['Type','Browser-simulated primary'],['Service',esc(d.server.services.DNS)]])+ '<p>Zone creation, external forwarding and trust-point administration are outside this lab.</p>'}
 else if(dnsView==='cache'){heading='Resolver cache';const cached=d.server.dnsCache.filter(x=>x.expires>Date.now());sub=cached.length+' cached local answers';body=table(['Name','Address','TTL remaining'],cached.map(x=>[esc(x.name+'.lab.test'),esc(x.ip),Math.max(0,Math.ceil((x.expires-Date.now())/1000))+' seconds']))+(cached.length?'':'<p>No cached answers. Resolve a host to populate the cache.</p>')}
 else{heading=(dnsView==='reverse'?'Reverse lookup zone: ':'Forward lookup zone: ')+zone;sub=records.length+' resource records · Simulated primary zone';body=table(['Name','Type','Data / IP address','TTL','Status'],records.map(x=>[esc(x.name==='@'?'(zone root)':x.name),esc(({SOA:'Start of authority (SOA)',NS:'Name server (NS)',A:'Host (A)',CNAME:'Alias (CNAME)',MX:'Mail exchanger (MX)',PTR:'Pointer (PTR)'})[x.type]),esc(x.data),'1 hour',netBadge(active,active?'Available':'Unavailable')]))+(records.length?'':'<p>No PTR records in this zone. Select New PTR to create one.</p>')+'<div class="sw-net-actions">'+netTool(dnsView==='reverse'?'Add pointer record':'Add host record','dns-action',dnsView==='reverse'?'ptr':'add','event',!active)+netTool('Zone properties','dns-view','properties','policy')+'</div>'}
 return netLayout('DNS Manager',toolbar,dnsView==='reverse'?'Reverse lookup zones › '+zone:dnsView==='forward'?'Forward lookup zones › '+zone:heading,tree,heading,sub,form+body,[active?'DNS service running':online?'DNS stopped':'DC01 disconnected','Zone: '+zone,'Simulated · '+(online?'Connected to DC01':'Offline')]);
}
function renderDHCP(d){
 const dh=d.server.dhcp,online=d.on[0]&&d.lan[0],active=online&&d.server.services.DHCPServer==='Running',pool=dh.start+' – '+dh.end,scope='Scope ['+dh.scope+']';
 const nodes=[['Address pool','pool','all'],['Address leases','leases','screen'],['Reservations','reservations','user'],['Scope options','options','policy'],['Scope properties','properties','event']];
 const tree=netBranch('DHCP',0,'dhcp')+netBranch('DC01.lab.test',1,'manager')+netBranch('IPv4',2,'all')+netBranch(scope,3,'dhcp')+nodes.map(([label,id,i])=>netNode(label,'dhcp-view',id,dhcpView,4,i)).join('');
 const tools=[netTool('Configure scope','dhcp-action','scope','manager',!active),netTool('New reservation','dhcp-action','open','user',!active),netTool('Reconcile','dhcp-action','reconcile','checks',!active),netTool('Refresh','refresh-console','dhcp','reset'),netTool('Properties','dhcp-view','properties','policy')];
 let form='',heading='',sub='',body='';
 if(dhcpAction==='open')form='<form data-form="dhcp"><h3>New reservation</h3><div class="sw-fields">'+field('Client name','name','training-pc')+field('IPv4 address','ip','192.168.10.60')+field('Client MAC','mac','02-00-00-00-00-60')+'</div><div class="sw-buttons"><button class="sw-primary" type="submit">Add reservation</button>'+toolButton('Cancel','dhcp-action','close')+'</div></form>';
 if(dhcpAction==='scope')form='<form data-form="dhcp-scope"><h3>Configure existing IPv4 scope</h3><p>Keep the pool within 192.168.10.50–199. Existing assignments must be retained.</p><div class="sw-fields">'+netField('Start IP','start',dh.start)+netField('End IP','end',dh.end)+netField('Lease duration (days)','leaseDays',dh.options.leaseDays,'number')+netField('DNS server','dns',dh.options.dns)+'<label>Router (optional)<input name="router" value="'+esc(dh.options.router)+'" placeholder="Not configured" maxlength="15"></label></div><div class="sw-buttons"><button class="sw-primary" type="submit">Save scope</button>'+toolButton('Cancel','dhcp-action','close')+'</div></form>';
 if(dhcpView==='pool'){heading='Address pool';sub='Configured IPv4 range';body=table(['Start IP address','End IP address','Range type'],[[esc(dh.start),esc(dh.end),'Assignment pool']])+ '<p>One training scope is available. Configure its range and options without removing existing assignments.</p>'}
 else if(dhcpView==='options'){heading='Scope options';sub='Configured training settings';body=table(['Option','Description','Value'],[['003','Router',esc(dh.options.router||'Not configured')],['006','DNS servers',esc(dh.options.dns)],['015','DNS domain name','lab.test']])}
 else if(dhcpView==='properties'){heading='Scope properties';sub='IPv4 · '+scope;body=table(['Property','Value'],[['Scope ID',esc(dh.scope)],['Subnet mask','255.255.255.0'],['Address range',esc(pool)],['Lease duration',dh.options.leaseDays+' days'],['Service',esc(d.server.services.DHCPServer)]])+ '<p>Lease expiry and live address assignment are not timed by this browser simulation.</p>'}
 else {const reserved=dhcpView==='reservations',items=reserved?dh.reservations:dh.leases;heading=reserved?'Reservations':'Address leases';sub=items.length+' '+(reserved?'reservations':'leases')+' · Pool: '+pool+' · Configured duration: '+dh.options.leaseDays+' days';body=table(['Client IP address','Name','Lease expiration','Type','Unique ID (MAC)','Status'],items.map(x=>[esc(x.ip),esc(x.name),reserved?'Not leased':'Not tracked',reserved?'Reservation':'DHCP',esc(x.mac.match(/.{2}/g).join('-')),netBadge(active,active?(reserved?'Reserved':'Listed'):'Unavailable')]))+(items.length?'':'<p>No '+(reserved?'reservations':'leases')+' listed.</p>')}
 body+='<div class="sw-net-actions">'+netTool('New IP reservation','dhcp-action','open','user',!active)+netTool('Configure scope & options','dhcp-action','scope','policy',!active)+'</div>';
 return netLayout('DHCP Manager',tools,'IPv4 › '+scope+' › '+heading,tree,scope+' — '+heading,sub,form+body,[dh.leases.length+' leases · '+dh.reservations.length+' reservations',active?'DHCP service running':online?'DHCP stopped':'DC01 disconnected','Simulated · '+(online?'Connected to DC01':'Offline')]);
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
function toggleStart(willOpen,returnFocus=true){
 const menu=$('sw-start-menu');menu.hidden=!willOpen;$('sw-start').setAttribute('aria-expanded',String(willOpen));
 if(willOpen){$('sw-start-search-wrap').hidden=true;$('sw-start-find').setAttribute('aria-expanded','false');$('sw-start-search').value='';filterStart();$('sw-start-dismiss').focus?.();}
 else if(returnFocus)$('sw-start').focus?.();
}
function open(k){
 if(!tools[k]||storageError){if(storageError)msg(storageError,true);return}
 let w=windows.get(k);if(!w){
  w=document.createElement('section');w.className='sw-window';w.classList.toggle('maximized',true);w.dataset.window=k;w.setAttribute('aria-label',tools[k]);const [x,y,width,height]=defaults[k];Object.assign(w.style,{left:x+'px',top:y+'px',width:width+'px',height:height+'px'});
  w.innerHTML='<header class="sw-window-bar" tabindex="0">'+svg(k)+'<strong>'+esc(tools[k])+'</strong><span class="sw-window-controls"><button type="button" data-window-action="min" aria-label="Minimize '+esc(tools[k])+'">−</button><button type="button" data-window-action="max" aria-pressed="true" aria-label="Maximize or restore '+esc(tools[k])+'">□</button><button type="button" data-window-action="close" aria-label="Close '+esc(tools[k])+'">×</button></span></header><div class="sw-window-content"></div>';
  $('sw-stage').append(w);windows.set(k,w);if(k==='ps')terminal(w);else w.querySelector('.sw-window-content').innerHTML=renderers[k](serverState);
  const bar=w.querySelector('.sw-window-bar');let drag=null;
  bar.addEventListener('pointerdown',e=>{if(e.button!==0||e.target.closest('button')||w.classList.contains('maximized')||matchMedia('(max-width:700px)').matches)return;setFocus(k);drag={x:e.clientX,y:e.clientY,left:parseFloat(w.style.left)||0,top:parseFloat(w.style.top)||0};bar.setPointerCapture(e.pointerId);e.preventDefault()});
  bar.addEventListener('pointermove',e=>{if(!drag)return;w.style.left=drag.left+e.clientX-drag.x+'px';w.style.top=drag.top+e.clientY-drag.y+'px';constrain(w)});
  bar.addEventListener('pointerup',()=>drag=null);bar.addEventListener('pointercancel',()=>drag=null);
 }
 w.hidden=false;setFocus(k);constrain(w);$('sw-start-menu').hidden=true;$('sw-start').setAttribute('aria-expanded','false');
}
function closeOrMin(w,close){const k=w.dataset.window;if(close){windows.delete(k);w.remove()}else w.hidden=true;if(focus===k){const remaining=[...windows].filter(([,v])=>!v.hidden).sort((a,b)=>Number(b[1].style.zIndex)-Number(a[1].style.zIndex));focus=remaining[0]?.[0]||'';if(focus)setFocus(focus)}renderTaskbar()}
root.addEventListener('pointerdown',e=>{if(!$('sw-start-menu').hidden&&!e.target.closest('#sw-start-menu')&&!e.target.closest('#sw-start'))toggleStart(false,false);const w=e.target.closest('.sw-window');if(w&&focus!==w.dataset.window)setFocus(w.dataset.window)});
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
 if(b.hasAttribute('data-ad-folder')){selectedFolder=Number(b.dataset.adFolder);selectedObject=0;adQuery='';adAction='';redraw('ad');return}
 if(b.hasAttribute('data-select-object')){selectedObject=Number(b.dataset.selectObject);if(b.dataset.selectUser)selectedUser=b.dataset.selectUser;else selectedUser='';redraw('ad');return}
 if(b.hasAttribute('data-select-user')){selectedUser=b.dataset.selectUser;selectedObject=A.users(serverState).find(o=>o.account===selectedUser)?.id||0;redraw('ad');return}
 if(b.hasAttribute('data-ad-action')){adAction=b.dataset.adAction;if(adAction==='clear-search'){adQuery='';adAction=''};redraw('ad');return}
 if(b.hasAttribute('data-dns-view')){dnsView=b.dataset.dnsView;dnsAction='';redraw('dns');return}
 if(b.hasAttribute('data-dns-action')){const action=b.dataset.dnsAction;if(action==='clear-cache'){try{const result=store.change(A.clearDNSCache);refresh();redraw('dns');msg(result)}catch(err){msg(err.message,true)}return}dnsAction=action;if(['add','cname','mx'].includes(action))dnsView='forward';if(action==='ptr')dnsView='reverse';redraw('dns');return}
 if(b.hasAttribute('data-dhcp-view')){dhcpView=b.dataset.dhcpView;dhcpAction='';redraw('dhcp');return}
 if(b.hasAttribute('data-dhcp-action')){const action=b.dataset.dhcpAction;if(action==='reconcile'){try{const result=A.reconcileScope(store.load());msg(result.issues.length?result.issues.join('; '):'Reconcile check: '+result.count+' assignments reviewed; no conflicts.',!!result.issues.length)}catch(err){msg(err.message,true)}return}dhcpAction=action==='close'?'':action;if(action==='open')dhcpView='reservations';if(action==='scope')dhcpView='properties';redraw('dhcp');return}
 if(b.dataset.refreshConsole){refresh();redraw(b.dataset.refreshConsole);msg('Console refreshed.');return}
 if(b.dataset.open){open(b.dataset.open);return}
 if(b.id==='sw-start'){closeTray();toggleStart($('sw-start-menu').hidden);return}
 if(b.dataset.windowAction){const w=b.closest('.sw-window');if(b.dataset.windowAction==='close')closeOrMin(w,true);else if(b.dataset.windowAction==='min')closeOrMin(w,false);else{const maximized=w.classList.toggle('maximized');b.setAttribute('aria-pressed',String(maximized));constrain(w)}return}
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
  if(/^(dnsmgmt|dhcpmgmt)\.msc$/i.test(line)){open(line.toLowerCase().startsWith('dns')?'dns':'dhcp');appendTerminal(w,'Opened simulated management console.');msg('Opened practice console.');return;}
  try{result=await A.command(store,D,line);if(result?.clear)w.querySelector('.sw-output').textContent='';else appendTerminal(w,String(result||''));refresh();msg('Command completed.')}catch(err){appendTerminal(w,'Error: '+err.message);msg(err.message,true)}input.focus();return;
 }
 if(type==='user'){result=store.change(x=>A.addUser(x,D,{name:v.name,login:v.login,parent:Number(v.parent)}));selectedUser=result.account;selectedObject=result.id;selectedFolder=Number(v.parent);adAction='';result='Created '+result.account+'@lab.test'}
 else if(type==='group'){const group=store.change(x=>{if(!x.on[0]||!x.lan[0]||x.server.services.NTDS!=='Running')throw Error('AD DS is unavailable. Check Server Manager.');return D.saveObject(x.ad,'Group',{title:v.name,account:v.login,parent:Number(v.parent),groupType:v.groupType})});selectedFolder=group.parent;selectedObject=group.id;adAction='';result='Created group '+group.name}
 else if(type==='ad-find'){adQuery=String(v.query||'').trim();adAction='';const w=windows.get('ad');if(w)w.querySelector('.sw-window-content').innerHTML=renderAD(serverState);msg('Directory search updated.');return}
 else if(type==='ou'){const ou=store.change(x=>A.addOU(x,D,{name:v.name,parent:Number(v.parent)}));selectedFolder=ou.id;adAction='';result='Created OU '+ou.name}
 else if(type==='account'){const op=e.submitter?.value;selectedUser=v.login;if(op==='unlock')result='Unlocked '+store.change(x=>A.userAction(x,D,v.login,'unlock')).account;else if(op==='reset'){const credential=await D.makePracticeCredential(v.password);form.elements.password.value='';result='Password reset for '+store.change(x=>A.userAction(x,D,v.login,'reset',credential)).account}}
 else if(type==='dns'){result=store.change(x=>A.addDNS(x,v.name,v.ip));dnsAction=''}
 else if(type==='dns-extra'){result=store.change(x=>A.addDNSExtra(x,v.type,v.name,v.target,v.preference));dnsAction='';dnsView=v.type==='PTR'?'reverse':'forward'}
 else if(type==='lookup'){const ip=store.change(x=>A.lookupDNS(x,v.name));result=ip?v.name+' → '+ip:'Host not found.'}
 else if(type==='dhcp'){result=store.change(x=>A.addReservation(x,v.name,v.ip,v.mac));dhcpAction='';dhcpView='reservations'}
 else if(type==='dhcp-scope'){result=store.change(x=>A.configureScope(x,v));dhcpAction='';dhcpView='properties'}
 refresh();if(type==='dhcp-scope'){const w=windows.get('dhcp');if(w)w.querySelector('.sw-window-content').innerHTML=renderDHCP(serverState)}msg(result||'Completed.');
 }catch(err){msg(err.message,true)}finally{busy=false}
});
window.addEventListener('storage',e=>{if(e.key===A.KEY||e.key===null){refresh();msg('Shared training state updated from another tab.')}});
window.addEventListener('resize',()=>{for(const w of windows.values())constrain(w)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeTray();if(e.key==='Escape'&&!$('sw-start-menu').hidden)toggleStart(false)});
root.querySelectorAll('[data-tool-icon]').forEach(n=>n.innerHTML=svg(n.dataset.toolIcon));
updateClock();updateNetwork();updateVolume();window.setInterval?.(updateClock,1000);
if(storageError){msg(storageError,true);$('sw-progress').textContent='Storage unavailable';return}
// Normal entry is a clean desktop. Preserve intentional directory deep links from learning materials.
if(location.hash==='#directory')open('ad');
else renderTaskbar();
renderGuide();msg(location.hash==='#directory'?'Connected to shared LAB.TEST practice state.':'Connected to LAB.TEST. Select Start to open a practice console.');
})();

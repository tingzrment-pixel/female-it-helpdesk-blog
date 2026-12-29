/* Original WII browser-only training engine. No real server, network or command execution. */
(function(root){
'use strict';
const KEY='wii.enterprise.lab.v1',uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const DOMAIN='lab.test',DC='192.168.10.10',SCOPE='192.168.10.0',REVERSE='10.168.192.in-addr.arpa',TTL=3600;
const copy=x=>structuredClone(x), required=(v,m)=>{if(!v)throw Error(m);return v;};
const ipv4=s=>typeof s==='string'&&/^(0|[1-9]\d{0,2})(\.(0|[1-9]\d{0,2})){3}$/.test(s)&&s.split('.').every(x=>+x<=255);
const host=s=>String(s||'').trim().toLowerCase().replace(/\.lab\.test\.?$/,'');
const nameOK=s=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(s);
const localHost=s=>{const v=host(s);required(nameOK(v),'Enter a simple host in lab.test.');return v+'.'+DOMAIN;};
const poolIP=s=>ipv4(s)&&s.startsWith('192.168.10.')&&+s.split('.')[3]>=50&&+s.split('.')[3]<=199;
const octet=s=>+s.split('.')[3];
const mac=s=>String(s||'').replace(/[:-]/g,'').toUpperCase();
const services={NTDS:'Active Directory Domain Services',DNS:'DNS Server',DHCPServer:'DHCP Server'};
function defaults(directory){
 const ad=directory.init();
 return {epoch:uid(),ad:{next:ad.next,objects:ad.objects},enrolled:{windows:false,mac:false,linux:false},
 clientNetwork:Object.fromEntries(['windows','mac','linux'].map(k=>[k,{on:true,lan:true,dns:DC}])),on:[true,true,true],lan:[true,true,true],share:false,sharePrincipal:null,server:serverDefaults()};
}
function serverDefaults(){return {version:1,dns:[{name:'dc01',ip:DC},{name:'srv01',ip:'192.168.10.20'},{name:'lin01',ip:'192.168.10.40'}],dnsExtra:[],dnsCache:[],dhcp:{options:{leaseDays:8,dns:DC,router:''},scope:SCOPE,start:'192.168.10.50',end:'192.168.10.199',leases:[{name:'training-client',ip:'192.168.10.51',mac:'020000000051'}],reservations:[]},services:{NTDS:'Running',DNS:'Running',DHCPServer:'Running'}}}
function validate(d){
 required(d&&typeof d.epoch==='string'&&Number.isInteger(d.ad?.next)&&Array.isArray(d.ad.objects)&&d.ad.objects.every(x=>x&&Number.isInteger(x.id)&&typeof x.name==='string'&&typeof x.type==='string')&&Array.isArray(d.on)&&d.on.length===3&&Array.isArray(d.lan)&&d.lan.length===3&&d.enrolled&&['windows','mac','linux'].every(k=>d.clientNetwork?.[k]),'Shared lab data is invalid. Existing data has not been overwritten.');
 if(!d.server)d.server=serverDefaults();
 const s=d.server;
 // Additive migration: keep the legacy A-record array unchanged for connected workstations.
 if(s.dnsExtra===undefined)s.dnsExtra=[];
 if(s.dnsCache===undefined)s.dnsCache=[];
 if(s.dhcp&&s.dhcp.options===undefined)s.dhcp.options={leaseDays:8,dns:DC,router:''};
 required(s.version===1&&Array.isArray(s.dns)&&s.dns.every(x=>x&&nameOK(x.name)&&ipv4(x.ip))&&s.dhcp?.scope===SCOPE&&Array.isArray(s.dhcp.leases)&&Array.isArray(s.dhcp.reservations)&&[...s.dhcp.leases,...s.dhcp.reservations].every(x=>x&&typeof x.name==='string'&&ipv4(x.ip)&&/^[A-F0-9]{12}$/.test(x.mac))&&Object.keys(services).every(k=>['Running','Stopped'].includes(s.services?.[k])),'Server state is invalid. Existing data has not been overwritten.');
 required(Array.isArray(s.dnsExtra)&&s.dnsExtra.every(x=>x&&['CNAME','MX','PTR'].includes(x.type)&&(x.type==='PTR'?poolIP(x.name)||ipv4(x.name)&&x.name.startsWith('192.168.10.'):nameOK(x.name)||x.type==='MX'&&x.name==='@')&&typeof x.target==='string'&&x.target.endsWith('.'+DOMAIN)&&nameOK(host(x.target))&&(x.type!=='MX'||Number.isInteger(x.preference)&&x.preference>=0&&x.preference<=65535))&&Array.isArray(s.dnsCache)&&s.dnsCache.every(x=>x&&nameOK(x.name)&&ipv4(x.ip)&&Number.isFinite(x.expires)),'Invalid DNS extension state.');
 required(poolIP(s.dhcp.start)&&poolIP(s.dhcp.end)&&octet(s.dhcp.start)<=octet(s.dhcp.end)&&Number.isInteger(s.dhcp.options?.leaseDays)&&s.dhcp.options.leaseDays>=1&&s.dhcp.options.leaseDays<=365&&ipv4(s.dhcp.options.dns)&&(!s.dhcp.options.router||ipv4(s.dhcp.options.router)&&s.dhcp.options.router.startsWith('192.168.10.')),'Invalid DHCP scope settings.');
 return d;
}
function createStore(storage,directory){
 let envelope=null;
 function read(){const raw=storage.getItem(KEY);if(raw===null){const initial={revision:uid(),data:defaults(directory)};storage.setItem(KEY,JSON.stringify(initial));return initial}const e=JSON.parse(raw);required(typeof e?.revision==='string','Invalid lab revision.');validate(e.data);directory.ensureComputerLayout?.(e.data.ad);return e;}
 function load(){envelope=read();return copy(envelope.data);}
 function change(fn){const latest=read(),draft=copy(latest.data),result=fn(draft);validate(draft);const next={revision:uid(),data:draft};storage.setItem(KEY,JSON.stringify(next));envelope=next;return result;}
 function reset(){read();const next={revision:uid(),data:defaults(directory)};storage.setItem(KEY,JSON.stringify(next));envelope=next;return copy(next.data);}
 return {load,change,reset,get serverState(){return copy(envelope?.data||load())}};
}
const users=d=>d.ad.objects.filter(o=>o.type==='User');
const ous=d=>d.ad.objects.filter(o=>o.type==='OU');
const account=d=>String(d||'').toLowerCase().replace(/@lab\.test$/,'');
function requireService(d,key){required(d.on[0]&&d.lan[0], 'DC01 is offline or disconnected. Check the Virtual Tool.');required(d.server.services[key]==='Running',services[key]+' is stopped. Start it in Server Manager.');}
function pathOf(d,id){let parts=[],seen=new Set();while(id){required(!seen.has(id),'Invalid directory path.');seen.add(id);const o=required(d.ad.objects.find(x=>x.id===id),'Directory location not found.');parts.push((o.type==='OU'?'OU=':'CN=')+o.name);id=o.parent;}return [...parts,'DC=lab','DC=test'].join(',');}
function parentId(d,path,fallback=1){if(path===undefined||path==='')return fallback;const p=String(path).toLowerCase();if(p==='dc=lab,dc=test')return 0;return required(d.ad.objects.find(o=>['OU','Container'].includes(o.type)&&pathOf(d,o.id).toLowerCase()===p),'Location not found in LAB.TEST.').id;}
function addUser(d,dir,{name,login,parent=1,enabled=true}){requireService(d,'NTDS');return dir.saveObject(d.ad,'User',{title:name,account:login,parent,state:enabled?'Enabled':'Disabled'});}
function computerStatus(d,dir,o){const role=dir.serverRole(o);if(role){const i=role==='Domain controller'?0:1;return o.id===5||o.id===6?(d.on[i]&&d.lan[i]?'Online':'Offline'):'Server account';}const profile=dir.workstationProfiles[o.name];if(!profile||!d.enrolled[profile.endpoint])return 'Pre-staged';const net=d.clientNetwork[profile.endpoint];return net?.on&&net?.lan?'Joined':'Joined · offline';}
function addComputer(d,dir,{name,parent=2,operatingSystem='Unspecified',description=''}){requireService(d,'NTDS');return dir.saveObject(d.ad,'Computer',{title:name,parent,operatingSystem,description});}
function computerByIdentity(d,identity){const key=String(identity||'').toLowerCase();return required(d.ad.objects.find(o=>o.type==='Computer'&&(o.name.toLowerCase()===key||pathOf(d,o.id).toLowerCase()===key)),'Computer account not found.');}
function updateComputer(d,dir,id,{name,operatingSystem,description}){requireService(d,'NTDS');const o=required(d.ad.objects.find(x=>x.id===Number(id)&&x.type==='Computer'),'Computer account not found.');required(!dir.serverRole(o),'Server properties are managed separately.');return dir.saveObject(d.ad,'Computer',{title:name??o.name,parent:o.parent,operatingSystem,description},o.id);}
function moveComputer(d,dir,id,parent){requireService(d,'NTDS');const o=required(d.ad.objects.find(x=>x.id===Number(id)&&x.type==='Computer'),'Computer account not found.');required(!dir.serverRole(o),'Server accounts cannot be moved with workstation tools.');parent=Number(parent);required(parent===2||d.ad.objects.some(x=>x.id===parent&&x.type==='OU'),'Choose Computers or an organizational unit.');return dir.saveObject(d.ad,'Computer',{title:o.name,parent},o.id);}
function addOU(d,dir,{name,parent=0}){requireService(d,'NTDS');return dir.saveObject(d.ad,'OU',{title:name,parent});}
function userAction(d,dir,login,action,credential){requireService(d,'NTDS');const o=required(dir.user(d.ad,account(login)),'User not found.');return dir.accountAction(d.ad,o.id,action,credential);}
function addDNS(d,name,ip,zone=DOMAIN){requireService(d,'DNS');name=host(name);required(String(zone).toLowerCase()===DOMAIN,'Only lab.test is available.');required(nameOK(name),'Enter a valid host name.');required(ipv4(ip),'Enter a valid IPv4 address.');required(!d.server.dns.some(x=>x.name===name)&&!d.server.dnsExtra.some(x=>x.type==='CNAME'&&x.name===name),'Host record already exists.');d.server.dns.push({name,ip});d.server.dnsCache=[];return name+'.'+DOMAIN+' → '+ip;}
function addDNSExtra(d,type,name,target,preference=10){requireService(d,'DNS');const extra=d.server.dnsExtra;type=String(type).toUpperCase();required(['CNAME','MX','PTR'].includes(type),'Unsupported DNS record type.');target=localHost(target);name=type==='PTR'?String(name).trim():host(name);
 if(type==='PTR'){required(ipv4(name)&&name.startsWith('192.168.10.')&&octet(name)>0&&octet(name)<255,'Enter an IP in the 192.168.10.0/24 reverse zone.');required(!extra.some(x=>x.type==='PTR'&&x.name===name),'PTR already exists for this IP.');}
 else{required(nameOK(name)||type==='MX'&&name==='@','Enter a record name (or @ for MX).');required(!extra.some(x=>x.type==='CNAME'&&x.name===name),'A CNAME already exists for this name.');
  if(type==='CNAME'){required(!d.server.dns.some(x=>x.name===name)&&!extra.some(x=>x.name===name)&&name!==host(target),'Alias name conflicts with another record or itself.');required(d.server.dns.some(x=>x.name===host(target)),'Point the alias to an existing host (A) record.');}
  if(type==='MX'){preference=Number(preference);required(Number.isInteger(preference)&&preference>=0&&preference<=65535,'Enter an MX preference from 0 to 65535.');required(d.server.dns.some(x=>x.name===host(target)),'Select an existing host (A) record as the mail server.');required(!extra.some(x=>x.type==='MX'&&x.name===name&&x.target===target),'MX already exists.');}
 }
 extra.push({type,name,target,...(type==='MX'?{preference}: {})});d.server.dnsCache=[];return type+' record created: '+name+' → '+target;
}
function resolveDNS(d,name){requireService(d,'DNS');if(ipv4(name))return d.server.dnsExtra.find(x=>x.type==='PTR'&&x.name===name)?.target||null;name=host(name);const alias=d.server.dnsExtra.find(x=>x.type==='CNAME'&&x.name===name);if(alias)name=host(alias.target);const match=d.server.dns.find(x=>x.name===name);if(match)return match.ip;const clients={pc01:['windows','192.168.10.30'],mac01:['mac','192.168.10.31'],lnx01:['linux','192.168.10.32']};const c=clients[name];return c&&d.enrolled[c[0]]?c[1]:null;}
function lookupDNS(d,name){requireService(d,'DNS');if(ipv4(name))return resolveDNS(d,name);const n=host(name),now=Date.now();d.server.dnsCache=d.server.dnsCache.filter(x=>x.expires>now);const cached=d.server.dnsCache.find(x=>x.name===n);if(cached)return cached.ip;const ip=resolveDNS(d,name);if(ip&&nameOK(n)&&(d.server.dns.some(x=>x.name===n)||d.server.dnsExtra.some(x=>x.type==='CNAME'&&x.name===n)))d.server.dnsCache.push({name:n,ip,expires:now+TTL*1000});return ip;}
function clearDNSCache(d){requireService(d,'DNS');const count=d.server.dnsCache.length;d.server.dnsCache=[];return 'Cleared '+count+' simulated DNS cache entries.';}
function dnsRecords(d,zone=DOMAIN){if(zone===REVERSE)return d.server.dnsExtra.filter(x=>x.type==='PTR').map(x=>({name:x.name,type:x.type,data:x.target,ttl:TTL}));return [{name:'@',type:'SOA',data:'dc01.lab.test · administrator.lab.test',ttl:TTL},{name:'@',type:'NS',data:'dc01.lab.test',ttl:TTL},...d.server.dns.map(x=>({name:x.name,type:'A',data:x.ip,ttl:TTL})),...d.server.dnsExtra.filter(x=>x.type!=='PTR').map(x=>({name:x.name,type:x.type,data:(x.type==='MX'?'['+x.preference+'] ':'')+x.target,ttl:TTL}))];}
function addReservation(d,name,ip,client,scope=SCOPE){requireService(d,'DHCPServer');required(scope===SCOPE,'Only the 192.168.10.0 scope is available.');name=String(name||'').trim();required(/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,47}$/.test(name),'Enter a fictional client name.');const m=mac(client);required(/^[A-F0-9]{12}$/.test(m),'Enter a six-byte MAC address.');const dh=d.server.dhcp;required(poolIP(ip)&&octet(ip)>=octet(dh.start)&&octet(ip)<=octet(dh.end),'Address must be in '+dh.start+' – '+dh.end+'.');const all=[...dh.leases,...dh.reservations];required(!all.some(x=>x.ip===ip||x.mac===m),'IP address or client ID is already assigned.');dh.reservations.push({name,ip,mac:m});return name+' reserved '+ip;}
function configureScope(d,{start,end,leaseDays,dns,router}){requireService(d,'DHCPServer');const dh=d.server.dhcp;leaseDays=Number(leaseDays);router=String(router||'').trim();required(poolIP(start)&&poolIP(end)&&octet(start)<=octet(end),'Use an ordered IPv4 range within 192.168.10.50–199.');required([...dh.leases,...dh.reservations].every(x=>poolIP(x.ip)&&octet(x.ip)>=octet(start)&&octet(x.ip)<=octet(end)),'Range must retain existing leases and reservations.');required(Number.isInteger(leaseDays)&&leaseDays>=1&&leaseDays<=365,'Lease duration must be 1–365 days.');required(ipv4(dns),'Enter a valid DNS IPv4 address.');required(!router||ipv4(router)&&router.startsWith('192.168.10.')&&octet(router)>0&&octet(router)<255,'Router must be in this subnet or blank.');dh.start=start;dh.end=end;dh.options={leaseDays,dns,router};return 'Scope settings saved.';}
function reconcileScope(d){requireService(d,'DHCPServer');const dh=d.server.dhcp,all=[...dh.leases,...dh.reservations],issues=[];for(let i=0;i<all.length;i++){const x=all[i];if(!poolIP(x.ip)||octet(x.ip)<octet(dh.start)||octet(x.ip)>octet(dh.end))issues.push(x.ip+' outside configured pool');if(all.slice(0,i).some(y=>x.ip===y.ip||x.mac===y.mac))issues.push(x.ip+' duplicate assignment');}return {count:all.length,issues};}
function serviceAction(d,name,run){required(d.on[0]&&d.lan[0],'DC01 is offline or disconnected.');const key=required(Object.keys(services).find(k=>k.toLowerCase()===String(name).toLowerCase()),'Use NTDS, DNS or DHCPServer.');d.server.services[key]=run?'Running':'Stopped';return services[key]+' — '+d.server.services[key];}
function tokenize(input){const a=[];let token='',quote='',started=false;for(const ch of input.trim()){if(quote){if(ch===quote)quote='';else token+=ch;started=true;}else if(ch==='"'||ch==="'"){quote=ch;started=true;}else if(/\s/.test(ch)){if(started){a.push(token);token='';started=false;}}else{token+=ch;started=true;}}required(!quote,'Close the quoted argument.');if(started)a.push(token);return a;}
function flags(tokens,allowed,switches=[]){const out={};for(let i=0;i<tokens.length;i++){const k=tokens[i].toLowerCase();required(k.startsWith('-')&&allowed.includes(k.slice(1))&&!Object.hasOwn(out,k.slice(1)),'Unsupported or duplicate parameter: '+tokens[i]);const name=k.slice(1);if(switches.includes(name))out[name]=true;else{required(i+1<tokens.length&&!tokens[i+1].startsWith('-'),'Missing value for '+tokens[i]);out[name]=tokens[++i];}}return out;}
const rowUser=(d,dir,o)=>o.account+' | '+o.name+' | '+dir.accountStatus(o)+' | '+pathOf(d,o.parent);
const help=[
 'Get-ADUser -Filter *','Get-ADUser -Identity amorgan','New-ADUser -Name "Alice Chen" -SamAccountName alice.chen -Path "OU=IT Department,DC=lab,DC=test"','New-ADOrganizationalUnit -Name Support -Path "DC=lab,DC=test"','Get-ADOrganizationalUnit -Filter *','Get-ADComputer -Filter *','New-ADComputer -Name PC-HELP-02 -Path CN=Computers,DC=lab,DC=test','Move-ADObject -Identity PC-HELP-02 -TargetPath "OU=IT Department,DC=lab,DC=test"','Unlock-ADAccount -Identity amorgan','Set-ADAccountPassword -Identity amorgan -Reset -NewPassword <fictional WII-Lab- password>','Add-DnsServerResourceRecordA -Name intranet -ZoneName lab.test -IPv4Address 192.168.10.25','Add-DnsServerResourceRecordCName -Name files -HostNameAlias srv01.lab.test -ZoneName lab.test','Add-DnsServerResourceRecordMX -Name @ -MailExchange srv01.lab.test -Preference 10 -ZoneName lab.test','Add-DnsServerResourceRecordPtr -Name 20 -PtrDomainName srv01.lab.test -ZoneName 10.168.192.in-addr.arpa','Clear-DnsServerCache','Get-DnsServerResourceRecord -ZoneName lab.test','nslookup intranet.lab.test','Add-DhcpServerv4Reservation -ScopeId 192.168.10.0 -Name training-pc -IPAddress 192.168.10.60 -ClientId 02-00-00-00-00-60','Get-DhcpServerv4Reservation -ScopeId 192.168.10.0','Get-DhcpServerv4Lease -ScopeId 192.168.10.0','Get-DhcpServerv4Scope','Get-DhcpServerv4OptionValue -ScopeId 192.168.10.0','Get-Service','Start-Service -Name DNS','Stop-Service -Name DNS','ipconfig /all','Clear-Host'];
async function command(store,dir,input){
 const tokens=tokenize(input);if(!tokens.length)return '';const cmd=tokens.shift().toLowerCase();let p,d=store.load(),result;
 switch(cmd){
 case 'help':case 'get-help':return help.join('\n');
 case 'clear-host':case 'cls':return {clear:true};
 case 'get-aduser':
  requireService(d,'NTDS');p=flags(tokens,['identity','filter']);required((p.identity&&!p.filter)||(p.filter==='*'&&!p.identity),'Use -Identity or -Filter *.');return (p.identity?[required(dir.user(d.ad,account(p.identity)),'User not found.')]:users(d)).map(o=>rowUser(d,dir,o)).join('\n')||'No users.';
 case 'get-adorganizationalunit':
  requireService(d,'NTDS');p=flags(tokens,['filter']);required(!p.filter||p.filter==='*','Only -Filter * is supported.');return ous(d).map(o=>pathOf(d,o.id)).join('\n');
 case 'new-aduser':
  p=flags(tokens,['name','samaccountname','path','enabled']);required(p.name&&p.samaccountname,'Use -Name and -SamAccountName.');required(p.enabled===undefined||/^\$(true|false)$/i.test(p.enabled),'Use -Enabled $true or $false.');result=store.change(x=>addUser(x,dir,{name:p.name,login:p.samaccountname,parent:parentId(x,p.path),enabled:p.enabled?.toLowerCase()!=='$false'}));return 'Created '+result.account+'@lab.test';
 case 'get-adcomputer':
  requireService(d,'NTDS');p=flags(tokens,['filter','identity']);required((p.identity&&!p.filter)||(p.filter==='*'&&!p.identity),'Use -Identity or -Filter *.');return (p.identity?[computerByIdentity(d,p.identity)]:d.ad.objects.filter(o=>o.type==='Computer')).map(o=>o.name+' | '+(dir.serverRole(o)||'Workstation')+' | '+(o.operatingSystem||'Unspecified')+' | '+computerStatus(d,dir,o)+' | '+pathOf(d,o.id)).join('\n')||'No computers.';
 case 'new-adcomputer':
  p=flags(tokens,['name','path','operatingsystem','description']);required(p.name,'Use -Name.');return 'Created computer account '+store.change(x=>addComputer(x,dir,{name:p.name,parent:parentId(x,p.path,2),operatingSystem:p.operatingsystem,description:p.description})).name;
 case 'move-adobject':
  p=flags(tokens,['identity','targetpath']);required(p.identity&&p.targetpath,'Use -Identity and -TargetPath.');return 'Moved computer account '+store.change(x=>moveComputer(x,dir,computerByIdentity(x,p.identity).id,parentId(x,p.targetpath))).name;
 case 'new-adorganizationalunit':
  p=flags(tokens,['name','path']);required(p.name,'Use -Name.');return 'Created OU '+store.change(x=>addOU(x,dir,{name:p.name,parent:parentId(x,p.path,0)})).name;
 case 'unlock-adaccount':
  p=flags(tokens,['identity']);required(p.identity,'Use -Identity.');return 'Unlocked '+store.change(x=>userAction(x,dir,p.identity,'unlock')).account;
 case 'set-adaccountpassword':
  p=flags(tokens,['identity','reset','newpassword'],['reset']);required(p.identity&&p.reset&&p.newpassword,'Use -Identity, -Reset and a fictional -NewPassword.');const credential=await dir.makePracticeCredential(p.newpassword);return 'Password reset for '+store.change(x=>userAction(x,dir,p.identity,'reset',credential)).account;
 case 'add-dnsserverresourcerecorda':
  p=flags(tokens,['name','zonename','ipv4address']);return store.change(x=>addDNS(x,p.name,p.ipv4address,p.zonename));
 case 'add-dnsserverresourcerecordcname':
  p=flags(tokens,['name','hostnamealias','zonename']);required(!p.zonename||p.zonename.toLowerCase()===DOMAIN,'Only lab.test is available.');return store.change(x=>addDNSExtra(x,'CNAME',p.name,p.hostnamealias));
 case 'add-dnsserverresourcerecordmx':
  p=flags(tokens,['name','mailexchange','preference','zonename']);required(!p.zonename||p.zonename.toLowerCase()===DOMAIN,'Only lab.test is available.');return store.change(x=>addDNSExtra(x,'MX',p.name,p.mailexchange,p.preference));
 case 'add-dnsserverresourcerecordptr':
  p=flags(tokens,['name','ptrdomainname','zonename']);required(p.zonename?.toLowerCase()===REVERSE&&/^\d{1,3}$/.test(p.name||''),'Use the 10.168.192.in-addr.arpa zone and last IP octet.');return store.change(x=>addDNSExtra(x,'PTR','192.168.10.'+p.name,p.ptrdomainname));
 case 'clear-dnsservercache':
  flags(tokens,[],[]);return store.change(clearDNSCache);
 case 'get-dnsserverresourcerecord':
  requireService(d,'DNS');p=flags(tokens,['zonename']);required(!p.zonename||[DOMAIN,REVERSE].includes(p.zonename.toLowerCase()),'Choose a configured training zone.');return dnsRecords(d,p.zonename?.toLowerCase()||DOMAIN).map(x=>(x.name==='@'?DOMAIN:x.type==='PTR'?x.name:x.name+'.lab.test')+' | '+x.type+' | '+x.data).join('\n')||'No records.';
 case 'nslookup':
  required(tokens.length===1,'Use nslookup <host>.');result=store.change(x=>lookupDNS(x,tokens[0]));return 'Server: DC01.lab.test ('+DC+')\n'+(result?(ipv4(tokens[0])?'Name: '+result+'\nAddress: '+tokens[0]:'Name: '+host(tokens[0])+'.lab.test\nAddress: '+result):'*** Host not found.');
 case 'add-dhcpserverv4reservation':
  p=flags(tokens,['scopeid','name','ipaddress','clientid']);return store.change(x=>addReservation(x,p.name,p.ipaddress,p.clientid,p.scopeid));
 case 'get-dhcpserverv4reservation':case 'get-dhcpserverv4lease':
  requireService(d,'DHCPServer');p=flags(tokens,['scopeid']);required(!p.scopeid||p.scopeid===SCOPE,'Only the training scope is available.');return d.server.dhcp[cmd.endsWith('lease')?'leases':'reservations'].map(x=>x.name+' | '+x.ip+' | '+x.mac).join('\n')||'None.';
 case 'get-dhcpserverv4scope':
  requireService(d,'DHCPServer');flags(tokens,[]);return d.server.dhcp.scope+' | '+d.server.dhcp.start+' – '+d.server.dhcp.end+' | '+d.server.dhcp.options.leaseDays+' days';
 case 'get-dhcpserverv4optionvalue':
  requireService(d,'DHCPServer');p=flags(tokens,['scopeid']);required(!p.scopeid||p.scopeid===SCOPE,'Only the training scope is available.');return '006 DNS Servers | '+d.server.dhcp.options.dns+'\n003 Router | '+(d.server.dhcp.options.router||'Not configured');
 case 'get-service':
  p=flags(tokens,['name']);return Object.entries(d.server.services).filter(([k])=>!p.name||k.toLowerCase()===p.name.toLowerCase()).map(([k,v])=>k+' | '+v+' | '+services[k]).join('\n')||'No matching service.';
 case 'start-service':case 'stop-service':
  p=flags(tokens,['name']);return store.change(x=>serviceAction(x,p.name,cmd==='start-service'));
 case 'ipconfig':
  required(tokens.length===0||(tokens.length===1&&tokens[0].toLowerCase()==='/all'),'Use ipconfig /all.');return 'DC01 | LAB.TEST\nNetwork adapter: '+(d.on[0]&&d.lan[0]?'Connected':'Disconnected')+'\nIPv4: '+DC+'\nSubnet mask: 255.255.255.0\nDNS: '+DC+'\nDHCP enabled: No (static server address)';
 default:throw Error('Unsupported simulated cmdlet. Type help for supported commands.');
 }
}
function checks(d){const a=users(d).find(o=>o.account==='alice.chen');const m=users(d).find(o=>o.account==='amorgan');return [
 {label:'Create alice.chen in IT Department',pass:!!a&&d.ad.objects.some(o=>o.id===a.parent&&o.type==='OU'&&o.name.toLowerCase()==='it department')&&!a.disabled},
 {label:'Unlock amorgan',pass:!!m&&!m.locked&&!m.disabled},
 {label:'Add intranet.lab.test → 192.168.10.25',pass:d.server.dns.some(x=>x.name==='intranet'&&x.ip==='192.168.10.25')},
 {label:'Reserve 192.168.10.60 for 02-00-00-00-00-60',pass:d.server.dhcp.reservations.some(x=>x.ip==='192.168.10.60'&&x.mac==='020000000060')}
];}
root.WIIServerLab={KEY,DOMAIN,DC,SCOPE,REVERSE,TTL,services,createStore,serverDefaults,users,ous,pathOf,parentId,computerStatus,addComputer,updateComputer,moveComputer,addUser,addOU,userAction,addDNS,addDNSExtra,resolveDNS,lookupDNS,clearDNSCache,dnsRecords,addReservation,configureScope,reconcileScope,serviceAction,checks,command};
})(typeof window!=='undefined'?window:globalThis);

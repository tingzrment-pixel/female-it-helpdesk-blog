const NetworkLab=(()=>{
const fields={
 mode:['Connection','Ethernet','Wi-Fi'],cable:['Ethernet cable','Connected','Unplugged'],ip:['IPv4 configuration','Automatic · DHCP','Static · 192.0.2.74/24','Static · 192.0.2.74/26'],gw:['Default gateway','192.0.2.1','192.0.2.254'],resolver:['DNS resolver','192.0.2.53','192.0.2.99'],
 radio:['Office SSID','Broadcasting','Radio off'],join:['Laptop association','Office','Guest'],
 port:['Access port','Enabled','Disabled'],vlan:['Access VLAN','10 · Staff','20 · Isolated'],
 dhcp:['DHCP service','Available','Stopped'],dns:['DNS service','Available','Stopped'],record:['portal.test A record','203.0.113.8','Missing'],
 route:['Default route','Via ISP','Missing'],https:['Outbound TCP 443','Allow','Deny'],tunnel:['VPN traffic','Allow','Deny'],vpn:['VPN session','Connected','Disconnected'],server:['HTTPS service','Listening','Stopped']
}
const devices={
 pc:['Laptop',100,70,'ip','The client starts each test. The staff LAN is 192.0.2.0/24. Its gateway is .1 and its DNS server is .53. Automatic mode requests a fresh lease for each test.',['mode','cable','ip','gw','resolver'],'M4 5h24v17H4z M1 26h30l-3-4H4z M12 26h8'],
 ap:['Wi-Fi AP',100,210,'wifi','The access point bridges wireless clients to the switch. Only Office reaches the staff network.',['radio','join'],'M3 12Q16 0 29 12 M7 17Q16 9 25 17 M11 22Q16 17 21 22 M15 27h2'],
 sw:['Switch',300,70,'switcher','The switch forwards frames within a VLAN. The laptop and access point share the simulated access policy. Staff services are on VLAN 10.',['port','vlan'],'M2 9h28v15H2z M6 14h4v5H6z M14 14h4v5h-4z M22 14h4v5h-4z'],
 dns:['DNS + DHCP',300,210,'dns','DHCP leases 192.0.2.74/24. DNS at 192.0.2.53 maps portal.test to 203.0.113.8. These services work independently.',['dhcp','dns','record'],'M4 3h24v11H4z M4 18h24v11H4z M8 8h2 M8 23h2 M16 8h8 M16 23h8'],
 router:['Router',500,70,'gateway','192.0.2.1 is the next hop for destinations outside the LAN. The router can reply locally even when its internet route is missing.',['route'],'M16 2v28 M2 16h28 M11 7l5-5 5 5 M11 25l5 5 5-5 M7 11l-5 5 5 5 M25 11l5 5-5 5'],
 fw:['Firewall',500,210,'firewall','This edge firewall checks public HTTPS and the VPN tunnel separately. A denied packet stops here.',['https','tunnel'],'M2 5h28v22H2z M2 12h28 M2 20h28 M11 5v7 M22 12v8 M11 20v7'],
 vpn:['VPN',300,350,'vpn','The VPN gateway carries traffic to a private app at 10.0.0.8. This lab assumes the private app is online.',['vpn'],'M16 2l12 5v8q0 9-12 15Q4 24 4 15V7z M10 15l4 4 8-8'],
 web:['Web server',500,350,'web','The portal at 203.0.113.8 serves HTTPS on TCP port 443. A valid DNS answer alone cannot prove the site is working.',['server'],'M2 16a14 14 0 1 0 28 0a14 14 0 1 0-28 0 M2 16h28 M16 2q-13 14 0 28Q29 16 16 2']
}
const cases=[
 ['Free play','Follow a web request','Run a test, change any device, then compare the new trace.','web',{},'Try stopping DNS. Can the laptop still ping the gateway?'],
 ['01 · No link','One laptop is offline','Restore wired access to portal.test.','web',{cable:1},'Check the physical connection at the laptop.'],
 ['02 · Wireless','The meeting room is offline','Restore the portal using Office Wi-Fi.','web',{mode:1,radio:1},'Inspect the access point radio and the selected SSID.'],
 ['03 · VLAN','A moved workstation is isolated','Reconnect the laptop to staff services and obtain a lease.','lease',{vlan:1},'Compare the switch access VLAN with the staff VLAN.'],
 ['04 · DHCP','A new laptop has no address','Obtain an automatic IPv4 lease.','lease',{dhcp:1},'Check the DHCP service on the server that also handles names.'],
 ['05 · Subnet','A static address cannot reach the gateway','Keep static addressing and reach 192.0.2.1.','gateway',{ip:2},'A /26 puts .74 in the .64–.127 block. Is .1 inside it?'],
 ['06 · DNS','The portal name fails','Restore the address lookup for portal.test.','dns',{record:1},'Check the A record on the DNS server.'],
 ['07 · Routing','Local services work, public sites fail','Restore access to portal.test.','web',{route:1},'Ping the gateway, then inspect the route used for external destinations.'],
 ['08 · Firewall','The portal times out','Allow the public HTTPS connection.','web',{https:1},'Look for the rule that handles TCP port 443.'],
 ['09 · VPN','The private app is unreachable','Restore the private app through the tunnel.','vpn',{vpn:1,tunnel:1},'Check both the firewall tunnel rule and VPN session.'],
 ['10 · Web service','The portal refuses connections','Restore an HTTPS response from the web server.','web',{server:1},'Inspect the listening service at the destination.']
]
function trace(s,test){
 const steps=[]
 const push=(node,layer,text,fail=false)=>steps.push({node,layer,text,fail})
 const stop=(node,layer,text)=>{push(node,layer,text,true);return steps}
 const back=(layer,text)=>{push('sw','Link','The switch forwards the reply.');if(s.mode)push('ap','Wireless','The access point relays the reply.');push('pc',layer,text)}
 push('pc','Client',s.mode?'The laptop selects Wi-Fi.':'The laptop selects Ethernet.')
 if(!s.mode&&s.cable)return stop('pc','Physical','No carrier. The Ethernet cable is unplugged.')
 if(s.mode){
 if(s.radio||s.join)return stop('ap','Wireless',s.radio?'No signal from Office.':'Guest cannot access staff services.')
 push('ap','Wireless','Associated with Office.')
 }
 if(s.port||s.vlan)return stop('sw','Link',s.port?'The access port is disabled.':'VLAN 20 has no path to staff services.')
 push('sw','Link','The access port forwards traffic on VLAN 10.')
 if(s.ip&&s.mode)push('ap','Wireless','The access point reports a working link.')
 if(test==='lease'&&s.ip)return stop('pc','DHCP','A static client does not request a lease. Choose Automatic.')
 if(!s.ip){
 if(s.dhcp)return stop('dns','DHCP','No offer. The client cannot obtain its staff address.')
 push('dns','DHCP','Discover and offer, then request and acknowledgment. Lease granted for 192.0.2.74/24.')
 back('IPv4','192.0.2.74/24 is ready.')
 if(test==='lease')return steps
 }else push('pc','IPv4','Static address 192.0.2.74/'+(s.ip===2?'26':'24')+'.')
 function out(){if(s.mode)push('ap','Wireless','Frame sent over Office Wi-Fi.');push('sw','Link','Forwarding on staff VLAN 10.')}
 if(s.ip===2)return stop('pc','IPv4','192.0.2.1 and .53 are outside 192.0.2.64/26. No usable next hop.')
 if(test==='dns'||test==='web'){
 out()
 if(s.resolver)return stop('sw','Address lookup','No device answers for the configured resolver at .99.')
 if(s.dns||s.record)return stop('dns','DNS',s.dns?'DNS query timed out.':'No A record for portal.test.')
 push('dns','DNS · UDP 53','The resolver returns 203.0.113.8 for portal.test.')
 back('DNS','The laptop received 203.0.113.8.')
 if(test==='dns')return steps
 }
 out()
 if(s.gw)return stop('sw','ARP','No reply from configured gateway 192.0.2.254.')
 if(test==='gateway'){push('router','ICMP','192.0.2.1 receives the echo request.');back('ICMP','Echo reply received from 192.0.2.1.');return steps}
 if(s.route)return stop('router','IPv4','No route to the external destination.')
 push('router','IPv4','The default route leads to the network edge.')
 if(test==='vpn'){
 if(s.tunnel)return stop('fw','Policy','The edge blocks VPN traffic.')
 push('fw','Policy','VPN traffic is permitted.')
 if(s.vpn)return stop('vpn','VPN','No active tunnel to the private app.')
 push('vpn','VPN','The tunnel carries a request to 10.0.0.8. The private app responds.')
 }else{
 if(s.https)return stop('fw','TCP 443','The firewall drops the HTTPS connection request.')
 push('fw','TCP 443','Outbound HTTPS is permitted.')
 if(s.server)return stop('web','TCP','Connection refused. Nothing is listening on port 443.')
 push('web','TCP + TLS','The connection and secure session are established.')
 push('web','HTTPS','GET / returns HTTP 200 OK.')
 }
 push('fw','Policy','The firewall allows the returning traffic.')
 push('router','IPv4','The router forwards the response to the staff LAN.')
 back('Application',test==='vpn'?'The private app opened.':'The portal opened successfully.')
 return steps
}
return {fields,devices,cases,trace}
})()

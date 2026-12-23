(()=>{
const url='https://www.facebook.com/share/p/1F98U9G8Dq/'
const topics={
 layers:['OSI and TCP/IP','A device is a node. A cable or radio connection is a link. Protocols define how nodes exchange data. TCP/IP groups OSI layers 1–2 as link, 3 as internet, 4 as transport and 5–7 as application.','Trace a failed website visit. Does the device have a link and an address? Does the name resolve? Does the browser receive an HTTP response? Record the first failing step.'],
 firewall:['Firewalls and traffic rules','A firewall evaluates traffic against policy. A working internet connection does not mean every application is allowed.','Record the source network, destination, service and failure time. Ask the network team to compare those details with the policy logs. Keep protections enabled.'],
 switcher:['Switches and VLANs','A switch learns which ports lead to which MAC addresses. A VLAN separates groups of ports into logical networks.','If a moved PC gets the wrong subnet, compare its wall jack and assigned VLAN with the seating plan. Verify access to the expected service after correction.'],
 gateway:['Routing and gateways','A device normally sends packets for other subnets to its default gateway. Routers use destination prefixes to select the next hop.','If local printing works but remote apps fail, compare the gateway and routes with a working device on the same subnet. A blocked ping alone does not prove an outage.'],
 wifi:['Wireless access','An access point connects wireless clients to a network. Joining an SSID confirms only part of the path to the internet.','Compare another device in the same room, then test in another room. Check the assigned IP and gateway before blaming signal strength.'],
 link:['Ethernet and physical links','A network adapter connects a device to the link. A patch panel connects cable runs. PoE can also supply power to devices such as phones.','For a missing link, check the active adapter and link lights. Try an approved working cable and confirm link speed and service access.'],
 wan:['Local network and internet','A LAN connects nearby devices. A WAN connects sites. A modem or optical terminal connects the site to its provider.','Compare local and public services on wired and wireless devices. Record affected sites and the first failure time before escalating a shared outage.'],
 server:['Clients and servers','A client requests a service. A server may offer files, printing or authentication. Reaching the server and having permission to use it are separate checks.','Compare the same approved share on a working PC. Record whether the server name fails to resolve, the connection times out or access is denied.'],
 dns:['DNS and names','DNS maps names to records. A and AAAA supply IPv4 and IPv6 addresses. MX identifies a mail destination.','If an internal site fails by name, check the configured resolver and compare nslookup results with a working client on the same network. Retry the original hostname.'],
 dhcp:['DHCP leases','DHCP can supply an address, prefix, gateway and DNS settings. A self-assigned 169.254.x.x address often means a Windows client could not obtain an IPv4 lease.','Inspect ipconfig /all on the active adapter. Compare the lease and subnet with a nearby client. After service is restored, confirm the expected address and retry the app.'],
 ip:['IP addressing and subnetting','The prefix tells a device which bits identify its network. A /26 IPv4 block has 64 addresses. For 192.0.2.70/26 the network is .64, the broadcast is .127 and ordinary hosts use .65 through .126.','Compare address and prefix together. Two devices ending in .62 and .70 on 192.0.2.0/24 would be in different subnets if both used /26 instead. Check their routes.'],
 vpn:['VPN and remote access','A VPN carries selected traffic through an encrypted tunnel. A connected tunnel can still lack the route or DNS settings needed for an internal app.','Check ordinary connectivity first. Distinguish a failed sign-in from a connected VPN with one unreachable resource. Verify the internal name and retry the permitted app.'],
 ports:['TCP, UDP and ports','IP addresses identify endpoints and ports select services. TCP provides an ordered byte stream. UDP sends individual datagrams without built-in delivery guarantees.','Confirm the expected transport and service port with the application owner. A successful ping does not test an application connection.'],
 web:['HTTP and HTTPS','A browser resolves a name, connects to a service and exchanges HTTP requests and responses. HTTPS protects this exchange with TLS.','A 403 response means an HTTP service answered and refused the request. Record the URL without private parameters and the error code. Never bypass a certificate warning.']
}
const order=['firewall','switcher','gateway','wifi','link','wan','server','dns','dhcp','ip','vpn','wifi','ports','ports','link']
const rules=[
 [/vpn|remote desktop|\brdp\b/i,'vpn'],[/dhcp|169\.254|apipa/i,'dhcp'],[/dns|nslookup|name resolution/i,'dns'],[/wi.?fi|wireless|ssid|access point/i,'wifi'],[/firewall|\bacl\b/i,'firewall'],[/vlan|switch(es|ing)?\b|spanning tree/i,'switcher'],[/subnet|ipv[46]|ip address|ipconfig|cidr/i,'ip'],[/router|gateway|routing|ospf|tracert/i,'gateway'],[/ethernet|patch panel|network cable|rj.?45|\bnic\b/i,'link'],[/\bhttps?\b|website|browser error/i,'web'],[/\b(tcp|udp|smtp|imap|snmp)\b/i,'ports'],[/file share|network drive|\bsmb\b/i,'server'],[/internet|\bwan\b|\bisp\b/i,'wan'],[/network|connectivity|\b(osi|lan|ccna|ping|wlan|nat|arp)\b/i,'layers']]
const match=s=>rules.find(([r])=>r.test(s))?.[1]
const card=id=>id&&Object.hasOwn(topics,id)?'<network-note topic="'+id+'"></network-note>':''
customElements.define('network-note',class extends HTMLElement{
 connectedCallback(){
 if(this.shadowRoot)return
 const id=this.getAttribute('topic')||'layers'
 const root=this.attachShadow({mode:'open'})
 root.innerHTML=`<style>
 :host{display:block;margin:12px 0;min-width:0;text-align:left;color-scheme:light}
 details{background:#edf7f3;border:1px solid #a6cdc3;border-radius:10px;color:#20313a;font:15px/1.5 "Segoe UI",sans-serif;letter-spacing:normal;text-transform:none}
 summary{padding:10px 14px;cursor:pointer;color:#09655c;font-weight:650}
 summary:hover,a:hover{text-decoration:underline}
 div{padding:0 14px 14px}p{margin:0 0 10px}select{width:100%;font:inherit;border:1px solid #96bbb4;border-radius:6px;padding:5px;margin-bottom:10px;background:white;color:#20313a}
 a{color:#08675d;font-weight:600}small{display:block}
 </style><details><summary>Network notes · ${topics[id][0]}</summary><div>
 <select aria-label="Browse network notes">${Object.entries(topics).map(([k,v])=>'<option value="'+k+'">'+v[0]+'</option>').join('')}</select>
 <p></p><p><b>At the helpdesk </b><span></span></p>
 ${location.pathname.match(/\/network(\.html)?$/)?'':'<a href="/network" target="_blank" rel="noopener">Try the Network Simulator ↗</a><br>'}<small>Further reading · Ez Tech Explains<br><a href="${url}" target="_blank" rel="noopener noreferrer">Computer Networks Notes Explained in Simple Words ↗</a> (Facebook)</small></div></details>`
 const select=root.querySelector('select')
 select.value=id
 select.onchange=()=>{const [title,body,check]=topics[select.value];root.querySelector('summary').textContent='Network notes · '+title;root.querySelector('p').textContent=body;root.querySelector('span').textContent=check}
 select.onchange()
 }
})
window.NetworkNotes={url,topics,match,card,order}
})()

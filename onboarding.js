/* WII end-to-end onboarding ticket — fictional data, browser-only simulation. */
(function(root){
'use strict';
const people=[['Nina Reyes','Junior IT Support Technician'],['Avery Santos','Service Desk Analyst'],['Leah Cruz','Technical Support Associate'],['Jordan Lim','Desktop Support Technician'],['Sofia Tan','Helpdesk Technician'],['Sam Patel','IT Operations Associate']];
const MAIL={name:'IT Support Mailbox Access',account:'it-mailbox-access',address:'it-support@lab.test'};
const SHARE='teamdocs-readers',OU='IT Department',POLICY='Control Panel access',VALUE='Blocked';
const user=(d,D,t)=>t&&D.user(d.ad,t.login);
const group=(d,account)=>d.ad.objects.find(o=>o.type==='Group'&&o.groupType==='Security'&&o.account===account);
const member=(g,u)=>!!(g&&u&&(g.members||[]).includes(u.id));
const isOnline=d=>!!(d.on[0]&&d.lan[0]&&d.server?.services?.NTDS!=='Stopped'&&d.server?.services?.DNS!=='Stopped'&&d.clientNetwork.windows?.on&&d.clientNetwork.windows?.lan&&d.clientNetwork.windows?.dns==='192.168.10.10'&&d.enrolled.windows);
function active(d){const t=d.onboarding;return t&&t.epoch===d.epoch&&typeof t.id==='string'&&typeof t.login==='string'&&typeof t.name==='string'&&typeof t.role==='string'&&t.proof&&typeof t.proof==='object'?t:null}
function generate(d,random=Math.random){
 const person=people[Math.floor(random()*people.length)]||people[0],base=person[0].split(' ').map(x=>x.toLowerCase()).join('.');
 let login=base,n=2;
 while(d.ad.objects.some(o=>o.account===login)||active(d)?.login===login)login=base+n++;
 const display=login===base?person[0]:person[0]+' '+(n-1);
 // Starting a new ticket never modifies the directory or workstation; completed work stays in the lab.
 const t={id:'ONB-'+Date.now().toString(36).toUpperCase()+'-'+Math.floor(random()*10000).toString().padStart(4,'0'),epoch:d.epoch,name:display,login,role:person[1],created:new Date().toISOString(),proof:{}};
 d.onboarding=t;return t;
}
function authorizedMailbox(d,D,login){const u=D.user(d.ad,login);return !!(isOnline(d)&&D.allowed(u)&&member(group(d,MAIL.account),u))}
function checks(d,D){
 const t=active(d);if(!t)return [];
 const u=user(d,D,t),enabled=!!D.allowed(u),ou=!!(u&&d.ad.objects.some(o=>o.id===u.parent&&o.type==='OU'&&o.name===OU&&o.parent===0)),pc=d.ad.objects.find(o=>o.type==='Computer'&&o.name==='PC01'&&!D.serverRole(o)),shareGroup=group(d,SHARE),mailGroup=group(d,MAIL.account);
 const connected=!!(isOnline(d)&&pc),signed=!!(connected&&enabled&&t.proof.signIn===u.id),policy=!!(enabled&&D.settings(d.ad,u)[POLICY]===VALUE),share=!!(shareGroup&&member(shareGroup,u)&&d.share&&d.sharePrincipal===shareGroup.id&&d.on[1]&&d.lan[1]&&D.shareRead(d,t.login)),mail=!!(mailGroup&&authorizedMailbox(d,D,t.login));
 return [
 {key:'account',label:'DC01: create '+t.login+' in '+OU+' (enabled)',pass:!!(enabled&&ou&&u.name===t.name)},
 {key:'groups',label:'Add direct membership to TeamDocs Readers and IT Support Mailbox Access',pass:member(shareGroup,u)&&member(mailGroup,u)},
 {key:'join',label:'PC01: correct DNS, domain enrollment and connectivity',pass:connected},
 {key:'signIn',label:'PC01: successful sign-in as '+t.login+'@lab.test',pass:signed},
 {key:'policy',label:'Link Control Panel restriction and open Control Panel on PC01',pass:!!(signed&&policy&&t.proof.policy===u.id)},
 {key:'share',label:'Publish TeamDocs to its security group and read Welcome.txt on PC01',pass:!!(signed&&share&&t.proof.share===u.id)},
 {key:'mailbox',label:'Open the authorized IT Support shared mailbox on PC01',pass:!!(signed&&mail&&t.proof.mailbox===u.id)}
 ];
}
function record(d,D,login,action){
 const t=active(d),u=user(d,D,t);
 if(!t||t.login!==login||!D.allowed(u)||!isOnline(d))return false;
 if(action==='signIn'){t.proof={signIn:u.id};return true}
 if(t.proof.signIn!==u.id)return false;
 if(action==='policy'&&D.settings(d.ad,u)[POLICY]!==VALUE)return false;
 if(action==='share'){const g=group(d,SHARE);if(!g||d.sharePrincipal!==g.id||!d.on[1]||!d.lan[1]||!D.shareRead(d,login))return false}
 if(action==='mailbox'&&!authorizedMailbox(d,D,login))return false;
 if(!['policy','share','mailbox'].includes(action))return false;
 t.proof[action]=u.id;return true;
}
function verify(d,D){const t=active(d),items=checks(d,D);if(!t||!items.length||!items.every(x=>x.pass))return false;t.verifiedAt=new Date().toISOString();return true;}
root.WIIOnboarding={active,generate,checks,record,verify,authorizedMailbox,MAIL,SHARE,OU,POLICY,VALUE};
})(typeof window!=='undefined'?window:globalThis);

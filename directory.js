window.LabDirectory=(()=>{
const patterns={
 'User':['Control Panel access','Desktop wallpaper'],
 'Computer':['Screen lock timeout','Sign-in banner']
}
const choices={'Control Panel access':['Blocked','Allowed'],'Desktop wallpaper':['Ocean','Forest','Default'],'Screen lock timeout':['5 minutes','10 minutes','15 minutes'],'Sign-in banner':['Staff access only','Training environment']}
const init=()=>({next:10,folder:0,objects:[
 {id:1,type:'Container',name:'Users',parent:0},
 {id:2,type:'Container',name:'Computers',parent:0},
 {id:3,type:'OU',name:'Domain Controllers',parent:0},
 {id:4,type:'User',name:'Administrator',account:'administrator',parent:1},
 {id:5,type:'Computer',name:'DC01',parent:3},
 {id:6,type:'Computer',name:'SRV01',parent:2}
]})
const get=(d,id)=>d.objects.find(o=>o.id===id)
const path=(d,id)=>id?path(d,get(d,id).parent)+' / '+get(d,id).name:'LAB.TEST'
function effective(d,obj){
 const applied=new Map()
 for(let i=obj.parent;;i=get(d,i).parent){
 for(const p of d.objects.slice().reverse()){
 if(p.type==='GPO'&&p.parent===i&&!p.disabled&&patterns[obj.type].includes(p.setting)&&!applied.has(p.setting))applied.set(p.setting,p)
 }
 if(!i)break
 }
 return [...applied.values()]
}
const result=(d,obj)=>effective(d,obj).map(p=>'<div class="ad-rule"><b>'+p.setting+' · '+p.value+'</b><br>'+p.name+' — '+path(d,p.parent)+'</div>').join('')||'<p>No configured policies apply.</p>'
function join(d){
 let pc=d.objects.find(o=>o.type==='Computer'&&o.name==='PC01')
 if(!pc)d.objects.push({id:d.next++,type:'Computer',name:'PC01',parent:2})
}
function mount(el,s,render,say){
 const d=s.ad,items=d.objects,folder=get(d,d.folder)
 const button=(label,a,id=0)=>'<button type="button" data-do="'+a+'" data-id="'+id+'">'+label+'</button>'
 const folders=items.filter(o=>['OU','Container'].includes(o.type))
 const selector=(id,ouOnly=false)=>'<label>Location<select name="parent">'+[{id:0},...folders.filter(f=>!ouOnly||f.type==='OU')].map(o=>'<option value="'+o.id+'" '+(o.id===id?'selected':'')+'>'+path(d,o.id)+'</option>').join('')+'</select></label>'
 const tree=(id=0,n=0)=>folders.filter(o=>o.parent===id).map(o=>'<div style="padding-left:'+n*12+'px">'+button(o.name,'folder',o.id)+'</div>'+tree(o.id,n+1)).join('')
 const typeLabel={User:'New user',Computer:'New computer',OU:'New OU',GPO:'New GPO'}
 function list(all=false){
 const rows=items.filter(o=>all?o.type==='GPO':o.parent===d.folder)
 el.innerHTML='<div class="ad-tools">'+Object.entries(typeLabel).map(([k,l])=>button('+ '+l,k)).join('')+button('Group Policy','policies')+'</div><div class="ad-split"><div class="ad-tree">'+button('LAB.TEST','folder')+tree()+'</div><div class="ad-items"><strong>'+(all?'Group Policy Management':path(d,d.folder))+'</strong>'+
 (rows.map(o=>'<div class="ad-row">'+button(o.name,['OU','Container'].includes(o.type)?'folder':'properties',o.id)+'<small>'+o.type+(o.account?' · '+o.account+'@lab.test':'')+(o.type==='GPO'?' · '+path(d,o.parent)+' · '+o.setting+' = '+o.value:'')+(o.disabled?' · Disabled':o.type==='User'?' · Enabled':'')+'</small></div>').join('')||'<p>This location is empty.</p>')+'</div></div><p>Practice with fictional names only. Open a user or computer to move it or check applied policies. Group Policy Objects (GPOs) link to the domain or an organizational unit (OU).</p><div class="ad-hint">Try it · Create a Support OU, add a user, then link a user policy. Open the user to check the result. For the TeamDocs exercise, create Maya Chen with sign-in maya.</div>'
 if(!all)el.querySelector('[data-do="folder"][data-id="'+d.folder+'"]').setAttribute('aria-current','true')
 }
 function save(message,id){
 if(id!==undefined)d.folder=id
 const maya=items.find(o=>o.account==='maya')
 s.user=!!maya&&!maya.disabled
 if(s.login&&items.find(o=>o.account===(s.who||'maya'))?.disabled)s.login=false
 render();say(message)
 }
 function form(type,o){
 const policy=type==='GPO',ou=type==='OU',editing=!!o
 let parent=o?.parent??(folder?.type==='Container'&&(ou||policy)?0:d.folder||({User:1,Computer:2}[type]||0))
 const options=a=>a.map(v=>'<option>'+v+'</option>').join('')
 const nameLabel={User:'Display name',Computer:'Computer name',OU:'Organizational unit name',GPO:'Group Policy Object name'}[type]
 el.innerHTML='<form class="ad-form"><strong>'+(editing?o.name+' · '+type:typeLabel[type])+'</strong>'+
 (!editing?'<label>'+nameLabel+'<input name="title" autocomplete="off" required maxlength="'+(type==='Computer'?15:48)+'" placeholder="'+({User:'Maya Chen',OU:'Support',Computer:'PC02',GPO:'Support desktop'}[type])+'"></label>':'')+
 (type==='User'?(editing?'<p>'+o.account+'@lab.test</p>':'<label>Sign-in name · @lab.test<input name="account" autocomplete="off" required maxlength="29" placeholder="maya"></label>'):'')+
 (o?.id===4||o?.id===5?'<p>Protected lab object · '+path(d,o.parent)+'</p>':selector(parent,policy||ou))+
 (policy?'<label>Configuration<select name="scope"><option>User</option><option>Computer</option></select></label><label>Setting<select name="setting"></select></label><label>Value<select name="value"></select></label><p>Policies apply immediately in this lab. The closest OU takes precedence. For the same setting at one location, the newest policy wins.</p>':'')+
 ((type==='User'&&o?.id!==4)||policy?'<label>'+(policy?'Policy link':'Account')+'<select name="state"><option>Enabled</option><option>Disabled</option></select></label>':'')+
 (editing&&!policy?'<h4>Resultant policy</h4>'+result(d,o):'')+
 '<p role="alert"></p>'+(o?.id===4||o?.id===5?'':'<button type="submit">'+(editing?'Save changes':policy?'Create and link':'Create '+type.toLowerCase())+'</button>')+button(editing?'Back':'Cancel','back')+'</form>'
 const f=el.querySelector('form'),c=f.elements
 if(c.state)c.state.selectedIndex=o?.disabled?1:0
 if(policy){
 c.scope.value=patterns.Computer.includes(o?.setting)?'Computer':'User'
 c.setting.onchange=()=>c.value.innerHTML=options(choices[c.setting.value])
 c.scope.onchange=()=>{c.setting.innerHTML=options(patterns[c.scope.value]);c.setting.onchange()}
 c.scope.onchange()
 if(o){c.setting.value=o.setting;c.setting.onchange();c.value.value=o.value}
 }
 f.onsubmit=e=>{
 e.preventDefault()
 if(o?.id===4||o?.id===5)return
 const data=Object.fromEntries(new FormData(f))
 const error=t=>el.querySelector('[role=alert]').textContent=t
 let name=o?.name||data.title.trim(),parent=Number(data.parent)
 if(type==='Computer'){
 name=name.toUpperCase()
 if(!/^[A-Z0-9][A-Z0-9-]{0,14}$/.test(name)||name.endsWith('-')||/^\d+$/.test(name))return error('Use a computer name such as PC02, up to 15 letters, digits or hyphens.')
 }else if(!/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,47}$/.test(name))return error('Use letters, digits, spaces, hyphens, dots or underscores. Start with a letter or digit.')
 if(items.some(x=>x!==o&&x.name.toLowerCase()===name.toLowerCase()&&(x.parent===parent||x.type===type&&['GPO','Computer'].includes(type))))return error('This name is already in use. Choose another name.')
 const obj={type,name,parent,disabled:data.state==='Disabled'}
 if(type==='User'){
 const account=o?.account||data.account.trim().toLowerCase().replace(/@lab\.test$/,'')
 if(!/^[a-z][a-z0-9._-]{0,19}$/.test(account)||account.endsWith('.'))return error('Use a sign-in name such as maya, up to 20 characters.')
 if(items.some(x=>x!==o&&x.account===account))return error('This sign-in name is already in use.')
 if(account==='maya'&&name.toLowerCase()!=='maya chen')return error('The TeamDocs exercise reserves maya for Maya Chen.')
 obj.account=account
 }
 if(policy)Object.assign(obj,{setting:data.setting,value:data.value})
 if(o)Object.assign(o,obj);else items.push({...obj,id:d.next++})
 save((o?'Updated ':'Created ')+type+' · '+name+' in '+path(d,parent),parent)
 }
 }
 el.onclick=e=>{
 const b=e.target.closest('[data-do]');if(!b)return
 const id=+b.dataset.id,a=b.dataset.do
 if(a==='folder'){d.folder=id;list()}
 else if(a==='policies')list(true)
 else if(a==='back')list()
 else if(a==='properties')form(get(d,id).type,get(d,id))
 else form(a)
 }
 list()
}
const settings=(d,o)=>Object.fromEntries(effective(d,o).map(p=>[p.setting,p.value]))
return {init,mount,join,result,settings}
})()

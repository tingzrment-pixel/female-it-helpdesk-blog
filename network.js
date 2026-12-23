(()=>{
const {fields,devices,cases,trace}=NetworkLab
const $=id=>document.getElementById(id)
const live=document.createElement('div')
live.id='live'
$('map').append(live)
let s,scenario,selected='pc',steps=[],position=0,timer,playing=false,motion
const edges=[['pc','sw'],['pc','ap'],['ap','sw'],['sw','dns'],['sw','router'],['router','fw'],['fw','web'],['fw','vpn']]
const point=id=>({left:devices[id][1]/6+'%',top:devices[id][2]/4.2+'%'})
const key=(a,b)=>[a,b].sort().join('-')
$('wires').innerHTML=edges.map(([a,b])=>'<path class="wire" id="'+key(a,b)+'" d="M'+devices[a].slice(1,3).join(' ')+' L'+devices[b].slice(1,3).join(' ')+'"/>').join('')
for(const [id,[name,x,y,topic,about,keys,path]] of Object.entries(devices)){
 const b=document.createElement('button')
 b.id=id
 b.innerHTML='<svg aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2">'+
 '<path d="'+path+'"/></svg>'+name
 Object.assign(b.style,point(id))
 b.onclick=()=>{inspect(id);if(matchMedia('(max-width:820px)').matches)document.querySelector('.inspector').scrollIntoView({block:'nearest'})}
 $('nodes').append(b)
}
function inspect(id){
 selected=id
 const [name,x,y,topic,about,keys]=devices[id]
 for(const k in devices)$(k).setAttribute('aria-pressed',k===id)
 $('name').textContent=name
 $('about').textContent=about
 $('fields').replaceChildren()
 for(const k of keys){
 const [label,...opts]=fields[k]
 const l=document.createElement('label'),select=document.createElement('select')
 l.textContent=label
 opts.forEach((o,i)=>select.add(new Option(o,i)))
 select.value=s[k]
 select.onchange=()=>{s[k]=+select.value;clear('Settings changed. Run a new test to verify the result.')}
 l.append(select);$('fields').append(l)
 }
 $('reading').innerHTML=NetworkNotes.card(topic)
}
function pause(){
 clearTimeout(timer)
 playing=false
 $('run').textContent=position&&position<steps.length?'Resume':'Run test'
}
function clear(message){
 pause()
 motion?.cancel()
 $('packet').hidden=true
 position=0;steps=[]
 $('run').textContent='Run test'
 $('log').replaceChildren()
 $('count').textContent=''
 $('outcome').textContent=message
 $('status').textContent='Ready'
 $('status').className=''
 live.textContent='Select a device to inspect it.'
 for(const k in devices)$(k).classList.remove('fault')
 for(const [a,b] of edges)$(key(a,b)).setAttribute('class','wire'+((a==='pc'&&b==='sw'?s.mode:a==='ap'||b==='ap'?!s.mode:false)?' off':''))
}
function load(){
 scenario=cases[+$('scenario').value]
 s=Object.assign(Object.fromEntries(Object.keys(fields).map(k=>[k,0])),scenario[4])
 $('goal').textContent=scenario[1]
 $('task').textContent=scenario[2]
 $('test').value=scenario[3]
 $('clue').hidden=true
 $('hint').textContent='Hint'
 clear('Select a device to change its settings. Run a test or use Step to follow one event at a time.')
 inspect('pc')
}
function advance(){
 if(!position||position===steps.length){
 const auto=playing
 clear('Following the connection…')
 playing=auto
 steps=trace(s,$('test').value)
 }
 const prev=steps[position-1]?.node
 const {node,layer,text,fail}=steps[position++]
 const wire=$(key(prev,node))
 if(wire)wire.classList.add(fail?'stopped':'used')
 const dot=$('packet')
 dot.hidden=false
 motion?.cancel()
 Object.assign(dot.style,point(node))
 if(wire&&!matchMedia('(prefers-reduced-motion: reduce)').matches)motion=dot.animate([point(prev),point(node)],{duration:410,easing:'ease-in-out'})
 const li=document.createElement('li')
 li.innerHTML='<b>'+position+' · '+layer+'</b><span>'+text+'</span>'
 if(fail){li.className='bad';$(node).classList.add('fault')}
 $('log').prepend(li)
 $('count').textContent=position+' events · newest first'
 $('status').textContent=devices[node][0]+' · '+layer
 live.textContent=position+' · '+text
 $('outcome').textContent=text
 if(position===steps.length){
 pause()
 const goal=$('test').value===scenario[3]&&!(scenario===cases[1]&&s.mode||scenario===cases[2]&&!s.mode||scenario===cases[5]&&!s.ip)
 const challenge=scenario!==cases[0]
 $('status').textContent=fail?'Stopped · '+devices[node][0]:challenge&&goal?'Lab complete':'Test passed'
 $('status').className=fail?'bad':''
 if(!fail&&challenge&&!goal)$('outcome').textContent+=' Now return to the scenario goal. '+scenario[2]
 }else if(playing){
 $('run').textContent='Pause'
 timer=setTimeout(advance,660)
 }else pause()
}
cases.forEach((c,i)=>$('scenario').add(new Option(c[0],i)))
$('scenario').onchange=load
$('reset').onclick=load
$('test').onchange=()=>clear('Test selected. Run or step through the connection.')
$('hint').onclick=()=>{$('clue').hidden=!$('clue').hidden;$('clue').textContent=scenario[5];$('hint').textContent=$('clue').hidden?'Hint':'Hide hint'}
$('run').onclick=()=>{if(playing)return pause();playing=true;advance()}
$('step').onclick=()=>{pause();advance()}
load()
})()

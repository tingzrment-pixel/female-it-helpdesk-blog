(()=>{
const $=id=>document.getElementById(id)
const {teams,owner,statuses,ranks,limits,priority,summarize}=window.WiiDesk
const team=$('opsTeam'),period=$('opsRange')
teams.forEach(name=>team.add(new Option(name,name)))
const palette=['#40699c','#7861a3','#c77a1c','#117567']
const percent=x=>Number((x*100).toFixed(1))+'%'
const point=(r,f)=>[100-r*Math.cos(Math.PI*f),99-r*Math.sin(Math.PI*f)]
function tick(f,r,R,color,width){
 const [x,y]=point(r,f),[u,v]=point(R,f)
 return '<line x1="'+x+'" y1="'+y+'" x2="'+u+'" y2="'+v+'" stroke="'+color+'" stroke-width="'+width+'"/>'
}
function gauge(stat,index){
 const {rate,met,total,pending}=stat
 const color=rate===null?'#60727a':rate>=.95?'#107569':'#ae491f'
 const label=rate===null?'Pending':rate===.95?'At target':rate>.95?'Above target':'Below target'
 return `<div class="dial"><b>${index?'Resolution':'Acknowledgment'}</b>
 <svg viewBox="0 0 200 122" aria-hidden="true">
 <path d="M20 99 A80 80 0 0 1 180 99" fill="none" stroke="#e1ebe7" stroke-width="15"/>
 ${rate?'<path d="M20 99 A80 80 0 0 1 180 99" pathLength="100" fill="none" stroke="'+color+'" stroke-width="15" stroke-dasharray="'+rate*100+' 100"/>':''}
 ${Array.from({length:21},(_,i)=>tick(i/20,91,i%5?94:98,'#718584',1.4)).join('')}
 ${tick(.95,68,97,'#202b36',3)}
 <text x="20" y="117">0</text><text x="180" y="117">100</text>
 <text x="100" y="89" class="rate">${rate===null?'—':percent(rate)}</text></svg>
 <span style="color:${color}">${label}</span>
 <small>${met} of ${total} on time</small><small>${pending} pending</small></div>`
}
const duration=m=>m<60?m+' min':m/60+' hr'
const score=s=>s.total?s.met+' of '+s.total:'—'

// Count only real ticket timestamps in the selected view; never seed or write storage.
function activity(rows,now,active,error){
 const chart=$('activityChart'),activeNow=$('activeNow')
 if(!chart||!activeNow)return
 activeNow.textContent=error?'—':String(active)
 if(error){chart.textContent='Ticket storage unavailable.';return}
 const today=new Date(now);today.setHours(0,0,0,0)
 const days=Array.from({length:7},(_,i)=>{
  const start=new Date(today);start.setDate(start.getDate()-6+i)
  const end=new Date(start);end.setDate(end.getDate()+1)
  const inDay=t=>Number.isFinite(t)&&t>=+start&&t<+end&&t<=now
  return {label:start.toLocaleDateString(undefined,{weekday:'short'}),date:start.toLocaleDateString(),
   received:rows.filter(t=>inDay(t.createdAt)).length,
   resolved:rows.filter(t=>t.status==='Resolved'&&inDay(t.statusHistory?.[0]?.at)).length}
 })
 const peak=Math.max(1,...days.flatMap(d=>[d.received,d.resolved]))
 const total=days.reduce((n,d)=>n+d.received+d.resolved,0)
 const summary=days.map(d=>d.date+': '+d.received+' received, '+d.resolved+' resolved').join('; ')
 const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;')
 const bars=days.map((d,i)=>{
  const x=11+i*28, h1=57*d.received/peak,h2=57*d.resolved/peak
  return `<g><title>${esc(d.date)}: ${d.received} received, ${d.resolved} resolved</title><rect x="${x}" y="${67-h1}" width="9" height="${h1}" fill="#6fd2bd" rx="2"/><rect x="${x+11}" y="${67-h2}" width="9" height="${h2}" fill="#adc8e8" rx="2"/><text x="${x+10}" y="84" text-anchor="middle" font-size="9">${esc(d.label)}</text></g>`
 }).join('')
 if(document.body.classList.contains('dashboard-home')){
  const x=i=>20+i*60,y=n=>64-50*n/peak
  const series=(field,color)=>`<polyline points="${days.map((d,i)=>x(i)+','+y(d[field])).join(' ')}" stroke="${color}" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`+days.map((d,i)=>`<circle cx="${x(i)}" cy="${y(d[field])}" r="2.2" fill="${color}"><title>${esc(d.date)}: ${d[field]} ${field}</title></circle>`).join('')
  chart.innerHTML=`<svg viewBox="0 0 400 86" role="img" aria-label="${esc(summary)}"><path d="M20 14H380M20 39H380M20 64H380" fill="none" stroke="#43736c" stroke-width=".7"/>${[0,1].map(v=>`<text x="3" y="${68-50*v}" font-size="8">${v?peak:0}</text>`).join('')}${series('received','#6fd2bd')}${series('resolved','#adc8e8')}${days.map((d,i)=>`<text x="${x(i)}" y="80" text-anchor="middle" font-size="9">${esc(d.label)}</text>`).join('')}</svg>`+(total?'':'<p>No timed activity in the last 7 days.</p>')
  return
 }
 chart.innerHTML=`<svg viewBox="0 0 210 91" role="img" aria-label="${esc(summary)}"><path d="M6 10H207M6 29H207M6 48H207M6 67H207" fill="none" stroke="#43736c" stroke-width=".7"/>${bars}</svg>`+(total?'':'<p>No timed activity in the last 7 days.</p>')
}

function draw(){
 let all=[],error=false
 try{
  const raw=JSON.parse(localStorage.getItem('wii1')||'{}')
  all=(raw.tickets||[]).filter(t=>!t.sample||t.notes?.trim()||t.requester)
 }catch{error=true}
 const now=Date.now(),days=Number(period.value)
 const rows=all.filter(t=>(!team.value||owner(t)===team.value)&&(!days||t.createdAt>=now-days*86400000&&t.createdAt<=now))
 const {sla,active,overdue,risk,untimed}=summarize(rows,now)
 const done=rows.length-active
 const escalated=rows.filter(t=>t.status!=='Resolved'&&owner(t)!==teams[0]).length
 $('opsSync').textContent='Practice tickets in this browser · Updated '+new Date(now).toLocaleTimeString()
 $('opsEmpty').hidden=!!rows.length
 $('opsEmpty').innerHTML=error?'Ticket storage is unavailable. Allow site storage to view your queue.':!all.length?'Your queue is empty. <a href="ticketing.html">Create a practice ticket</a> to start tracking performance.':'No tickets match these filters. <button type="button" id="opsReset">Show all tickets</button>'
 if($('opsReset'))$('opsReset').onclick=()=>{team.value='';period.value='0';draw()}
 const counts=statuses.map(s=>rows.filter(t=>t.status===s).length)
 $('metrics').innerHTML=[
 ['Tickets received',rows.length,rows.filter(t=>t.priority===1).length+' critical priority'],
 ['Unresolved',active,escalated+' outside Level 1'],
 ['Resolved',done,rows.length?percent(done/rows.length)+' of tickets':'No tickets yet'],
 ['Overdue',overdue,risk+' at risk · 80% of time used']
 ].map(([label,value,note])=>`<div class="metric">${label}<b>${error?'—':value}</b><small>${note}</small></div>`).join('')
 $('workLegend').innerHTML=statuses.map((s,i)=>`<span><i style="background:${palette[i]}"></i>${s} <b>${counts[i]}</b></span>`).join('')
 const groups=teams.filter(t=>!team.value||t===team.value).map(t=>rows.filter(row=>owner(row)===t))
 const max=Math.max(1,...groups.map(group=>group.length))
 $('workChart').innerHTML=groups.map((group,i)=>{
  const name=team.value||teams[i],values=statuses.map(s=>group.filter(t=>t.status===s).length)
  const description=statuses.map((s,j)=>s+' '+values[j]).join(', ')
  if(document.body.classList.contains('dashboard-home'))return `<div class="teamLine home-team-column" title="${description}" role="img" aria-label="${name}, ${group.length} tickets, ${description}"><b>${group.length}</b><div><span class="team-stack" style="height:${100*group.length/max}%">${values.map((n,j)=>n?`<i style="height:${100*n/group.length}%;background:${palette[j]}"></i>`:'').join('')}</span></div><span>${name}</span></div>`
  return `<div class="teamLine" title="${description}" role="img" aria-label="${name}, ${group.length} tickets, ${description}"><span>${name}</span><div>${values.map((n,j)=>n?`<i style="width:${100*n/max}%;background:${palette[j]}"></i>`:'').join('')}</div><b>${group.length}</b></div>`
 }).join('')
 $('gauges').innerHTML=sla.map(gauge).join('')
 activity(rows,now,active,error)
 $('opssummary').textContent=untimed?untimed+' without arrival times excluded from SLA results.':days?'Only tickets received in this period are included.':'The dark mark shows the 95% target. Pending checks are excluded.'
 const heads=$('targets').closest('table').querySelectorAll('th')
 $('targets').innerHTML=ranks.map((rank,i)=>{
  const tickets=rows.filter(t=>priority(t)===i+1)
  const results=summarize(tickets,now).sla
  const cells=['<span class="chip p'+(i+1)+'">P'+(i+1)+' · '+rank+'</span>',tickets.length,...limits[i].map(duration),...results.map(score)]
  return '<tr>'+cells.map((v,j)=>'<td data-label="'+heads[j].textContent+'">'+v+'</td>').join('')+'</tr>'
 }).join('')
}
team.onchange=period.onchange=draw
window.addEventListener('storage',e=>{if(!e.key||e.key==='wii1')draw()})
window.addEventListener('pageshow',draw)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)draw()})
setInterval(()=>{if(!document.hidden)draw()},15000)
draw()
})()

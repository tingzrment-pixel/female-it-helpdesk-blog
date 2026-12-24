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
  return `<div class="teamLine" title="${description}" role="img" aria-label="${name}, ${group.length} tickets, ${description}"><span>${name}</span><div>${values.map((n,j)=>n?`<i style="width:${100*n/max}%;background:${palette[j]}"></i>`:'').join('')}</div><b>${group.length}</b></div>`
 }).join('')
 $('gauges').innerHTML=sla.map(gauge).join('')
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

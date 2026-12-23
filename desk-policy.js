window.WiiDesk=(()=>{
const teams=['Level 1','Level 2','Level 3','IAM','Network','Third-party vendor']
const owner=t=>teams.includes(t?.team)?t.team:teams[0]
const types=['Hardware','Access','Software Installation','Application Issue','Network Issue','Request']
const ranks=['Critical','High','Normal','Low']
const statuses=['Open','In progress','Waiting','Resolved']
const priority=t=>parseInt(String(t.priority).replace(/^P/,''),10)||3
const last=t=>t.statusHistory?.[0]
const limits=[[15,240],[30,480],[240,1440],[480,2880]]
function check(t,i,now){
 const deadline=t.createdAt+limits[priority(t)-1][i]*60000
 const event=i===0?t.ackAt:(t.status==='Resolved'?last(t)?.at:null)
 const result=event?(event<=deadline?'On time':'Late'):(now<=deadline?'Pending':'Overdue')
 return {deadline,event,result}
}
function summarize(rows,now){
 const timed=rows.filter(t=>t.createdAt)
 const sla=[0,1].map(i=>{
  let met=0,missed=0,pending=0
  for(const t of timed){
   const {result}=check(t,i,now)
   if(result==='On time')met++
   else if(result==='Pending')pending++
   else missed++
  }
  const total=met+missed
  return {met,missed,pending,total,rate:total?met/total:null}
 })
 const active=rows.filter(t=>t.status!=='Resolved')
 const overdue=active.filter(t=>t.createdAt&&[0,1].some(i=>check(t,i,now).result==='Overdue')).length
 const risk=active.filter(t=>t.createdAt&&![0,1].some(i=>check(t,i,now).result==='Overdue')&&[0,1].some(i=>{
  const {result,deadline}=check(t,i,now)
  return result==='Pending'&&now-t.createdAt>=.8*(deadline-t.createdAt)
 })).length
 return {sla,overdue,risk,active:active.length,untimed:rows.length-timed.length}
}
return {teams,owner,types,ranks,statuses,priority,last,limits,check,summarize}
})()

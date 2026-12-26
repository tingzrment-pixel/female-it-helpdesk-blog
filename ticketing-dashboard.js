(() => {
  const $=id=>document.getElementById(id);
  if(!$('dashboard'))return;
  const desk=window.WiiDesk;
  let rows=[],dashboard=false;
  const clock=new Intl.DateTimeFormat('en-CA',{hour:'numeric',minute:'2-digit'});
  const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!=null)n.textContent=txt;if(cls)n.className=cls;return n};
  const timed=t=>Number.isFinite(Number(t.createdAt))&&Number(t.createdAt)>0&&Number.isFinite(new Date(Number(t.createdAt)).getTime());
  const rank=t=>{const p=desk.priority(t);return p>=1&&p<=4?p:3};
  function applyView(focus=false){
    dashboard=location.hash==='#dashboard';
    $('dashboard').hidden=!dashboard;$('tickets').hidden=dashboard;
    for(const [id,active] of [['ticket-nav-dashboard',dashboard],['ticket-nav-tickets',!dashboard]]){
      const a=$(id);if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
    }
    if(dashboard)render();
    if(focus){const sidebar=document.querySelector('.ticket-sidebar');sidebar?.classList.remove('is-open');$('ticket-menu').setAttribute('aria-expanded','false');$(dashboard?'dashboard-heading':$('editor').hidden?'tickets-heading':'caption').focus()}
  }
  function showTickets(){
    if(location.hash==='#dashboard')location.hash='#tickets';
    applyView();
  }
  function metric(label,value,caption,tone){
    const card=el('div',null,'panel dash-kpi '+tone);
    card.append(el('span',label),el('b',String(value)),el('small',caption));return card;
  }
  function bars(container,items,total){
    const group=$(container);group.replaceChildren();
    for(const item of items){
      const line=el('div',null,'dash-bar-row'), label=el('div',null,'dash-bar-label');
      label.append(el('span',item.label),el('b',String(item.value)));
      const track=el('div',null,'dash-track'),fill=el('div',null,'dash-fill '+(item.tone||''));
      track.setAttribute('aria-hidden','true');fill.style.width=(total?Math.min(100,item.value/total*100):0)+'%';
      track.append(fill);line.append(label,track);group.append(line);
    }
  }
  function render(){
    const now=Date.now(),active=rows.filter(t=>t.status!=='Resolved'),resolved=rows.length-active.length;
    const valid=rows.filter(timed).map(t=>({...t,createdAt:Number(t.createdAt),priority:rank(t)}));
    const summary=desk.summarize(valid,now);
    $('dash-updated').textContent='Updated '+clock.format(now);
    $('dash-kpis').replaceChildren(
      metric('Total tickets',rows.length,'All recorded requests','teal'),
      metric('Unresolved',active.length,'Open, in progress or waiting','amber'),
      metric('Resolved',resolved,'Completed requests','green'),
      metric('Overdue',summary.overdue,'Active tickets past an SLA deadline','red')
    );
    bars('dash-status',desk.statuses.map((label,i)=>({label,value:rows.filter(t=>t.status===label).length,tone:['teal','blue','amber','green'][i]})),rows.length);
    bars('dash-priorities',desk.ranks.map((label,i)=>({label:'P'+(i+1)+' · '+label,value:rows.filter(t=>rank(t)===i+1).length,tone:['red','amber','teal','blue'][i]})),rows.length);
    bars('dash-teams',desk.teams.map(label=>({label,value:active.filter(t=>desk.owner(t)===label).length,tone:'teal'})),active.length);
    const sla=$('dash-sla');sla.replaceChildren();
    summary.sla.forEach((s,i)=>{
      const group=el('div',null,'dash-sla-row'),head=el('div',null,'dash-bar-label');
      head.append(el('span',i===0?'Acknowledgment':'Resolution'),el('b',s.rate===null?'—':Math.round(s.rate*100)+'%'));
      const track=el('div',null,'dash-track'),fill=el('div',null,'dash-fill green');fill.style.width=(s.rate===null?0:s.rate*100)+'%';track.setAttribute('aria-hidden','true');track.append(fill);
      group.append(head,track,el('small',s.met+' on time · '+s.missed+' missed · '+s.pending+' pending'));sla.append(group);
    });
    const unrecorded=rows.length-valid.length;
    $('dash-sla-note').textContent=(unrecorded?unrecorded+' ticket(s) without recorded arrival excluded. ':'')+'Pending targets do not count toward the SLA rate.';
  }
  function update(queue){rows=queue;if(dashboard)render()}
  window.addEventListener('hashchange',()=>applyView(true));
  window.addEventListener('focus',()=>{if(dashboard)render()});
  window.setInterval(()=>{if(dashboard)render()},60000);
  window.WiiTicketDashboard={update,showTickets};
  applyView();
})();

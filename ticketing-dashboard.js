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
  // The same 95% target and dated activity rules as the WII Home dashboard.
  const percent=x=>Number((x*100).toFixed(1))+'%';
  const point=(r,f)=>[100-r*Math.cos(Math.PI*f),99-r*Math.sin(Math.PI*f)];
  function tick(f,r,R,color,width){
    const [x,y]=point(r,f),[u,v]=point(R,f);
    return '<line x1="'+x+'" y1="'+y+'" x2="'+u+'" y2="'+v+'" stroke="'+color+'" stroke-width="'+width+'"/>';
  }
  function gauge(s,i){
    const label=i===0?'Acknowledgment':'Resolution',rate=s.rate;
    const color=rate===null?'#60727a':rate>=.95?'#107569':'#ae491f';
    const status=rate===null?'Pending':rate===.95?'At target':rate>.95?'Above target':'Below target';
    const value=rate===null?'—':percent(rate);
    const group=el('div',null,'dash-dial'),graphic=el('div',null,'dash-dial-graphic');
    // Only policy-derived numeric values and constant strings enter the SVG.
    graphic.setAttribute('aria-hidden','true');
    graphic.innerHTML=`<svg viewBox="0 0 200 122" aria-hidden="true">
      <path d="M20 99 A80 80 0 0 1 180 99" fill="none" stroke="#e1ebe7" stroke-width="15"/>
      ${rate>0?'<path d="M20 99 A80 80 0 0 1 180 99" pathLength="100" fill="none" stroke="'+color+'" stroke-width="15" stroke-dasharray="'+rate*100+' 100"/>':''}
      ${Array.from({length:21},(_,i)=>tick(i/20,91,i%5?94:98,'#718584',1.4)).join('')}
      ${tick(.95,68,97,'#202b36',3)}
      <text x="20" y="117">0</text><text x="180" y="117">100</text>
      <text x="100" y="89" class="dash-dial-rate">${value}</text></svg>`;
    const rating=el('span',status,'dash-dial-status');rating.style.color=color;
    group.append(el('b',label),graphic,el('span',value,'dash-sr-only'),rating,el('small',s.met+' of '+s.total+' on time'),el('small',s.pending+' pending'));
    return group;
  }
  function activity(now,active){
    const chart=$('dash-activity');
    $('dash-active-now').textContent=String(active);
    const today=new Date(now);today.setHours(0,0,0,0);
    const days=Array.from({length:7},(_,i)=>{
      const start=new Date(today);start.setDate(start.getDate()-6+i);
      const end=new Date(start);end.setDate(end.getDate()+1);
      const inDay=t=>Number.isFinite(Number(t))&&Number(t)>0&&Number(t)>=+start&&Number(t)<+end&&Number(t)<=now;
      return {label:start.toLocaleDateString('en-CA',{weekday:'short'}),date:start.toLocaleDateString('en-CA',{year:'numeric',month:'short',day:'numeric'}),received:rows.filter(t=>inDay(t.createdAt)).length,
        resolved:rows.filter(t=>t.status==='Resolved'&&inDay(t.statusHistory?.[0]?.at)).length};
    });
    const peak=Math.max(1,...days.flatMap(d=>[d.received,d.resolved]));
    const total=days.reduce((n,d)=>n+d.received+d.resolved,0);
    const summary=days.map(d=>d.date+': '+d.received+' received, '+d.resolved+' resolved').join('; ');
    const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
    const bars=days.map((d,i)=>{
      const x=11+i*28,h1=57*d.received/peak,h2=57*d.resolved/peak;
      return `<g><title>${esc(d.date)}: ${d.received} received, ${d.resolved} resolved</title><rect x="${x}" y="${67-h1}" width="9" height="${h1}" fill="#6fd2bd" rx="2"/><rect x="${x+11}" y="${67-h2}" width="9" height="${h2}" fill="#adc8e8" rx="2"/><text x="${x+10}" y="84" text-anchor="middle" font-size="9">${esc(d.label)}</text></g>`;
    }).join('');
    chart.innerHTML=`<svg viewBox="0 0 210 91" role="img" aria-label="${esc(summary)}"><path d="M6 10H207M6 29H207M6 48H207M6 67H207" fill="none" stroke="#43736c" stroke-width=".7"/>${bars}</svg>`;
    if(!total)chart.append(el('p','No timed activity in the last 7 days.','dash-trend-empty'));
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
    $('dash-sla').replaceChildren(...summary.sla.map(gauge));
    const unrecorded=rows.length-valid.length;
    $('dash-sla-note').textContent='The dark mark shows the 95% target. Pending checks are excluded.'+(unrecorded?' '+unrecorded+' ticket(s) without recorded arrival excluded.':'');
    activity(now,active.length);
  }
  function update(queue){rows=queue;if(dashboard)render()}
  window.addEventListener('hashchange',()=>applyView(true));
  window.addEventListener('focus',()=>{if(dashboard)render()});
  window.setInterval(()=>{if(dashboard)render()},60000);
  window.WiiTicketDashboard={update,showTickets};
  applyView();
})();

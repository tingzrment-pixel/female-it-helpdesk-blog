(() => {
  const $=id=>document.getElementById(id);
  if(!$('dashboard'))return;
  const desk=window.WiiDesk;
  let rows=[],dashboard=false,favoritesView=false;
  const clock=new Intl.DateTimeFormat('en-CA',{hour:'numeric',minute:'2-digit'});
  const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!=null)n.textContent=txt;if(cls)n.className=cls;return n};
  const timed=t=>Number.isFinite(Number(t.createdAt))&&Number(t.createdAt)>0&&Number.isFinite(new Date(Number(t.createdAt)).getTime());
  const rank=t=>{const p=desk.priority(t);return p>=1&&p<=4?p:3};
  function applyView(focus=false){
    dashboard=location.hash==='#dashboard';
    const nextFavorites=location.hash==='#favorites'&&!!$('knowledge-base');
    const kb=location.hash==='#knowledge-base'&&!!$('knowledge-base');
    if(nextFavorites!==favoritesView){kbPage=1;$('kb-search').value='';}
    favoritesView=nextFavorites;
    const guideView=kb||favoritesView;
    if(guideView){
      $('kb-title-text').textContent=favoritesView?'Favorites':'Knowledge Base';
      $('kb-subtitle').textContent=favoritesView?'Your starred knowledge base articles.':'Find troubleshooting guides and linked references for your practice tickets.';
      $('kb-browse-all').hidden=!favoritesView;
    }
    $('dashboard').hidden=!dashboard;$('tickets').hidden=dashboard||guideView;
    if($('knowledge-base'))$('knowledge-base').hidden=!guideView;
    for(const [id,active] of [['ticket-nav-dashboard',dashboard],['ticket-nav-tickets',!dashboard&&!guideView],['ticket-nav-kb',kb],['ticket-nav-favorites',favoritesView]]){
      const a=$(id);if(!a)continue;if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
    }
    if(dashboard)render();if(guideView){if(kbRows)paintKb();else loadKnowledgeBase();}
    if(focus){const sidebar=document.querySelector('.ticket-sidebar');sidebar?.classList.remove('is-open');$('ticket-menu').setAttribute('aria-expanded','false');$(guideView?'kb-heading':dashboard?'dashboard-heading':$('editor').hidden?'tickets-heading':'caption').focus()}
  }
  function showTickets(){
    if(['#dashboard','#knowledge-base','#favorites'].includes(location.hash))location.hash='#tickets';
    applyView();
  }
  // Read the current, authenticated WII reference page rather than duplicating a catalogue.
  let kbRows=null,kbLoading=false,kbPage=1;
  const favoriteKey='wii-kb-favorites-v1';
  let favorites=new Set();
  try{const stored=JSON.parse(localStorage.getItem(favoriteKey)||'[]');if(Array.isArray(stored))favorites=new Set(stored.filter(id=>typeof id==='string'&&/^KB-[0-9]{3}$/.test(id)));}catch{}
  function toggleFavorite(id){
    const next=new Set(favorites);if(next.has(id))next.delete(id);else next.add(id);
    try{localStorage.setItem(favoriteKey,JSON.stringify([...next]));}catch{ /* Keep usable for this page if storage is blocked. */ }
    favorites=next;
  }
  const kbEl=(tag,text,cls)=>{const node=document.createElement(tag);if(text!=null)node.textContent=text;if(cls)node.className=cls;return node};
  function sourceName(host){
    if(host==='youtu.be'||host==='youtube.com'||host.endsWith('.youtube.com'))return 'YouTube';
    if(host==='microsoft.com'||host.endsWith('.microsoft.com'))return 'Microsoft';
    if(host==='apple.com'||host.endsWith('.apple.com'))return 'Apple Support';
    if(host==='cisa.gov'||host.endsWith('.cisa.gov'))return 'CISA';
    if(host==='atlassian.com'||host.endsWith('.atlassian.com'))return 'Atlassian';
    if(host==='dell.com'||host.endsWith('.dell.com'))return 'Dell Support';
    if(host==='ncsc.gov.uk'||host.endsWith('.ncsc.gov.uk'))return 'NCSC';
    if(host==='google.com'||host.endsWith('.google.com'))return 'Google';
    return host;
  }
  function parseGuides(html){
    const template=document.createElement('template');template.innerHTML=html;
    const found=[],seen=new Set();
    for(const detail of template.content.querySelectorAll('details[id^="KB-"]')){
      const id=detail.id;if(!/^KB-[0-9]{3}$/.test(id)||seen.has(id))continue;
      const title=detail.querySelector('summary');if(!title)continue;
      const subjectNode=title.cloneNode(true);subjectNode.querySelectorAll('strong').forEach(n=>n.remove());
      const subject=subjectNode.textContent.trim();if(!subject)continue;
      const sources=[],hrefs=new Set();
      for(const link of detail.querySelectorAll('a[href]')){
        const raw=link.getAttribute('href');
        if(raw==='/helpdesk-ticket-practice'&&!hrefs.has(raw)){hrefs.add(raw);sources.push({label:'WII',url:raw,title:link.textContent.trim()});continue;}
        let u;try{u=new URL(raw);}catch{continue;}
        if(u.protocol!=='https:'||u.username||u.password||hrefs.has(u.href))continue;
        hrefs.add(u.href);sources.push({label:sourceName(u.hostname),url:u.href,title:link.textContent.trim()});
      }
      // The existing catalogue has no named per-guide author field.
      const creator=detail.getAttribute('data-created-by')?.trim()||'Women in IT Support (publisher)';
      seen.add(id);found.push({id,subject,sources,creator});
    }
    return found.sort((a,b)=>a.id.localeCompare(b.id));
  }
  function kbLink(label,href,title){
    const a=kbEl('a',label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';if(title)a.title=title;return a;
  }
  // KB-042 has a dedicated illustrated reader inside the Knowledge Base board.
  function kbArticleLink(label,guide){
    const a=kbLink(label,'/reference#'+guide.id);
    if(guide.id!=='KB-042')return a;
    a.addEventListener('click',event=>{
      if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      const reader=$('kb-visual-reader'),frame=$('kb-visual-frame');
      if(!reader||!frame||typeof reader.showModal!=='function')return;
      try{reader.showModal()}catch{return}
      frame.src='/kb-active-directory-visual-reference';
      event.preventDefault();
      $('kb-visual-close').focus();
      reader.addEventListener('close',()=>{frame.removeAttribute('src');a.focus()},{once:true});
    });
    return a;
  }
  function kbMessage(message){
    const row=kbEl('tr'),cell=kbEl('td',message,'kb-empty');cell.colSpan=4;row.append(cell);$('kb-list').replaceChildren(row);$('kb-pages').replaceChildren();$('kb-total').textContent='';
  }
  function paintKb(){
    if(!kbRows)return;
    const q=$('kb-search').value.trim().toLowerCase();
    const catalogue=favoritesView?kbRows.filter(g=>favorites.has(g.id)):kbRows;
    const rows=catalogue.filter(g=>[g.id,g.id.replace('-',''),g.subject,...g.sources.map(x=>x.label),g.creator].some(v=>v.toLowerCase().includes(q)));
    const size=Number($('kb-page-size').value)||15,max=Math.max(1,Math.ceil(rows.length/size));
    kbPage=Math.min(max,Math.max(1,kbPage));
    $('kb-list').replaceChildren();
    for(const g of rows.slice((kbPage-1)*size,kbPage*size)){
      const row=kbEl('tr'),id=kbEl('td'),subject=kbEl('td'),source=kbEl('td'),author=kbEl('td',g.creator,'kb-author'),labels=kbEl('div',null,'kb-source');
      id.append(kbArticleLink(g.id,g));subject.append(kbArticleLink(g.subject,g));
      const saved=favorites.has(g.id),star=kbEl('button',saved?'★':'☆','kb-star');
      star.type='button';star.setAttribute('aria-pressed',String(saved));star.setAttribute('aria-label','Favorite '+g.id);star.title=saved?'Remove from Favorites':'Add to Favorites';
      star.addEventListener('click',()=>{toggleFavorite(g.id);paintKb();const buttons=$('kb-list').querySelectorAll('button');const target=[...buttons].find(b=>b.getAttribute('aria-label')==='Favorite '+g.id);if(target)target.focus();else $('kb-heading').focus();});
      id.append(star);
      if(g.sources.length)for(const s of g.sources)labels.append(kbLink(s.label,s.url,s.title));
      else labels.append(kbEl('span','WII guide'));
      source.append(labels);row.append(id,subject,source,author);$('kb-list').append(row);
    }
    if(!rows.length)kbMessage(favoritesView&&!catalogue.length?'No favorites yet. Browse the Knowledge Base and select a star to save an article.':'No articles match your search.');
    $('kb-total').textContent=rows.length+(rows.length===1?' article':' articles')+' total'+(rows.length!==catalogue.length?' · '+catalogue.length+' in '+(favoritesView?'Favorites':'catalogue'):'');
    const pages=$('kb-pages');pages.replaceChildren();
    function control(label,n,disabled=false,current=false,aria=''){
      const b=kbEl('button',label);b.type='button';b.disabled=disabled;b.setAttribute('aria-label',aria||'Page '+n);if(current)b.setAttribute('aria-current','page');
      b.addEventListener('click',()=>{kbPage=n;paintKb();pages.querySelector('[aria-current="page"]')?.focus();});pages.append(b);
    }
    control('‹',kbPage-1,kbPage===1,false,'Previous page');
    for(let i=1;i<=max;i++)control(String(i),i,false,i===kbPage);
    control('›',kbPage+1,kbPage===max,false,'Next page');
  }
  async function loadKnowledgeBase(){
    if(kbRows||kbLoading)return;
    kbLoading=true;$('kb-retry').hidden=true;kbMessage('Loading knowledge base…');
    try{
      const response=await fetch('/reference',{credentials:'same-origin',cache:'no-store'});
      if(!response.ok||response.redirected)throw Error('Unavailable');
      const rows=parseGuides(await response.text());if(!rows.length)throw Error('No guides');
      kbRows=rows;paintKb();
    }catch{kbMessage('Knowledge base is unavailable. Retry or sign in again.');$('kb-retry').hidden=false;}
    finally{kbLoading=false;}
  }
  if($('knowledge-base')){
    $('kb-search').addEventListener('input',()=>{kbPage=1;paintKb()});
    $('kb-page-size').addEventListener('change',()=>{kbPage=1;paintKb()});
    $('kb-retry').addEventListener('click',loadKnowledgeBase);
  }
  function metric(label,value,caption,tone){
    const card=el('div',null,'panel dash-kpi '+tone);
    card.append(el('span',label),el('b',String(value)),el('small',caption));return card;
  }
  // Charts represent the actual current queue; no synthetic workload history.
  const colors={teal:'#127569',blue:'#698ba1',amber:'#d3a250',green:'#54a07a',red:'#c16a65'};
  const escape=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
  const valueList=items=>items.map(item=>item.label+': '+item.value).join('; ');
  function scale(items){
    const peak=Math.max(1,...items.map(item=>item.value));
    const raw=peak/4,power=10**Math.floor(Math.log10(raw));
    const step=Math.max(1,([1,2,5,10].find(n=>n*power>=raw)||10)*power);
    const top=Math.ceil(peak/step)*step;
    return {top,ticks:Array.from({length:Math.round(top/step)+1},(_,i)=>i*step)};
  }
  function legend(items,withPercent=false,total=0){
    const list=el('div',null,'dash-chart-legend');
    for(const item of items){
      const line=el('div',null,'dash-chart-key'),dot=el('i',null,'dash-chart-swatch');
      dot.style.background=colors[item.tone]||colors.teal;
      dot.setAttribute('aria-hidden','true');
      line.append(dot,el('span',item.label),el('b',String(item.value)+(withPercent&&total?' · '+percent(item.value/total):'')));
      list.append(line);
    }
    return list;
  }
  function chartGraphic(label,items,viewBox,body,cls=''){
    const graphic=el('div',null,'dash-chart-graphic '+cls);
    graphic.innerHTML=`<svg viewBox="${viewBox}" role="img" aria-label="${escape(label)}: ${escape(valueList(items))}">${body}</svg>`;
    return graphic;
  }
  function axis(ticks,top,left,right,bottom,height){
    return ticks.map(n=>{
      const y=bottom-height*n/top;
      return `<line x1="${left}" y1="${y}" x2="${right}" y2="${y}" class="dash-gridline"/><text x="${left-6}" y="${y+3.5}" text-anchor="end" class="dash-axis-label">${n}</text>`;
    }).join('');
  }
  function statusChart(items){
    const {top,ticks}=scale(items),left=37,right=347,bottom=157,height=126,step=(right-left)/items.length;
    const blocks=items.map((item,i)=>{
      const x=left+(i+.5)*step,h=height*item.value/top,y=bottom-h;
      return `<g><title>${escape(item.label)}: ${item.value} tickets</title><rect x="${x-18}" y="${y}" width="36" height="${h}" rx="4" fill="${colors[item.tone]}"/><text x="${x}" y="${y-7}" text-anchor="middle" class="dash-chart-number">${item.value}</text><text x="${x}" y="180" text-anchor="middle" class="dash-axis-label">${escape(item.label)}</text></g>`;
    }).join('');
    $('dash-status').replaceChildren(chartGraphic('Ticket status bar chart',items,'0 0 360 195',axis(ticks,top,left,right,bottom,height)+blocks),legend(items));
  }
  function priorityChart(items){
    const total=items.reduce((sum,item)=>sum+item.value,0),cx=100,cy=100,r=87;
    const polar=f=>[cx+r*Math.cos(f*2*Math.PI-Math.PI/2),cy+r*Math.sin(f*2*Math.PI-Math.PI/2)];
    let fraction=0,slices='';
    if(!total)slices='<circle cx="100" cy="100" r="87" fill="#e7efea"/><text x="100" y="104" text-anchor="middle" class="dash-axis-label">No tickets</text>';
    for(const item of items){
      if(!item.value)continue;
      const portion=item.value/total,[x1,y1]=polar(fraction),[x2,y2]=polar(fraction+portion),color=colors[item.tone];
      const title='<title>'+escape(item.label)+': '+item.value+' ('+percent(portion)+')</title>';
      slices+=portion===1?`<circle cx="100" cy="100" r="87" fill="${color}">${title}</circle>`:`<path d="M100 100 L${x1} ${y1} A87 87 0 ${portion>.5?1:0} 1 ${x2} ${y2} Z" fill="${color}" stroke="white" stroke-width="1.5">${title}</path>`;
      fraction+=portion;
    }
    $('dash-priorities').replaceChildren(chartGraphic('Priority breakdown pie chart',items,'0 0 200 200',slices,'dash-pie-graphic'),legend(items,true,total));
  }
  function teamChart(items){
    const {top,ticks}=scale(items),left=46,right=608,bottom=160,height=125,pad=35;
    const points=items.map((item,i)=>({x:left+pad+i*(right-left-2*pad)/Math.max(1,items.length-1),y:bottom-height*item.value/top,item}));
    const short=['Level 1','Level 2','Level 3','IAM','Network','Vendor'];
    const line=points.map(p=>p.x+','+p.y).join(' ');
    const marks=points.map(({x,y,item},i)=>`<g><title>${escape(item.label)}: ${item.value} unresolved tickets</title><circle cx="${x}" cy="${y}" r="4.5" fill="#127569" stroke="white" stroke-width="1.5"/><text x="${x}" y="${y-10}" text-anchor="middle" class="dash-chart-number">${item.value}</text><text x="${x}" y="185" text-anchor="middle" class="dash-axis-label">${escape(short[i]||item.label)}</text></g>`).join('');
    const body=axis(ticks,top,left,right,bottom,height)+`<polyline points="${line}" fill="none" stroke="#127569" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`+marks;
    $('dash-teams').replaceChildren(chartGraphic('Current unresolved tickets by team line chart',items,'0 0 630 200',body,'dash-team-graphic'),legend(items));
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
  function activityDays(now){
    const today=new Date(now);today.setHours(0,0,0,0);
    return Array.from({length:7},(_,i)=>{
      const start=new Date(today);start.setDate(start.getDate()-6+i);
      const end=new Date(start);end.setDate(end.getDate()+1);
      const inDay=t=>Number.isFinite(Number(t))&&Number(t)>0&&Number(t)>=+start&&Number(t)<+end&&Number(t)<=now;
      return {label:start.toLocaleDateString('en-CA',{weekday:'short'}),date:start.toLocaleDateString('en-CA',{year:'numeric',month:'short',day:'numeric'}),received:rows.filter(t=>inDay(t.createdAt)).length,
        resolved:rows.filter(t=>t.status==='Resolved'&&inDay(t.statusHistory?.[0]?.at)).length};
    });
  }
  function activity(days,active){
    const chart=$('dash-activity');
    $('dash-active-now').textContent=String(active);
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
  // One snapshot feeds both the dashboard and the downloaded aggregate report.
  function snapshot(now=Date.now()){
    const active=rows.filter(t=>t.status!=='Resolved'),resolved=rows.length-active.length;
    const valid=rows.filter(timed).map(t=>({...t,createdAt:Number(t.createdAt),priority:rank(t)}));
    return {
      now,total:rows.length,active:active.length,resolved,unrecorded:rows.length-valid.length,
      summary:desk.summarize(valid,now),
      statuses:desk.statuses.map((label,i)=>({label,value:rows.filter(t=>t.status===label).length,tone:['teal','blue','amber','green'][i]})),
      priorities:desk.ranks.map((label,i)=>({label:'P'+(i+1)+' · '+label,value:rows.filter(t=>rank(t)===i+1).length,tone:['red','amber','teal','blue'][i]})),
      teams:desk.teams.map(label=>({label,value:active.filter(t=>desk.owner(t)===label).length,tone:'teal'})),
      days:activityDays(now)
    };
  }
  function render(){
    const s=snapshot();
    $('dash-updated').textContent='Updated '+clock.format(s.now);
    $('dash-kpis').replaceChildren(
      metric('Total tickets',s.total,'All recorded requests','teal'),
      metric('Unresolved',s.active,'Open, in progress or waiting','amber'),
      metric('Resolved',s.resolved,'Completed requests','green'),
      metric('Overdue',s.summary.overdue,'Active tickets past an SLA deadline','red')
    );
    statusChart(s.statuses);
    priorityChart(s.priorities);
    teamChart(s.teams);
    $('dash-sla').replaceChildren(...s.summary.sla.map(gauge));
    $('dash-sla-note').textContent='The dark mark shows the 95% target. Pending checks are excluded.'+(s.unrecorded?' '+s.unrecorded+' ticket(s) without recorded arrival excluded.':'');
    activity(s.days,s.active);
  }
  function reportCsv(s){
    const table=[['Section','Metric','Value','Unit / notes']];
    const add=(section,metric,value,notes='')=>table.push([section,metric,value,notes]);
    add('Report','Name','WII Ticket Dashboard Report');
    add('Report','Generated',new Date(s.now).toISOString(),'UTC');
    add('Report','Scope','Practice tickets in this browser','Aggregate data only');
    add('Report','Activity time zone',Intl.DateTimeFormat().resolvedOptions().timeZone||'Browser local time');
    add('Ticket overview','Total tickets',s.total,'tickets');
    add('Ticket overview','Unresolved',s.active,'tickets');
    add('Ticket overview','Resolved',s.resolved,'tickets');
    add('Ticket overview','Overdue',s.summary.overdue,'tickets');
    s.statuses.forEach(d=>add('Ticket status',d.label,d.value,'tickets'));
    s.priorities.forEach(d=>add('Priority breakdown',d.label,d.value,'tickets'));
    s.teams.forEach(d=>add('Team workload',d.label,d.value,'unresolved tickets'));
    add('SLA performance','Target','95%','On-time checks');
    add('SLA performance','Tickets without recorded arrival',s.unrecorded,'Excluded from SLA');
    s.summary.sla.forEach((d,i)=>{
      const label=i===0?'Acknowledgment':'Resolution';
      add('SLA performance',label+' — on-time rate',d.rate===null?'Pending':percent(d.rate),'Pending checks excluded');
      add('SLA performance',label+' — on time',d.met,'checks');
      add('SLA performance',label+' — missed',d.missed,'checks');
      add('SLA performance',label+' — assessed',d.total,'checks');
      add('SLA performance',label+' — pending',d.pending,'checks');
    });
    s.days.forEach(d=>{
      add('Last 7 days',d.date+' — received',d.received,'tickets');
      add('Last 7 days',d.date+' — resolved',d.resolved,'tickets');
    });
    // No requester names, subjects, notes, descriptions, or ticket IDs.
    const cell=value=>{
      let str=String(value??'');
      if(typeof value==='string'&&/^[=+\-@\t\r]/.test(str))str="'"+str;
      return '"'+str.replace(/"/g,'""')+'"';
    };
    return table.map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
  }
  function downloadReport(){
    const s=snapshot();
    const url=URL.createObjectURL(new Blob(['\uFEFF',reportCsv(s)],{type:'text/csv;charset=utf-8'}));
    const a=el('a');
    a.href=url;a.download='WII-Ticket-Dashboard-Report-'+new Date(s.now).toISOString().slice(0,10)+'.csv';
    document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  $('dashboard-download-report')?.addEventListener('click',downloadReport);
  function update(queue){rows=queue;if(dashboard)render()}
  window.addEventListener('hashchange',()=>applyView(true));
  window.addEventListener('focus',()=>{if(dashboard)render()});
  window.setInterval(()=>{if(dashboard)render()},60000);
  window.WiiTicketDashboard={update,showTickets};
  applyView();
})();

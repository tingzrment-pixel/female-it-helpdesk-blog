(() => {
  const $ = id => document.getElementById(id);
  if (!$('ticket-table')) return;
  const {priority,ranks,statuses,check}=window.WiiDesk;
  let page=1, size=Number($('ticket-page-size').value)||15, visible=[], all=[], openTicket, lastSearch='';
  const date=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'short',day:'numeric'});
  const time=new Intl.DateTimeFormat('en-CA',{hour:'numeric',minute:'2-digit'});
  const validTime=t=>Number.isFinite(Number(t.createdAt))&&Number(t.createdAt)>0&&Number.isFinite(new Date(Number(t.createdAt)).getTime());
  const matchesId=(t,query)=>{
    const q=query.trim().toLowerCase().replace(/^#\s*/,'').replace(/[\s-]/g,'');
    return !q || ('hd'+t.id).toLowerCase().includes(q) || String(t.id).includes(q);
  };
  const el=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;return e};
  const requester=t=>typeof t.requester==='string'&&t.requester.trim()?t.requester.trim():'Not provided';
  const ticketStatus=t=>statuses.includes(t.status)?t.status:'Not recorded';
  const countPages=()=>Math.max(1,Math.ceil(visible.length/size));
  function go(n,focus=false){page=Math.max(1,Math.min(countPages(),n));paint();if(focus)$('ticket-pages').querySelector('[aria-current="page"]')?.focus({preventScroll:true})}
  function paint(){
    const list=$('list');list.replaceChildren();
    for(const t of visible.slice((page-1)*size,page*size)){
      const row=el('tr'), id=el('td',null,'ticket-id'), subject=el('td',t.title||'Untitled ticket','ticket-subject');
      const b=el('button','HD-'+t.id,'open-ticket');b.type='button';b.id='row'+t.id;b.setAttribute('aria-label','Open ticket HD-'+t.id);b.onclick=()=>openTicket(t);id.append(b);
      const requestedBy=el('td',requester(t),'ticket-requester');
      const p=priority(t), pr=el('td'), badge=el('span','P'+p+' · '+ranks[p-1],'rank p'+p);pr.append(badge);
      const when=el('td',validTime(t)?date.format(Number(t.createdAt)):'Not recorded','ticket-date');
      if(validTime(t))when.append(el('small',time.format(Number(t.createdAt))));
      const status=el('td',null,'ticket-status'), state=el('span',ticketStatus(t),'ticket-state state-'+statuses.indexOf(t.status));status.append(state);
      row.append(id,subject,requestedBy,pr,when,status);list.append(row);
    }
    if(!visible.length){const row=el('tr'), cell=el('td',all.length?'No tickets match this ticket number.':'Your queue is empty. Create a new practice ticket to get started.','empty-row');cell.colSpan=6;row.append(cell);list.append(row)}
    $('total').textContent=visible.length+(visible.length===1?' item':' items')+' total'+(visible.length!==all.length?' · '+all.length+' in queue':'');
    $('export-tickets').disabled=!visible.length;
    const controls=$('ticket-pages');controls.replaceChildren();
    function control(label,n,disabled=false,selected=false,aria=''){
      const b=el('button',label);b.type='button';b.disabled=disabled;
      if(aria)b.setAttribute('aria-label',aria);if(selected)b.setAttribute('aria-current','page');
      b.onclick=()=>go(n,true);controls.append(b);
    }
    const max=countPages();control('‹',page-1,page===1,false,'Previous page');
    const nums=[...new Set([1,page-1,page,page+1,max].filter(n=>n>=1&&n<=max))].sort((a,b)=>a-b);
    if(max<=7){nums.splice(0,nums.length,...Array.from({length:max},(_,i)=>i+1))}
    let prev=0;
    for(const n of nums){if(prev&&n-prev>1)controls.append(el('span','…'));control(String(n),n,false,n===page,'Page '+n);prev=n}
    control('›',page+1,page===max,false,'Next page');
  }
  function render(matches,queue,edit){
    visible=matches;all=queue;openTicket=edit;
    const q=$('search').value.trim().toLowerCase();
    if(lastSearch!==q){page=1;lastSearch=q}
    page=Math.max(1,Math.min(page,countPages()));paint();window.WiiTicketDashboard?.update(queue)
  }
  function reveal(id){const n=visible.findIndex(t=>t.id===id);if(n>=0)go(Math.floor(n/size)+1)}
  function editorState(active,selected){
    $('new-ticket').hidden=active;$('new-ticket').setAttribute('aria-expanded','false');
    $('export-tickets').hidden=active;
  }
  $('ticket-page-size').onchange=()=>{size=Number($('ticket-page-size').value)||15;go(1)};
  $('new-ticket').onclick=()=>{
    const intro=$('intro');intro.hidden=!intro.hidden;
    $('new-ticket').setAttribute('aria-expanded',String(!intro.hidden));
    if(!intro.hidden)$('generate').focus()
  };
  $('ticket-settings').onclick=()=>{
    window.WiiTicketDashboard?.showTickets();
    if($('ticket-queue').hidden){info('Settings',[el('p','Return to the ticket queue to change the number of rows shown per page.')]);return}
    $('ticket-page-size').scrollIntoView({block:'nearest'});$('ticket-page-size').focus()
  };
  // Export is local only, with spreadsheet-formula prefixes neutralized.
  const csvCell=v=>{let s=String(v??'');if(/^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
  const csv=rows=>[['Ticket ID','Subject','Requester','Priority','Request Date','Status'],...rows.map(t=>['HD-'+t.id,t.title,requester(t),'P'+priority(t)+' '+ranks[priority(t)-1],validTime(t)?new Date(Number(t.createdAt)).toISOString():'Not recorded',ticketStatus(t)])].map(row=>row.map(csvCell).join(',')).join('\r\n');
  $('export-tickets').onclick=()=>{
    if(!visible.length)return;
    const url=URL.createObjectURL(new Blob(['\uFEFF',csv(visible)],{type:'text/csv;charset=utf-8'}));
    const a=el('a');a.href=url;a.download='WII-practice-tickets.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)
  };
  const dialog=$('ticket-info');
  function info(title,children){$('ticket-info-title').textContent=title;$('ticket-info-content').replaceChildren(...children);if(!dialog.open)dialog.showModal()}
  $('ticket-info-close').onclick=()=>dialog.close();
  const stat=(label,val)=>{const box=el('div',null,'ticket-stat');box.append(el('span',label),el('b',String(val)));return box};
  const dashboardLink=()=>{const a=el('a','Open ticketing dashboard →');a.href='#dashboard';a.onclick=()=>dialog.close();return a};
  $('ticket-analytics').onclick=()=>{
    const stats=el('div',null,'ticket-stats');stats.append(stat('Tickets',all.length),...statuses.map(s=>stat(s,all.filter(t=>t.status===s).length)));
    info('Ticket analytics',[stats,dashboardLink()])
  };
  $('ticket-time').onclick=()=>{
    const stats=el('div',null,'ticket-stats'), timed=all.filter(validTime), now=Date.now();
    stats.append(stat('Recorded arrival',timed.length),stat('Unrecorded arrival',all.length-timed.length),stat('Overdue acknowledgment',timed.filter(t=>check(t,0,now).result==='Overdue').length),stat('Overdue resolution',timed.filter(t=>check(t,1,now).result==='Overdue').length));
    info('Time management',[stats,el('p','Open a ticket to review arrival, acknowledgment, status-change timestamps and SLA deadlines.'),dashboardLink()])
  };
  $('ticket-menu').onclick=()=>{const sidebar=document.querySelector('.ticket-sidebar');const opened=sidebar.classList.toggle('is-open');$('ticket-menu').setAttribute('aria-expanded',String(opened))};
  window.WiiTicketingWorkspace={matchesId,render,reveal,editorState,csv};
})();

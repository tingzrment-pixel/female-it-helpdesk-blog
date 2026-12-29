(async () => {
  'use strict';
  const $=id=>document.getElementById(id), menu=$('ticket-menu-items');
  if(!menu)return;
  const settings=$('ticket-preferences'), help=$('ticket-help-dialog'), shell=document.querySelector('.ticket-shell');
  const builtin=[
    ['ticket-nav-dashboard','Dashboard'],['ticket-analytics','Analytics'],['ticket-nav-tickets','Tickets'],
    ['ticket-nav-favorites','Favorites'],['ticket-nav-kb','Knowledge Base'],['ticket-nav-team','Team'],
    ['ticket-nav-projects','Projects'],['ticket-time','Time management']
  ];
  const labels=new Map(builtin), targets=new Map(builtin.map(([id])=>[id,$(id)]));
  const themes={default:'#eef4f1',aqua:'linear-gradient(135deg,#d5f3ee,#a8deda)',sand:'linear-gradient(135deg,#f8f5ed,#e9dfd0)',slate:'linear-gradient(135deg,#e9eff3,#c9d6e2)'};
  let key=null;const builtinIds=builtin.map(([id])=>id);
  const validTheme=v=>typeof v==='string'&&(Object.hasOwn(themes,v)||v==='custom');
  const safeColor=v=>typeof v==='string'&&/^#[a-fA-F0-9]{6}$/.test(v);
  const safeWall=v=>typeof v==='string'&&v.length<850000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(v);
  const defaults=()=>({order:[...builtinIds],custom:[],theme:'default',color:'#e2f2eb',wallpaper:'',pageSize:'15'});
  function normalize(raw){
    const base=defaults();if(!raw||typeof raw!=='object')return base;
    const used=new Set(builtinIds);
    if(Array.isArray(raw.custom))for(const item of raw.custom.slice(0,12)){
      if(!item||typeof item.id!=='string'||!/^custom-[a-z0-9-]{1,70}$/.test(item.id)||used.has(item.id)||typeof item.label!=='string'||!item.label.trim()||item.label.trim().length>32||!labels.has(item.target))continue;
      used.add(item.id);base.custom.push({id:item.id,label:item.label.trim(),target:item.target});
    }
    if(Array.isArray(raw.order)){base.order=[];for(const id of raw.order)if(used.has(id)&&!base.order.includes(id))base.order.push(id);}
    else base.order=[];
    for(const id of used)if(!base.order.includes(id))base.order.push(id);
    if(validTheme(raw.theme))base.theme=raw.theme;
    if(safeColor(raw.color))base.color=raw.color;
    if(safeWall(raw.wallpaper))base.wallpaper=raw.wallpaper;
    if(['10','15','25','50'].includes(raw.pageSize))base.pageSize=raw.pageSize;
    return base;
  }
  let state=defaults(), storageAvailable=false;
  const settingsButton=$('ticket-settings');settingsButton.disabled=true;
  try{
    const response=await fetch('/auth/ticket-settings-key',{credentials:'same-origin',cache:'no-store',...(typeof AbortSignal!=='undefined'&&AbortSignal.timeout?{signal:AbortSignal.timeout(5000)}:{})});
    const account=await response.json();
    if(!response.ok||typeof account.key!=='string'||!/^[a-f0-9]{64}$/.test(account.key))throw Error('account');
    key='wii-ticket-workspace-settings-v1.'+account.key;
    state=normalize(JSON.parse(localStorage.getItem(key)||'null'));storageAvailable=true;
  }catch{storageAvailable=false;}
  finally{settingsButton.disabled=false;}
  const stat=(message,error=false)=>{
    $('ticket-settings-status').textContent=message;
    $('ticket-settings-status').dataset.error=String(error);
  };
  function persist(){
    try{if(!key)throw Error('account');localStorage.setItem(key,JSON.stringify(state));storageAvailable=true;stat('Saved on this device.');}
    catch{storageAvailable=false;stat('Changes apply for this session only. Browser storage is unavailable or full.',true);}
  }
  const node=(tag,label,cls)=>{const n=document.createElement(tag);if(label!=null)n.textContent=label;if(cls)n.className=cls;return n;};
  function customEntry(id){return state.custom.find(x=>x.id===id);}
  function labelFor(id){return labels.get(id)||customEntry(id)?.label||'';}
  function buildMenu(){
    // Reuse original elements (and event handlers) instead of replacing them.
    const elements=state.order.map(id=>{
      if(targets.has(id))return targets.get(id);
      const item=customEntry(id);if(!item)return null;
      const source=targets.get(item.target);
      const n=node(source.tagName==='A'?'a':'button',null,'side-link ticket-custom-category');
      if(n.tagName==='A')n.href=source.getAttribute('href');
      else{n.type='button';n.addEventListener('click',()=>source.click());}
      const glyph=node('span','↗');glyph.setAttribute('aria-hidden','true');
      n.append(glyph,node('span',item.label));n.title='Open '+labels.get(item.target);
      return n;
    }).filter(Boolean);
    menu.replaceChildren(...elements);
  }
  function move(id,to,focusAction){
    const from=state.order.indexOf(id);
    if(from<0||to<0||to>=state.order.length||from===to)return;
    state.order.splice(from,1);state.order.splice(to,0,id);changed(id,focusAction);
  }
  function action(text,title,onclick,disabled=false){
    const b=node('button',text);b.type='button';b.setAttribute('aria-label',title);b.title=title;b.disabled=disabled;b.addEventListener('click',onclick);return b;
  }
  let dragged=null;
  function renderOrder(focusId,focusAction){
    const list=$('ticket-category-order');list.replaceChildren();
    for(const [i,id] of state.order.entries()){
      const item=customEntry(id), label=labelFor(id), row=node('li');
      row.dataset.category=id;row.draggable=true;row.tabIndex=-1;
      const grip=node('span','⠿','drag-handle');grip.setAttribute('aria-hidden','true');
      const title=node('span',label,'category-label');if(item)title.title='Opens '+labels.get(item.target);
      // Fixed sidebar actions are not in builtinIds or state.order, so neither
      // the arrows nor drag-and-drop can move Settings or Help Center.
      const first=i===0,last=i===state.order.length-1;
      row.append(grip,title,
        action('⇈','Move '+label+' to top',()=>move(id,0,'top'),first),
        action('↑','Move '+label+' up one position',()=>move(id,i-1,'up'),first),
        action('↓','Move '+label+' down one position',()=>move(id,i+1,'down'),last),
        action('⇊','Move '+label+' to bottom',()=>move(id,state.order.length-1,'bottom'),last));
      if(item)row.append(action('×','Remove '+label,()=>{state.custom=state.custom.filter(x=>x.id!==id);state.order=state.order.filter(x=>x!==id);changed();}));
      row.addEventListener('dragstart',e=>{dragged=id;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',id);});
      row.addEventListener('dragover',e=>{if(dragged&&dragged!==id){e.preventDefault();e.dataTransfer.dropEffect='move';row.classList.add('drag-over');}});
      row.addEventListener('dragleave',()=>row.classList.remove('drag-over'));
      row.addEventListener('drop',e=>{e.preventDefault();row.classList.remove('drag-over');if(dragged)move(dragged,i);dragged=null;});
      row.addEventListener('dragend',()=>{dragged=null;for(const n of list.children)n.classList.remove('drag-over');});
      list.append(row);if(id===focusId){
        const index={top:2,up:3,down:4,bottom:5}[focusAction];
        const button=index===undefined?null:row.children[index];
        (button&&!button.disabled?button:row).focus({preventScroll:true});
      }
    }
  }
  function applyAppearance(){
    shell.style.setProperty('--wii-ticket-theme',state.theme==='custom'?state.color:themes[state.theme]);
    if(state.wallpaper){shell.style.setProperty('--wii-ticket-wallpaper','url("'+state.wallpaper+'")');shell.classList.add('has-wallpaper');}
    else{shell.style.removeProperty('--wii-ticket-wallpaper');shell.classList.remove('has-wallpaper');}
    $('ticket-theme').value=state.theme;$('ticket-theme-color').value=state.color;
    $('ticket-remove-wallpaper').disabled=!state.wallpaper;
    $('ticket-settings-page-size').value=state.pageSize;
    if($('ticket-page-size').value!==state.pageSize){$('ticket-page-size').value=state.pageSize;$('ticket-page-size').dispatchEvent(new Event('change'));}
  }
  function changed(focusId,focusAction){buildMenu();renderOrder(focusId,focusAction);applyAppearance();persist();}
  for(const [id,label] of builtin){const o=node('option',label);o.value=id;$('ticket-category-target').append(o);}
  $('ticket-category-form').addEventListener('submit',e=>{
    e.preventDefault();const label=$('ticket-category-name').value.trim(),target=$('ticket-category-target').value;
    if(!label||label.length>32||!labels.has(target)){stat('Enter a catalog name and select a tool.',true);return;}
    if(state.custom.length>=12){stat('You can create up to 12 custom catalogs.',true);return;}
    if(state.order.some(id=>labelFor(id).toLowerCase()===label.toLowerCase())){stat('That catalog name already exists.',true);return;}
    const id='custom-'+crypto.randomUUID();state.custom.push({id,label,target});state.order.push(id);$('ticket-category-name').value='';changed(id);
  });
  $('ticket-theme').addEventListener('change',()=>{const v=$('ticket-theme').value;if(validTheme(v)){state.theme=v;applyAppearance();persist();}});
  $('ticket-theme-color').addEventListener('change',()=>{const v=$('ticket-theme-color').value;if(safeColor(v)){state.color=v;state.theme='custom';applyAppearance();persist();}});
  $('ticket-remove-wallpaper').addEventListener('click',()=>{wallpaperGeneration++;state.wallpaper='';applyAppearance();persist();});
  $('ticket-settings-page-size').addEventListener('change',()=>{const v=$('ticket-settings-page-size').value;if(['10','15','25','50'].includes(v)){state.pageSize=v;applyAppearance();persist();}});
  $('ticket-page-size').addEventListener('change',()=>{const v=$('ticket-page-size').value;if(state.pageSize!==v&&['10','15','25','50'].includes(v)){state.pageSize=v;$('ticket-settings-page-size').value=v;persist();}});
  let wallpaperGeneration=0;
  $('ticket-wallpaper').addEventListener('change',async()=>{
    const input=$('ticket-wallpaper'), file=input.files?.[0],generation=++wallpaperGeneration;input.value='';
    if(!file)return;
    if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>5*1024*1024){stat('Choose a PNG, JPEG or WebP image no larger than 5 MB.',true);return;}
    const url=URL.createObjectURL(file);
    try{
      const img=new Image();img.src=url;await img.decode();
      if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>25000000)throw Error('image');
      const scale=Math.min(1,1280/img.naturalWidth,900/img.naturalHeight);
      const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
      const ctx=canvas.getContext('2d');ctx.fillStyle='#eef4f1';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
      const data=canvas.toDataURL('image/jpeg',.72);if(!safeWall(data))throw Error('image');
      if(generation!==wallpaperGeneration)return;
      state.wallpaper=data;applyAppearance();persist();
    }catch{if(generation===wallpaperGeneration)stat('Unable to use this image. Try a smaller image.',true);}
    finally{URL.revokeObjectURL(url);}
  });
  $('ticket-reset-settings').addEventListener('click',()=>{if(!confirm('Restore the original menu and appearance? Your tickets and favorites will not be affected.'))return;wallpaperGeneration++;state=defaults();changed();});
  $('ticket-settings').addEventListener('click',()=>{renderOrder();applyAppearance();stat(storageAvailable?'Changes save automatically on this device.':'Browser storage is unavailable.',!storageAvailable);settings.showModal();});
  $('ticket-preferences-close').addEventListener('click',()=>settings.close());
  $('ticket-settings-done').addEventListener('click',()=>settings.close());
  $('ticket-help-center').addEventListener('click',()=>help.showModal());
  $('ticket-help-close').addEventListener('click',()=>help.close());
  function feedbackStatus(message,error=false){const n=$('ticket-feedback-status');n.textContent=message;n.dataset.error=String(error);}
  let sending=false;
  $('ticket-feedback-form').addEventListener('submit',async e=>{
    e.preventDefault();if(sending)return;
    const kind=$('ticket-feedback-type').value,subject=$('ticket-feedback-subject').value.trim(),message=$('ticket-feedback-message').value.trim();
    if(!['feedback','complaint','bug'].includes(kind)||!subject||subject.length>100||!message||message.length>1500){feedbackStatus('Choose a type and enter a subject and message within the limits.',true);return;}
    sending=true;const send=$('ticket-feedback-send');send.disabled=true;feedbackStatus('Sending…');
    try{
      const response=await fetch('/auth/ticket-feedback',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind,subject,message})});
      const data=await response.json();
      if(response.status===201&&typeof data.reference==='string'&&/^[0-9a-f-]{36}$/i.test(data.reference)){
        $('ticket-feedback-form').reset();feedbackStatus('Message received. Reference: '+data.reference);
      }else{feedbackStatus(typeof data.message==='string'?data.message:'Message not received. Please try again.',true);}
    }catch{feedbackStatus('Could not confirm delivery. Your message has not been cleared. Please try again.',true);}
    finally{sending=false;send.disabled=false;}
  });
  buildMenu();renderOrder();applyAppearance();
})();

(()=>{
 const nav=document.querySelector('body>nav'),links=nav.querySelector('.row')
 if(!links.querySelector('a[href="/mission-vision"]')){
  const missionLink=document.createElement('a')
  missionLink.href='/mission-vision'
  missionLink.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5L16 8Z"/></svg>Mission &amp; Vision'
  if(location.pathname.replace(/\.html$/,'').replace(/\/$/,'')==='/mission-vision'){
   missionLink.setAttribute('aria-current','page')
  }
  links.appendChild(missionLink)
 }
 const toggle=document.createElement('button')
 toggle.type='button'
 toggle.className='menu-toggle'
 links.id='site-links'
 toggle.setAttribute('aria-controls',links.id)
 function show(open){
  toggle.setAttribute('aria-expanded',String(open))
  toggle.textContent=open?'Close':'Menu'
 }
 show(false)
 links.before(toggle)
 toggle.onclick=()=>show(toggle.getAttribute('aria-expanded')!=='true')
 links.addEventListener('click',()=>show(false))
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&toggle.getAttribute('aria-expanded')==='true'){
   show(false)
   toggle.focus()
  }
 })
 document.addEventListener('click',e=>{if(!nav.contains(e.target)&&toggle.getAttribute('aria-expanded')==='true')show(false)})
 document.addEventListener('focusin',e=>{if(!nav.contains(e.target))show(false)})
 window.addEventListener('pagehide',()=>show(false))
})()

(()=>{
 const nav=document.querySelector('body>nav'),links=nav.querySelector('.row')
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

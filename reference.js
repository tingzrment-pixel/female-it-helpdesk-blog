(()=>{
const get=s=>document.querySelector(s), input=get('input'), reset=get('#reset')
const topics=[...document.querySelectorAll('.topics button')]
const clean=s=>s.toLowerCase().replace(/\b(wi|kb)[\s‑–-]+(?=fi\b|\d)/g,'$1').replace(/[-‑–]/g,'').trim()
const guides=[...document.querySelectorAll('details')].map(el=>({el,key:clean(el.dataset.tags+' '+el.textContent)}))
const size=6, heading=get('.results h2')
let cat='0', page=1
function pager(){
 const bar=document.createElement('div')
 bar.className='guide-pages'
 bar.innerHTML='<button type="button" aria-label="Previous page">← Previous</button><span></span><button type="button" aria-label="Next page" class="solid">Next →</button>'
 bar.onclick=e=>{
  if(e.target.tagName!=='BUTTON')return
  page+=e.target===bar.firstElementChild?-1:1
  history.replaceState(null,'',location.pathname+location.search+(page>1&&!input.value&&cat==='0'?'#page-'+page:''))
  filter()
  heading.focus({preventScroll:true})
  heading.scrollIntoView({block:'start'})
 }
 return bar
}
heading.tabIndex=-1
const bar=pager()
guides.at(-1).el.after(bar)
function filter(){
 const words=clean(input.value).split(/\s+/)
 const matches=guides.filter(({el,key})=>(cat==='0'||cat===el.dataset.cat)&&words.every(w=>key.includes(w)))
 const count=matches.length
 const pages=Math.max(1,Math.ceil(count/size))
 page=Math.min(pages,Math.max(1,page))
 const start=(page-1)*size, visible=matches.slice(start,start+size)
 for(const guide of guides){
  guide.el.hidden=!visible.includes(guide)
  if(guide.el.hidden)guide.el.open=false
 }
 bar.hidden=count<=size
 bar.querySelector('span').textContent='Page '+page+' of '+pages
 bar.firstElementChild.hidden=page===1
 bar.lastElementChild.hidden=page===pages
 topics.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.cat===cat)))
 heading.textContent=count>size?'Guides '+(start+1)+'–'+(start+visible.length)+' of '+count:count+(count===1?' guide':' guides')
 get('#empty').hidden=!!count
 reset.hidden=!input.value&&cat==='0'
}
function update(){
 page=1
 if(location.hash)history.replaceState(null,'',location.pathname+location.search)
 filter()
}
input.oninput=update
input.addEventListener('keydown',event=>{
 if(event.key!=='Enter'||event.isComposing)return
 event.preventDefault()
 update()
 const results=get('h2')
 results.tabIndex=-1
 results.focus({preventScroll:true})
 results.scrollIntoView({block:'start'})
})
topics.forEach(b=>b.onclick=()=>{cat=b.dataset.cat;update()})
document.querySelectorAll('.quick button').forEach(b=>b.onclick=()=>{cat='0';input.value=b.textContent;update();input.focus()})
reset.onclick=()=>{cat='0';input.value='';update();input.focus()}
function openGuide(){
 const target=location.hash.match(/^#page-(\d+)$/)
 if(target){
  input.value='';cat='0';page=Number(target[1]);filter()
  heading.scrollIntoView()
  return
 }
 const found=guides.find(({el})=>'#'+el.id===location.hash)
 if(!found)return
 input.value='';cat='0';page=1+Math.floor(guides.indexOf(found)/size);filter()
 found.el.open=true
 found.el.querySelector('summary').focus({preventScroll:true})
 found.el.scrollIntoView()
}
window.addEventListener('hashchange',openGuide)
filter()
openGuide()
})()

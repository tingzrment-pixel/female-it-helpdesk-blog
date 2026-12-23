const allowedOrigins=new Set(['https://womeninitsupport.pages.dev','https://develop.womeninitsupport.pages.dev'])
const pages={'/active-directory-practice':'AD walkthrough','/helpdesk-ticket-practice':'Triage walkthrough','/dns-dhcp-troubleshooting':'DNS walkthrough','/':'Dashboard','/tools':'Tools','/lab':'VLab','/practice':'Practice','/ticketing':'Ticketing','/mission-vision':'Mission & Vision','/helpdesk':'Helpdesk','/learning':'Learning Path','/reference':'Reference','/entra':'Entra ID','/network':'Network Simulator','/powershell':'PowerShell','/exam-prep':'Exam Prep'}
const roles={desk:'IT helpdesk technician',network:'Network administrator',student:'IT student',career:'Career changer',manager:'IT manager',recruiter:'Recruiter',other:'Other'}
const sources=['Internal','Direct or unknown','LinkedIn','Facebook','Instagram','YouTube','TikTok','Google','Bing','ChatGPT','Reddit','Other sites']
const schema='CREATE TABLE IF NOT EXISTS totals(day TEXT, metric TEXT, label TEXT, n INTEGER NOT NULL, PRIMARY KEY(day,metric,label))'
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"}
const reply=(status,text=null)=>new Response(text,{status,headers})
let ready=false
async function init(db){
 if(!ready){await db.prepare(schema).run();ready=true}
}
async function report(request,db,ownerHash){
 console.log('WII analytics configuration', {
  secretPresent: ownerHash !== undefined && ownerHash !== null,
  secretType: typeof ownerHash,
  secretLength: typeof ownerHash === 'string' ? ownerHash.length : null,
  secretFormatValid: typeof ownerHash === 'string' && /^[a-f0-9]{64}$/.test(ownerHash),
  databasePresent: Boolean(db)
 })
 if(!ownerHash||!/^[a-f0-9]{64}$/.test(ownerHash))return reply(503,'Private report not configured.')
 const key=new URLSearchParams(await request.text()).get('access')
 if(!key||key.length!==64)return reply(403,'Private report. Use the owner launcher.')
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key))
 if(Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')!==ownerHash)return reply(403,'Access denied.')
 await init(db)
 const groups=await db.batch([7,30,90].map(days=>db.prepare("SELECT metric,label,sum(n) AS n FROM totals WHERE day>=date('now',?) GROUP BY metric,label ORDER BY n DESC,label").bind('-'+(days-1)+' days')))
 return new Response(render(groups),{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}})
}
export default {async fetch(request,env){
 const {pathname,origin:site}=new URL(request.url)
 if(!pathname.startsWith('/counts/'))return env.ASSETS.fetch(request)
 if(!allowedOrigins.has(site)||request.method!=='POST')return reply(403,'Private or unavailable.')
 if(Number(request.headers.get('content-length')||9999)>256)return reply(413)
 const db=env.AUDIENCE
 if(!db)return reply(503,'Storage unavailable.')
 try{
 if(pathname==='/counts/report')return await report(request,db,env.AUDIENCE_OWNER_HASH)
 if(request.headers.get('origin')!==site||request.headers.get('content-type')!=='application/json')return reply(403)
 let data
 try{data=await request.json()}catch{return reply(400)}
 if(!data||typeof data!=='object')return reply(400)
 const rows=[]
 if(pathname==='/counts/role'&&typeof data.role==='string'&&Object.hasOwn(roles,data.role)){
 rows.push(['role',roles[data.role]])
 }else if(pathname==='/counts/view'&&typeof data.page==='string'&&Object.hasOwn(pages,data.page)&&sources.includes(data.source)){
 const country=request.cf?.country
 rows.push(['page',pages[data.page]],['country',/^[A-Z]{2}$/.test(country)?country:'Unknown'])
 if(data.source!=='Internal')rows.push(['source',data.source])
 }else return reply(400)
 await init(db)
 await db.batch(rows.map(([metric,label])=>db.prepare("INSERT INTO totals VALUES(date('now'),?,?,1) ON CONFLICT(day,metric,label) DO UPDATE SET n=n+1").bind(metric,label)))
 return reply(204)
 }catch{return reply(503,'Report temporarily unavailable.')}
}}
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
function render(groups){
 const names=new Intl.DisplayNames(['en'],{type:'region'})
 const panels=groups.map(({results},i)=>{
 const rows=k=>results.filter(x=>x.metric===k)
 const sum=k=>rows(k).reduce((a,x)=>a+x.n,0)
 function chart(k,title,desc){
 const total=sum(k)
 return '<article><h2>'+title+'</h2><p>'+desc+'</p>'+ (rows(k).map(({label,n})=>{
 const share=n/total*100
 return '<div class="line"><span>'+esc(k==='country'&&label.length===2?names.of(label):label)+'</span><strong>'+n+' · '+share.toFixed(1)+'%</strong></div><div class="track"><div style="width:'+share+'%"></div></div>'
 }).join('')||'<p class="empty">No data for this period yet.</p>')+'</article>'
 }
 return '<section id="s'+i+'"><div class="tiles">'+[['source','Estimated visits'],['page','Page views'],['role','Survey answers']].map(([k,label])=>'<div>'+label+'<b>'+sum(k).toLocaleString('en')+'</b></div>').join('')+'</div><div class="grid">'+chart('role','Who answered','Share of voluntary responses. The sample may not represent all visitors.')+chart('source','Where visits started','External referrals and direct entries. Some apps hide the referrer.')+chart('country','Countries','Share of page views by approximate country.')+chart('page','Most viewed pages','Share of page loads, including repeat views.')+'</div></section>'
 }).join('')
 return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Audience · Women in IT</title>
 <style>body{margin:32px auto;width:min(92%,1060px);font:16px/1.45 system-ui;color:#1c3033;background:#faf8f4}h1{margin:6px 0;font-size:clamp(26px,4vw,40px)}small,a,strong{color:#0a6a5e}small{font-weight:700;letter-spacing:1px}h2{font-size:20px;margin:0}p{font-size:14px;color:#4b636a;margin:6px 0 18px}section{display:none}input{position:absolute;opacity:0}label{cursor:pointer;display:inline-block;background:#e3efea;padding:9px 15px;border-radius:10px;margin:0 3px 6px 0}input:focus-visible+label{outline:3px solid orange}input:checked+label{color:white;background:#106c61}#d0:checked~#s0,#d1:checked~#s1,#d2:checked~#s2{display:block}.grid,.tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:15px 0}.tiles{grid-template-columns:repeat(3,1fr)}article,.tiles div{padding:22px;background:white;border:1px solid #cfdfdb;border-radius:16px}.tiles div{background:#143e3c;color:white}b{display:block;font-size:30px;color:#a8ebd7}.line{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap}.track{background:#eaf3ef;margin:5px 0 14px}.track div{height:7px;background:#188377;border-radius:6px}.empty{padding:18px;background:#f4f8f6}@media(max-width:660px){.grid{grid-template-columns:1fr}.tiles div{padding:10px;font-size:13px}b{font-size:22px}}</style>
 <small>WOMEN IN IT · PRIVATE REPORT</small><h1>Website audience</h1><p>Updated ${new Date().toISOString().slice(0,16).replace('T',' ')} UTC · Periods include today. Reopen the private file to refresh.</p>
 <input type="radio" id="d0" name="days" checked><label for="d0">7 days</label><input type="radio" name="days" id="d1"><label for="d1">30 days</label><input type="radio" name="days" id="d2"><label for="d2">90 days</label>
 ${panels}<p>Visits count entries without an internal referrer, excluding reloads. One person can visit several times. These site counters start at deployment and may differ from Cloudflare due to filters, blocked scripts, automated traffic or testing. Survey totals are kept separately from traffic.</p>
 <a rel="noreferrer" href="https://dash.cloudflare.com/">Compare with Cloudflare Web Analytics ↗</a></html>`
}

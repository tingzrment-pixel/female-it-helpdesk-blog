// Account access gate. Firebase validates credentials; D1 stores only profiles and hashed sessions.
const SESSION='__Host-wii_session', TTL=3600;
const GUEST='__Host-wii_guest', GUEST_TTL=30*60, GUEST_MARKER_AGE=365*24*60*60;
const PUBLIC_FILES=new Set(['/favicon.ico','/wii.png','/wii-tab.png','/wii-spaced.svg','/apple-touch-icon.png','/dashboard.css','/home-carousel.css','/testing-disclaimer.css','/page-footer.css','/navigation.js','/auth.js','/auth.css','/guest-session.js','/profile-ui.js','/robots.txt','/dashboard-hero.webp','/roadmap.png']);
const publicHome=new Set(['/','/index.html','/welcome','/welcome.html']);
const accountPaths=new Set(['/account','/account.html']);
const authHeaders={'Cache-Control':'private, no-store, max-age=0','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','X-Robots-Tag':'noindex, nofollow'};
const json=(status,data,cookie)=>new Response(JSON.stringify(data),{status,headers:{...authHeaders,'Content-Type':'application/json; charset=utf-8',...(cookie?{'Set-Cookie':cookie}:{})}});
const now=()=>Math.floor(Date.now()/1000);
const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
const hash=async token=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)));
const cookie=(token,age)=>`${SESSION}=${token}; Path=/; Max-Age=${age}; Secure; HttpOnly; SameSite=Lax`;
function readCookie(req){const value=(req.headers.get('cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(SESSION+'='))?.slice(SESSION.length+1);return /^[a-f0-9]{64}$/.test(value||'')?value:null;}
// The guest credential is a separate, persistent browser marker. The token hash
// is valid for a fixed 30-minute window only; deleting an expired row never renews it.
function guestToken(req){const value=(req.headers.get('cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(GUEST+'='))?.slice(GUEST.length+1);return /^[a-f0-9]{64}$/.test(value||'')?value:null;}
const guestCookie=token=>GUEST+'='+token+'; Path=/; Max-Age='+GUEST_MARKER_AGE+'; Secure; HttpOnly; SameSite=Lax';
async function ensureGuestTable(db){await db.prepare('CREATE TABLE IF NOT EXISTS guest_sessions (token_hash TEXT PRIMARY KEY, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL)').run();}
async function guestSession(req,db){const token=guestToken(req);if(!token)return null;return db.prepare('SELECT expires_at FROM guest_sessions WHERE token_hash=? AND expires_at>?').bind(await hash(token),now()).first();}
async function endGuest(req,db){const token=guestToken(req);if(!token)return;await db.prepare('DELETE FROM guest_sessions WHERE token_hash=?').bind(await hash(token)).run();}
async function startGuest(req,db,data){
 if(await session(req,db))return json(409,{message:'You are already signed in.'});
 // A consumed browser marker cannot be reused, even after D1 removes expired rows.
 if(guestToken(req))return json(403,{message:'This browser has already used the guest trial. Sign in or create an account.',guestUsed:true});
 await ensureGuestTable(db);
 const token=hex(crypto.getRandomValues(new Uint8Array(32))),ts=now();
 await db.batch([
  db.prepare('DELETE FROM guest_sessions WHERE expires_at<=?').bind(ts),
  db.prepare('INSERT INTO guest_sessions(token_hash,created_at,expires_at) VALUES(?,?,?)').bind(await hash(token),ts,ts+GUEST_TTL)
 ]);
 return json(201,{message:'Guest session started.',next:safeNext(data.next),guestRemainingSeconds:GUEST_TTL},guestCookie(token));
}
async function session(req,db){const token=readCookie(req);if(!token)return null;return db.prepare('SELECT p.uid FROM auth_sessions s JOIN user_profiles p ON p.uid=s.uid WHERE s.token_hash=? AND s.expires_at>?').bind(await hash(token),now()).first();}
function safeNext(value){if(typeof value!=='string'||value.length>1000||!/^\/(?!\/)/.test(value)||/[\\\x00-\x20]/.test(value)||/%(?:2f|5c|00|0a|0d)/i.test(value))return '/';try{const u=new URL(value,'https://local.invalid');if(u.origin!=='https://local.invalid'||/^\/(?:auth(?:\/|$)|account(?:\.html)?(?:\/|$)|counts(?:\/|$)|welcome(?:\.html)?(?:\/|$))/.test(u.pathname))return '/';return u.pathname+u.search+u.hash;}catch{return '/';}}
// Store a single allowlisted learning screen, never arbitrary URLs or ticket data.
const resumeScreens=new Set(['/','/practice','/ticketing','/helpdesk','/learning','/mission-vision','/reference','/lab','/client-pc','/network','/virtualization','/tools','/entra','/active-directory-practice','/helpdesk-ticket-practice','/dns-dhcp-troubleshooting','/legacy-exercises','/exam-prep','/powershell']);
const resumeHashes={'/':/^#(?:dashboard|helpdesk-roadmap|practice-preview|top)$/,'/ticketing':/^#(?:dashboard|tickets|draft|knowledge-base|favorites)$/,'/learning':/^#(?:stage-[1-6]|module-(?:intro|hardware|software|os|network|infra|helpdesk|itsm|sla|security|troubleshooting|remote|cli|documentation|professional))$/,'/mission-vision':/^#(?:mission|vision)$/,'/lab':/^#(?:dc01|srv01|lin01)$/,'/reference':/^#(?:KB-[0-9]{3}|page-[1-9][0-9]?)$/,'/legacy-exercises':/^#stage-[1-4]$/,'/powershell':/^#task-[1-4]$/};
function resumeScreen(value){
 if(typeof value!=='string'||value.length>1000||safeNext(value)!==value)return null;
 const u=new URL(value,'https://local.invalid');
 const p=u.pathname.replace(/\/index\.html$/,'').replace(/\.html$/,'').replace(/\/$/,'')||'/';
 const route=p==='/index'?'/':p;
 if(!resumeScreens.has(route))return null;
 let query='';
 if(route==='/client-pc'){const os=u.searchParams.get('os');if(['windows','mac','linux'].includes(os))query='?os='+os;if(u.searchParams.get('mode')==='solo')query+=(query?'&':'?')+'mode=solo';}
 const fragment=resumeHashes[route]?.test(u.hash)?u.hash:'';
 return route+query+fragment;
}
const resumeTag=async req=>{const token=readCookie(req);return token?await hash('wii-resume:'+token):null;};
async function rememberScreen(db,uid,value){const screen=resumeScreen(value);if(!screen)return false;await db.prepare('INSERT INTO user_resume(uid,screen,updated_at) VALUES(?,?,?) ON CONFLICT(uid) DO UPDATE SET screen=excluded.screen,updated_at=excluded.updated_at').bind(uid,screen,now()).run();return true;}
async function rememberedScreen(db,uid){try{const row=await db.prepare('SELECT screen FROM user_resume WHERE uid=?').bind(uid).first();return resumeScreen(row?.screen)||'/';}catch{return '/';}}
function redirect(path){return new Response(null,{status:303,headers:{...authHeaders,Location:path}});}
async function asset(req,env,path){const target=path?new Request(new URL(path,req.url),{method:req.method,headers:req.headers}):req;const r=await env.ASSETS.fetch(target);const h=new Headers(r.headers);for(const [k,v] of Object.entries(authHeaders))h.set(k,v);return new Response(r.body,{status:r.status,statusText:r.statusText,headers:h});}
// Inject the countdown into every top-level guest HTML response, including pages
// that do not load the common navigation. Normal account HTML is untouched.
async function guestAsset(req,env,guest){
 const response=await asset(req,env);
 if(req.method!=='GET'||!response.ok||!/^text\/html(?:;|$)/i.test(response.headers.get('Content-Type')||''))return response;
 const remaining=Math.max(0,Math.min(GUEST_TTL,guest.expires_at-now()));
 return new HTMLRewriter().on('body',{element(element){element.setAttribute('data-home-auth','guest');element.prepend('<script defer src="/guest-session.js?v=1" data-guest-remaining="'+remaining+'"></script>',{html:true});}}).transform(response);
}
async function readJson(req,maxBytes=8192){if(req.headers.get('content-type')?.split(';')[0]!=='application/json')throw Error('input');const stream=req.body?.getReader();if(!stream)throw Error('input');let len=0;const chunks=[];try{while(true){const {done,value}=await stream.read();if(done)break;len+=value.length;if(len>maxBytes){await stream.cancel();throw Error('input');}chunks.push(value);}}finally{stream.releaseLock();}const bytes=new Uint8Array(len);let at=0;for(const c of chunks){bytes.set(c,at);at+=c.length;}const data=JSON.parse(new TextDecoder().decode(bytes));if(!data||typeof data!=='object'||Array.isArray(data))throw Error('input');return data;}
async function firebase(env,method,data){const r=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:'+method+'?key='+encodeURIComponent(env.WII_FIREBASE_API_KEY),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const payload=await r.json();if(!r.ok){const e=Error('firebase');e.code=String(payload.error?.message||'').split(' : ')[0];throw e;}return payload;}
function credentials(data){const email=typeof data.email==='string'?data.email.trim():'';const password=typeof data.password==='string'?data.password:'';if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||!password||password.length>128)throw Error('input');return {email,password};}
function profileText(value,max=100){if(typeof value!=='string')throw Error('input');const v=value.trim();if(!v||v.length>max||/[\x00-\x1f\x7f]/.test(v))throw Error('input');return v;}
function profile(data){if(data.consent!==true)throw Error('input');return [profileText(data.full_name),profileText(data.job_title),profileText(data.country)];}
function verifiedEmail(value){return typeof value==='string'&&value.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)?value.trim():'';}
function profileAvatar(value){if(value===''||value===null)return '';if(typeof value!=='string'||value.length>60000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value))throw Error('input');let decoded;try{decoded=atob(value.slice(23));}catch{throw Error('input');}if(decoded.length<4||decoded.charCodeAt(0)!==255||decoded.charCodeAt(1)!==216||decoded.charCodeAt(decoded.length-2)!==255||decoded.charCodeAt(decoded.length-1)!==217)throw Error('input');return value;}
async function ensureIdentity(db){await db.prepare("CREATE TABLE IF NOT EXISTS user_identity (uid TEXT PRIMARY KEY, full_name TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '', country_of_origin TEXT NOT NULL DEFAULT '', avatar TEXT NOT NULL DEFAULT '', updated_at INTEGER NOT NULL)").run();}
async function saveProfile(db,uid,data,email){const [name,job,country]=profile(data);await ensureIdentity(db);const ts=now();await db.batch([
 db.prepare('INSERT INTO user_profiles(uid,job_title,country,created_at) VALUES(?,?,?,?) ON CONFLICT(uid) DO NOTHING').bind(uid,job,country,ts),
 db.prepare("INSERT INTO user_identity(uid,full_name,email,country_of_origin,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(uid) DO UPDATE SET full_name=CASE WHEN user_identity.full_name='' THEN excluded.full_name ELSE user_identity.full_name END, email=excluded.email, country_of_origin=CASE WHEN user_identity.country_of_origin='' THEN excluded.country_of_origin ELSE user_identity.country_of_origin END,updated_at=excluded.updated_at").bind(uid,name,email,country,ts)
]);}
async function syncProfileEmail(db,uid,email){if(!email)return;await ensureIdentity(db);await db.prepare("INSERT INTO user_identity(uid,email,updated_at) VALUES(?,?,?) ON CONFLICT(uid) DO UPDATE SET email=excluded.email,updated_at=excluded.updated_at").bind(uid,email,now()).run();}
async function readProfile(db,uid,summary=false){await ensureIdentity(db);const row=await db.prepare("SELECT p.job_title,i.full_name,i.email,i.country_of_origin,i.avatar FROM user_profiles p LEFT JOIN user_identity i ON p.uid=i.uid WHERE p.uid=?").bind(uid).first();if(!row)return null;const info={full_name:row.full_name||'',job_title:row.job_title||'',avatar:row.avatar||''};return summary?info:{...info,email:row.email||'',country_of_origin:row.country_of_origin||''};}
async function editProfile(db,uid,data){const name=profileText(data.full_name),job=profileText(data.job_title),country=profileText(data.country_of_origin);const avatar=profileAvatar(data.avatar);await ensureIdentity(db);const ts=now();await db.batch([
 db.prepare('UPDATE user_profiles SET job_title=? WHERE uid=?').bind(job,uid),
 db.prepare("INSERT INTO user_identity(uid,full_name,country_of_origin,avatar,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(uid) DO UPDATE SET full_name=excluded.full_name,country_of_origin=excluded.country_of_origin,avatar=excluded.avatar,updated_at=excluded.updated_at").bind(uid,name,country,avatar,ts)
]);return readProfile(db,uid);}
async function verifyEmail(env,idToken,site){await firebase(env,'sendOobCode',{requestType:'VERIFY_EMAIL',idToken,continueUrl:site+'/account'});}
async function authApi(req,env,url){const db=env.WII_ACCOUNTS;const path=url.pathname;
 if(path==='/auth/ticket-settings-key'&&req.method==='GET'){const active=await session(req,db);if(!active)return json(401,{message:'Sign in required.'});return json(200,{key:await hash('wii-ticket-settings:'+active.uid)});}
 if((path==='/auth/profile'||path==='/auth/profile-summary')&&req.method==='GET'){const active=await session(req,db);if(!active)return json(401,{message:'Sign in required.'});const p=await readProfile(db,active.uid,path==='/auth/profile-summary');return p?json(200,{profile:p}):json(404,{message:'Profile not found.'});}
 if(path==='/auth/status'&&req.method==='GET'){
  const active=await session(req,db),used=!!guestToken(req);
  if(active)return json(200,{signedIn:true,resumeTag:await resumeTag(req),guestActive:false,guestAvailable:false,guestUsed:used});
  const guest=used?await guestSession(req,db):null;
  return json(200,{signedIn:false,guestActive:!!guest,guestUsed:used,guestAvailable:!used,guestRemainingSeconds:guest?Math.max(0,guest.expires_at-now()):0});
 }
 if(req.method!=='POST'||req.headers.get('origin')!==url.origin)return json(403,{message:'Request not allowed.'});
 let data;try{data=await readJson(req,path==='/auth/profile'?65536:8192);}catch{return json(400,{message:'Invalid request.'});}
 try{
  if(path==='/auth/guest/start')return await startGuest(req,db,data);
  if(path==='/auth/guest/end'){await endGuest(req,db);return json(200,{message:'Guest access ended.'});}
  if(path==='/auth/profile'){const active=await session(req,db);if(!active)return json(401,{message:'Sign in required.'});const p=await editProfile(db,active.uid,data);return p?json(200,{profile:p,message:'Profile saved.'}):json(404,{message:'Profile not found.'});}
  if(path==='/auth/ticket-feedback'){
   const active=await session(req,db);if(!active)return json(401,{message:'Sign in before sending feedback.'});
   const kind=typeof data.kind==='string'?data.kind:'';
   const subject=typeof data.subject==='string'?data.subject.trim():'';
   const message=typeof data.message==='string'?data.message.trim():'';
   if(!['feedback','complaint','bug'].includes(kind)||!subject||subject.length>100||!message||message.length>1500)return json(400,{message:'Choose a feedback type and enter a subject and message within the limits.'});
   const sender=await hash('wii-ticket-feedback:'+active.uid),id=crypto.randomUUID(),ts=now();
   // Private account database only; no public query endpoint. Pseudonymous rate-limit key.
   await db.prepare('CREATE TABLE IF NOT EXISTS ticket_feedback (id TEXT PRIMARY KEY, sender_hash TEXT NOT NULL, kind TEXT NOT NULL, subject TEXT NOT NULL, message TEXT NOT NULL, created_at INTEGER NOT NULL)').run();
   await db.prepare('CREATE INDEX IF NOT EXISTS ticket_feedback_sender_time ON ticket_feedback(sender_hash,created_at)').run();
   // One SQL statement ensures concurrent submissions obey the same daily cap.
   const result=await db.prepare('INSERT INTO ticket_feedback (id,sender_hash,kind,subject,message,created_at) SELECT ?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM ticket_feedback WHERE sender_hash=? AND created_at>?)<5').bind(id,sender,kind,subject,message,ts,sender,ts-86400).run();
   if(result.success!==true||result.meta?.changes!==1){if(result.success===true&&result.meta?.changes===0)return json(429,{message:'Daily feedback limit reached. Try again tomorrow.'});return json(503,{message:'Could not confirm delivery. Try again later.'});}
   return json(201,{message:'Your message was received.',reference:id});
  }
  if(path==='/auth/resume'){const active=await session(req,db);if(!active||data.resumeTag!==await resumeTag(req))return json(401,{message:'Sign in required.'});if(!await rememberScreen(db,active.uid,data.screen))return json(400,{message:'Screen not supported.'});return json(200,{saved:true});}
  if(path==='/auth/logout'){const old=readCookie(req);if(old)await db.prepare('DELETE FROM auth_sessions WHERE token_hash=?').bind(await hash(old)).run();await endGuest(req,db);return json(200,{message:'Signed out.'},cookie('',0));}
  if(path==='/auth/reset'){const email=typeof data.email==='string'?data.email.trim():'';if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)throw Error('input');try{await firebase(env,'sendOobCode',{requestType:'PASSWORD_RESET',email,continueUrl:url.origin+'/account'});}catch(e){if(!['EMAIL_NOT_FOUND','USER_NOT_FOUND'].includes(e.code))throw e;}return json(200,{message:'If the account exists, a password reset email has been requested.'});}
  if(!['/auth/signup','/auth/signin','/auth/resend'].includes(path))return json(404,{message:'Not found.'});
  const creds=credentials(data);
  if(path==='/auth/signup'){
   if(creds.password.length<12)throw Error('input');profile(data);await ensureIdentity(db);
   const result=await firebase(env,'signUp',{...creds,returnSecureToken:true});
   await saveProfile(db,result.localId,data,verifiedEmail(result.email)||creds.email);
   // Account and profile were created; failure to send mail must not imply that registration failed.
   try { await verifyEmail(env,result.idToken,url.origin); }
   catch { return json(201,{message:'Account created. The verification email could not be requested. Please resend it before signing in.',verificationRequested:false}); }
   return json(201,{message:'Account created. Check your inbox and verify your email before signing in.',verificationRequested:true});
  }
  const result=await firebase(env,'signInWithPassword',{...creds,returnSecureToken:true});
  const lookup=await firebase(env,'lookup',{idToken:result.idToken});const user=lookup.users?.[0];
  if(!user||user.localId!==result.localId||user.disabled)return json(401,{message:'Unable to sign in with those details.'});
  if(path==='/auth/resend'){if(!user.emailVerified)await verifyEmail(env,result.idToken,url.origin);return json(200,{message:'If verification is still needed, an email has been requested.'});}
  if(!user.emailVerified)return json(403,{code:'VERIFY_EMAIL',message:'Verify your email before signing in. You can request another verification email.'});
  if(!await db.prepare('SELECT uid FROM user_profiles WHERE uid=?').bind(user.localId).first()){
   if(data.consent!==true)return json(409,{code:'PROFILE_REQUIRED',message:'Complete your profile to continue.'});
   await saveProfile(db,user.localId,data,verifiedEmail(user.email)||verifiedEmail(result.email));
  }
  await syncProfileEmail(db,user.localId,verifiedEmail(user.email)||verifiedEmail(result.email));
  await db.prepare('DELETE FROM auth_sessions WHERE expires_at<=?').bind(now()).run();
  const old=readCookie(req);if(old)await db.prepare('DELETE FROM auth_sessions WHERE token_hash=?').bind(await hash(old)).run();
  const token=hex(crypto.getRandomValues(new Uint8Array(32)));const ts=now();
  const writes=[db.prepare('INSERT INTO auth_sessions(token_hash,uid,created_at,expires_at) VALUES(?,?,?,?)').bind(await hash(token),user.localId,ts,ts+TTL),db.prepare('UPDATE user_profiles SET last_sign_in=? WHERE uid=?').bind(ts,user.localId)];
  const marker=guestToken(req);if(marker)writes.push(db.prepare('DELETE FROM guest_sessions WHERE token_hash=?').bind(await hash(marker)));
  await db.batch(writes);
  return json(200,{message:'Signed in.',next:await rememberedScreen(db,user.localId)},cookie(token,TTL));
 }catch(e){if(e.message==='input')return json(400,{message:'Check your email, password and profile fields.'});if(['INVALID_LOGIN_CREDENTIALS','INVALID_PASSWORD','EMAIL_NOT_FOUND','USER_DISABLED','INVALID_EMAIL'].includes(e.code))return json(401,{message:'Unable to sign in with those details.'});if(e.code==='EMAIL_EXISTS')return json(409,{message:'Unable to create account. Try signing in or requesting a password reset.'});if(['TOO_MANY_ATTEMPTS_TRY_LATER','QUOTA_EXCEEDED'].includes(e.code))return json(429,{message:'Please wait before trying again.'});if(e.code==='WEAK_PASSWORD')return json(400,{message:'Choose a stronger password.'});return json(503,{message:'Account service temporarily unavailable. If you already registered, try signing in or resending verification.'});}
}
async function gate(req,env){const url=new URL(req.url),p=url.pathname;
 // Only explicitly listed public assets are accessible without a session. No extension wildcard.
 if(PUBLIC_FILES.has(p)&&['GET','HEAD'].includes(req.method))return asset(req,env);
 if(!env.WII_ACCOUNTS||!env.WII_FIREBASE_API_KEY)return json(503,{message:'Account access is temporarily unavailable.'});
 if(!['https://develop.womeninitsupport.pages.dev','https://womeninitsupport.pages.dev'].includes(url.origin))return json(403,{message:'Use the official Women in IT website address.'});
 if(p.startsWith('/auth/'))return authApi(req,env,url);
 if(!['GET','HEAD'].includes(req.method))return json(405,{message:'Method not allowed.'});
 if(/(?:^|\/)(?:\.|_|node_modules)(?:[^/]*)(?:\/|$)/.test(p))return json(404,{message:'Not found.'});
 if(accountPaths.has(p))return asset(req,env,'/account');
 const valid=await session(req,env.WII_ACCOUNTS);
 const used=!!guestToken(req),guest=!valid&&used?await guestSession(req,env.WII_ACCOUNTS):null;
 if(publicHome.has(p)){
  if(p!=='/')return redirect('/');
  if(valid)return asset(req,env);
  if(guest)return guestAsset(req,env,guest);
  if(used)return redirect('/account?guest=ended');
  return asset(req,env,'/welcome');
 }
 if(valid)return asset(req,env);
 if(guest)return guestAsset(req,env,guest);
 if(/\.(?:js|css|json|svg|png|jpg|webp|ico|woff2?|map)$/i.test(p))return json(401,{message:'Sign in required.'});
 return redirect('/account?'+(used?'guest=ended&':'')+'next='+encodeURIComponent(safeNext(p+url.search)));
}

const origin='https://womeninitsupport.pages.dev'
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
 if(!pathname.startsWith('/counts/')){try{return await gate(request,env)}catch{return json(503,{message:'Account service temporarily unavailable.'})}}
 if(site!==origin||request.method!=='POST')return reply(403,'Private or unavailable.')
 if(Number(request.headers.get('content-length')||9999)>256)return reply(413)
 const db=env.AUDIENCE
 if(!db)return reply(503,'Storage unavailable.')
 try{
 if(pathname==='/counts/report')return await report(request,db,env.AUDIENCE_OWNER_HASH)
 if(request.headers.get('origin')!==origin||request.headers.get('content-type')!=='application/json')return reply(403)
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

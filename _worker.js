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
 await logAdminActivity(db,'guest',ts);
 return json(201,{message:'Guest session started.',next:safeNext(data.next),guestRemainingSeconds:GUEST_TTL},guestCookie(token));
}
function isOwner(active,env){const uid=env.WII_ADMIN_UID;return !!active&&typeof uid==='string'&&uid.length>0&&uid.length<=128&&uid===uid.trim()&&active.uid===uid;}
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
// A fresh sign-in starts at Home. An explicit local destination (for example,
 // an expired session on a practice page) takes priority over old saved activity.
 function signInDestination(value,active,env){
  const next=safeNext(value);
  const route=new URL(next,'https://local.invalid').pathname;
  if(/^\/administration(?:\.html|\/)?$/.test(route)&&!isOwner(active,env))return '/';
  return next;
 }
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
  if(active)return json(200,{signedIn:true,isAdmin:isOwner(active,env),resumeTag:await resumeTag(req),guestActive:false,guestAvailable:false,guestUsed:used});
  const guest=used?await guestSession(req,db):null;
  return json(200,{signedIn:false,isAdmin:false,guestActive:!!guest,guestUsed:used,guestAvailable:!used,guestRemainingSeconds:guest?Math.max(0,guest.expires_at-now()):0});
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
  await logAdminActivity(db,'login',ts);
  return json(200,{message:'Signed in.',next:signInDestination(data.next,{uid:user.localId},env)},cookie(token,TTL));
 }catch(e){if(e.message==='input')return json(400,{message:'Check your email, password and profile fields.'});if(['INVALID_LOGIN_CREDENTIALS','INVALID_PASSWORD','EMAIL_NOT_FOUND','USER_DISABLED','INVALID_EMAIL'].includes(e.code))return json(401,{message:'Unable to sign in with those details.'});if(e.code==='EMAIL_EXISTS')return json(409,{message:'Unable to create account. Try signing in or requesting a password reset.'});if(['TOO_MANY_ATTEMPTS_TRY_LATER','QUOTA_EXCEEDED'].includes(e.code))return json(429,{message:'Please wait before trying again.'});if(e.code==='WEAK_PASSWORD')return json(400,{message:'Choose a stronger password.'});return json(503,{message:'Account service temporarily unavailable. If you already registered, try signing in or resending verification.'});}
}
async function gate(req,env){const url=new URL(req.url),p=url.pathname;
 // Only explicitly listed public assets are accessible without a session. No extension wildcard.
 if(PUBLIC_FILES.has(p)&&['GET','HEAD'].includes(req.method))return asset(req,env);
 if(!env.WII_ACCOUNTS||!env.WII_FIREBASE_API_KEY)return json(503,{message:'Account access is temporarily unavailable.'});
 if(!['https://develop.womeninitsupport.pages.dev','https://womeninitsupport.pages.dev'].includes(url.origin))return json(403,{message:'Use the official Women in IT website address.'});
 if(p==='/administration'||p==='/administration/'||p==='/administration.html')return adminDashboard(req,env,url);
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
 return redirect('/administration')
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
// One private dashboard, generated server-side. No personal data in static assets.
// WII_ADMIN_UID must be the owner's verified Firebase UID, configured server-side.
const ADMIN_VIEWS=['overview','audience','users','logins','guests','demographics','tools','feedback','reports','settings'];
const ADMIN_LABELS=['Overview','Audience Analytics','Registered Users','Login Activity','Guest Access','Demographics','Tool Usage','Feedback','Reports','Settings'];
const adminHeaders={...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"};
const adminHTML=(html,status=200)=>new Response(html,{status,headers:adminHeaders});
const adminDay=ts=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(ts*1000)).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day;};
const adminDate=ts=>ts?new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',dateStyle:'medium',timeStyle:'short'}).format(new Date(ts*1000)):'—';
const adminNum=n=>n==null?'—':Number(n).toLocaleString('en-CA');
async function logAdminActivity(db,kind,ts){
 // Best-effort aggregate counters only, never retain identity, addresses or session tokens.
 try{
  await db.prepare('CREATE TABLE IF NOT EXISTS admin_activity_daily (day TEXT NOT NULL, kind TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY(day,kind))').run();
  await db.prepare('INSERT INTO admin_activity_daily(day,kind,n) VALUES(?,?,1) ON CONFLICT(day,kind) DO UPDATE SET n=n+1').bind(adminDay(ts),kind).run();
 }catch{/* A reporting failure must not stop registration, sign-in or the guest trial. */}
}
const adminRows=async(db,query,...args)=>(await db.prepare(query).bind(...args).all()).results||[];
const adminTableExists=async(db,name)=>!!(await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").bind(name).first());
const adminCount=async(db,query,...args)=>Number((await db.prepare(query).bind(...args).first())?.n||0);
function adminLink(view,days,page=0){return '/administration?view='+view+'&amp;days='+days+(page?'&amp;page='+page:'');}
function adminTile(label,value,detail=''){return '<div class="metric"><div>'+esc(label)+'</div><strong>'+esc(adminNum(value))+'</strong>'+(detail?'<small>'+esc(detail)+'</small>':'')+'</div>';}
function adminTable(labels,rows,empty='No records yet.'){
 return '<div class="table-scroll"><table><thead><tr>'+labels.map(x=>'<th scope="col">'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+(rows.length?rows.map(row=>'<tr>'+row.map(x=>'<td>'+esc(x??'—')+'</td>').join('')+'</tr>').join(''):'<tr><td colspan="'+labels.length+'">'+esc(empty)+'</td></tr>')+'</tbody></table></div>';
}
function adminBars(rows,empty='No data for this period.'){
 const max=Math.max(1,...rows.map(r=>Number(r.n)));
 return rows.length?rows.map(r=>'<div class="bar-label"><span>'+esc(r.label)+'</span><b>'+adminNum(r.n)+'</b></div><div class="track"><i style="width:'+Math.min(100,Math.max(0,Number(r.n)/max*100))+'%"></i></div>').join(''):'<p class="muted">'+esc(empty)+'</p>';
}
function adminChart(raw,days){
 const byDay=new Map(raw.map(r=>[r.day,Number(r.n)]));
 const end=new Date();end.setUTCHours(0,0,0,0);
 const data=Array.from({length:days},(_,i)=>{const d=new Date(end);d.setUTCDate(d.getUTCDate()-(days-1-i));const day=d.toISOString().slice(0,10);return {day,n:byDay.get(day)||0};});
 if(!raw.length)return '<p class="muted">No recorded page views in this period.</p>';
 const max=Math.max(1,...data.map(x=>x.n)),w=760,h=200;
 const coords=data.map((x,i)=>[38+i*(w-58)/Math.max(1,days-1),h-23-x.n/max*(h-42)]);
 const points=coords.map(p=>p.map(x=>x.toFixed(1)).join(',')).join(' ');
 return '<svg class="traffic" role="img" aria-label="Daily recorded page views, '+days+' days" viewBox="0 0 '+w+' '+h+'">'+[0,.25,.5,.75,1].map(i=>'<line x1="38" x2="740" y1="'+(h-23-i*(h-42))+'" y2="'+(h-23-i*(h-42))+'" stroke="#d6e6df"/><text x="2" y="'+(h-19-i*(h-42))+'">'+Math.round(max*i)+'</text>').join('')+'<polygon points="38,177 '+points+' 740,177" fill="#cfeadf"/><polyline points="'+points+'" fill="none" stroke="#2d8d79" stroke-width="3" stroke-linejoin="round"/></svg><div class="chart-label"><span>'+data[0].day+'</span><span>'+data.at(-1).day+'</span></div>';
}
function adminPanel(title,content,desc=''){return '<section><h2>'+esc(title)+'</h2>'+(desc?'<p class="muted">'+esc(desc)+'</p>':'')+content+'</section>';}
const ADMIN_ICONS=['▦','▥','♙','↪','◷','◎','▣','▤','⇩','⚙'];
function adminLayout(view,days,body){
 const nav=ADMIN_VIEWS.map((v,i)=>'<a href="'+adminLink(v,days)+'"'+(view===v?' aria-current="page"':'')+'><span aria-hidden="true">'+ADMIN_ICONS[i]+'</span>'+ADMIN_LABELS[i]+'</a>').join('');
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>WII Administration Dashboard</title><style>'+
 '*{box-sizing:border-box}body{margin:0;background:#f1f7f4;color:#153e38;font:15px/1.45 system-ui,-apple-system,Segoe UI,sans-serif}header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:15px 24px;background:#fff;border-bottom:1px solid #cbded5}header strong{font-size:19px}header small{display:block;color:#48736a}.admin-top-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.owner{background:#d9eee5;padding:7px 12px;border-radius:24px;color:#16574c;font-size:13px;font-weight:600}.shell{display:grid;grid-template-columns:250px minmax(0,1fr);gap:16px;max-width:1500px;margin:auto;padding:20px;align-items:stretch}nav{background:#153c37;color:#fff;border-radius:12px;padding:15px;display:flex;flex-direction:column;gap:8px}nav a{color:#f8fffc;text-decoration:none;padding:12px 10px;border-radius:7px;display:flex;gap:12px;align-items:center;font-weight:500}nav a span{width:19px;text-align:center;color:#b4e5d6;font-size:20px;line-height:1}nav a:hover,nav a[aria-current]{background:#307d70}main{min-width:0;display:flex;flex-direction:column;gap:14px}h1{font-size:26px;line-height:1.2;margin:4px 0}h2{font-size:19px;margin:0 0 12px}p{margin:5px 0 12px}.top{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}.periods{display:flex;gap:5px;flex-wrap:wrap}.periods a,.action{border:1px solid #a7cfc1;text-decoration:none;color:#1d6459;border-radius:6px;padding:7px 10px;background:#fff;font-weight:600}.periods [aria-current]{background:#2e796b;color:white}.metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.metric{background:#dcefe6;border-radius:10px;padding:14px 16px;color:#285e54;min-height:98px}.metric strong{display:block;color:#153e38;font-size:34px;line-height:1.3;margin:10px 0 0}.metric small{font-size:12px;display:block}section{background:white;border:1px solid #c3dcd1;border-radius:10px;padding:18px;min-width:0}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.muted,footer{color:#56756e;font-size:13px}.traffic{width:100%;max-height:275px;display:block}.traffic text{font-size:11px;fill:#52786d}.chart-label,.bar-label{display:flex;justify-content:space-between;gap:12px;font-size:13px}.track{height:8px;background:#e5f0eb;border-radius:10px;margin:5px 0 13px;overflow:hidden}.track i{height:100%;display:block;background:#3b9380;border-radius:10px}.table-scroll{overflow:auto}table{width:100%;border-collapse:collapse;text-align:left;font-size:13px}th,td{padding:10px;border-bottom:1px solid #e1ebe5;vertical-align:top;overflow-wrap:anywhere;white-space:pre-wrap}th{background:#e9f4ef;font-weight:600}a{color:#166b60}a:focus-visible{outline:3px solid #edaf6b;outline-offset:2px}.pagination{display:flex;gap:12px;align-items:center;margin-top:12px}footer{text-align:center;padding:10px 20px 18px}.alert{border:1px solid #c2dbd1;background:#fff;padding:12px;border-radius:8px}@media(max-width:850px){.shell{grid-template-columns:180px minmax(0,1fr);padding:12px;gap:12px}.grid{grid-template-columns:1fr}nav{padding:8px}nav a{font-size:13px;padding:9px 6px}}@media(max-width:560px){header{padding:12px}.shell{grid-template-columns:1fr}nav{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3px}nav a{padding:7px 5px}.metric{padding:10px}.metric strong{font-size:27px}section{padding:12px}h1{font-size:23px}}'+
 '</style></head><body><header><div><strong>WII Administration Dashboard</strong><small>Women In IT · Owner workspace</small></div><div class="admin-top-actions"><a class="action" href="/">Back to website</a><span class="owner">Private · Owner access</span></div></header><div class="shell"><nav aria-label="Administration">'+nav+'</nav><main><div class="top"><h1>'+esc(view==='overview'?'Website Overview':ADMIN_LABELS[ADMIN_VIEWS.indexOf(view)])+'</h1><div class="periods">'+[7,30,90].map(d=>'<a href="'+adminLink(view,d)+'"'+(days===d?' aria-current="true"':'')+'>'+d+' days</a>').join('')+'</div></div>'+body+'</main></div><footer>© 2026 Women In IT. All rights reserved. - Created by Julieper Maquiso</footer></body></html>';
}
async function adminDashboard(req,env,url){
 if(!['GET','HEAD'].includes(req.method))return json(405,{message:'Method not allowed.'});
 const uid=typeof env.WII_ADMIN_UID==='string'?env.WII_ADMIN_UID:'';
 if(!uid||uid.length>128||uid!==uid.trim())return json(503,{message:'Administration is not configured.'});
 const db=env.WII_ACCOUNTS,active=await session(req,db);
 if(!active)return redirect('/account?next=%2Fadministration');
 if(!isOwner(active,env))return json(403,{message:'Access restricted to the website owner.'});
 if(req.method==='HEAD')return new Response(null,{headers:adminHeaders});
 const view=ADMIN_VIEWS.includes(url.searchParams.get('view'))?url.searchParams.get('view'):'overview';
 const days=[7,30,90].includes(Number(url.searchParams.get('days')))?Number(url.searchParams.get('days')):7;
 const page=Math.min(100000,Math.max(0,Math.floor(Number(url.searchParams.get('page'))||0)));
 const today=adminDay(now()),midnight=(t=>{let lo=t-36*3600,hi=t;while(lo<hi){const m=Math.floor((lo+hi)/2);if(adminDay(m)<today)lo=m+1;else hi=m;}return lo;})(now());
 const periodStartDay=new Date(Date.parse(today+'T00:00:00Z')-(days-1)*86400000).toISOString().slice(0,10);
 const registered=await adminCount(db,'SELECT count(*) n FROM user_profiles');
 const newAccounts=await adminCount(db,'SELECT count(*) n FROM user_profiles WHERE created_at>=?',now()-days*86400);
 const todayAccounts=await adminCount(db,'SELECT count(*) n FROM user_profiles WHERE last_sign_in>=?',midnight);
 const activeGuests=await adminTableExists(db,'guest_sessions')?await adminCount(db,'SELECT count(*) n FROM guest_sessions WHERE expires_at>?',now()):0;
 const activity=await adminTableExists(db,'admin_activity_daily')?await adminRows(db,'SELECT day,kind,n FROM admin_activity_daily WHERE day>=? ORDER BY day DESC',periodStartDay):[];
 const activityTotal=k=>activity.filter(r=>r.kind===k).reduce((n,r)=>n+Number(r.n),0);
 const firstActivity=await adminTableExists(db,'admin_activity_daily')?(await db.prepare('SELECT min(day) AS day FROM admin_activity_daily').first())?.day:null;
 const eventToday=activity.find(r=>r.day===today&&r.kind==='login')?.n??(firstActivity&&firstActivity<today?0:null);
 const audience=env.AUDIENCE;let groups=[],traffic=[],audienceAvailable=false;
 if(audience){try{await init(audience);groups=await adminRows(audience,"SELECT metric,label,sum(n) n FROM totals WHERE day>=date('now',?) GROUP BY metric,label ORDER BY n DESC,label",'-'+(days-1)+' days');traffic=await adminRows(audience,"SELECT day,sum(n) n FROM totals WHERE metric='page' AND day>=date('now',?) GROUP BY day ORDER BY day",'-'+(days-1)+' days');audienceAvailable=true;}catch{/* Display unavailable, never fake zeros. */}}
 const rows=k=>groups.filter(r=>r.metric===k),sum=k=>audienceAvailable?rows(k).reduce((n,r)=>n+Number(r.n),0):null;
 const missing=audienceAvailable?'':'<p class="alert">Audience database unavailable. Existing traffic data could not be loaded.</p>';
 const identity=await adminTableExists(db,'user_identity');
 const pager=(total)=>'<div class="pagination">'+(page?'<a class="action" href="'+adminLink(view,days,page-1)+'">Previous</a>':'')+'<span>Page '+(page+1)+'</span>'+(total>(page+1)*100?'<a class="action" href="'+adminLink(view,days,page+1)+'">Next</a>':'')+'</div>';
 const src=adminPanel('Traffic sources',adminBars(rows('source')),'Entries from external or unknown referrers; not unique visitors.');
 const rolesPanel=adminPanel('Audience survey',adminBars(rows('role')),'Voluntary anonymous answers.');
 const chart=adminPanel('Website traffic',adminChart(traffic,days),'Recorded page views · UTC dates.');
 const coverage=firstActivity?'Event counters began recording on '+firstActivity+' (Toronto time); older login and guest events cannot be recovered.':'No new activity events have been recorded since this feature was enabled. Older events cannot be recovered.';
 const profileJoin=identity?" LEFT JOIN user_identity i ON p.uid=i.uid":'';
 let body='';
 if(view==='overview')body='<div class="metrics">'+adminTile('Unique visitors',null,'Not measured by existing site counters')+adminTile('Registered users',registered,'Saved website profiles')+adminTile("Today's logins",eventToday,'Recorded successful sign-in events')+adminTile('Guest sessions',activeGuests,'Currently active')+'</div>'+missing+chart+'<div class="grid">'+adminPanel('Recent activity',adminTable(['Measure','Count'],[['New profiles · rolling '+days+' days',adminNum(newAccounts)],['Distinct accounts signed in today',adminNum(todayAccounts)],['Page views · selected period',adminNum(sum('page'))],['Guest starts · recorded period',firstActivity?adminNum(activityTotal('guest')):'—']]))+src+'</div><p class="muted">'+esc(coverage)+'</p>';
 if(view==='audience')body=missing+'<div class="metrics">'+adminTile('Estimated visits',sum('source'),'Entries, not unique people')+adminTile('Page views',sum('page'))+adminTile('Survey responses',sum('role'))+adminTile('Unique visitors',null,'Not measured')+'</div>'+chart+'<div class="grid">'+src+rolesPanel+'</div>';
 if(view==='users'){
  const data=await adminRows(db,'SELECT '+(identity?"i.full_name,i.email,COALESCE(NULLIF(i.country_of_origin,\'\'),p.country) country":"\'\' full_name,\'\' email,p.country")+',p.job_title,p.created_at,p.last_sign_in FROM user_profiles p'+profileJoin+' ORDER BY p.created_at DESC,p.uid LIMIT 100 OFFSET ?',page*100);
  body='<div class="metrics">'+adminTile('Registered profiles',registered)+adminTile('New profiles',newAccounts,'Rolling '+days+' days')+'</div>'+adminPanel('Registered users',adminTable(['Name','Email','Job title','Country','Registered','Latest sign-in'],data.map(r=>[r.full_name||'—',r.email||'—',r.job_title,r.country,adminDate(r.created_at),adminDate(r.last_sign_in)]))+pager(registered),'Stored website profiles, including users who have not completed email verification. Dates in Toronto time. Firebase-only accounts may not appear.');
 }
 if(view==='logins')body='<div class="metrics">'+adminTile('Accounts signed in today',todayAccounts,'Distinct saved profiles')+adminTile('Recorded login events',firstActivity?activityTotal('login'):null,'Selected period; not historical')+'</div>'+adminPanel('Daily login activity',adminTable(['Toronto date','Successful sign-ins'],activity.filter(r=>r.kind==='login').map(r=>[r.day,r.n])),coverage);
 if(view==='guests')body='<div class="metrics">'+adminTile('Active guest sessions',activeGuests)+adminTile('Recorded guest starts',firstActivity?activityTotal('guest'):null,'Selected period')+'</div>'+adminPanel('Guest starts',adminTable(['Toronto date','Sessions started'],activity.filter(r=>r.kind==='guest').map(r=>[r.day,r.n])),coverage+' Guest access remains limited to 30 minutes.');
 if(view==='demographics'){
  const countries=await adminRows(db,'SELECT '+(identity?"COALESCE(NULLIF(i.country_of_origin,\'\'),NULLIF(p.country,\'\'),\'Not provided\')":"COALESCE(NULLIF(p.country,\'\'),\'Not provided\')")+' label,count(*) n FROM user_profiles p'+profileJoin+' GROUP BY 1 ORDER BY n DESC LIMIT 100');
  body='<div class="grid">'+adminPanel('Registered country of origin',adminBars(countries),'Self-reported profile information.')+adminPanel('Visitor geography',adminBars(rows('country')),'Approximate country of recorded page views.')+'</div>'+rolesPanel+missing;
 }
 if(view==='tools')body=missing+adminPanel('Most viewed pages',adminBars(rows('page')),'Page loads from the existing analytics system, not completed exercises or time spent.');
 if(view==='feedback'){
  const has=await adminTableExists(db,'ticket_feedback'),total=has?await adminCount(db,'SELECT count(*) n FROM ticket_feedback'):0;
  const data=has?await adminRows(db,'SELECT kind,subject,message,created_at FROM ticket_feedback ORDER BY created_at DESC LIMIT 100 OFFSET ?',page*100):[];
  body=adminPanel('Help Center feedback',adminTable(['Type','Subject','Message','Received'],data.map(r=>[r.kind,r.subject,r.message,adminDate(r.created_at)]))+pager(total),'Read-only · '+total+' messages. Sender identifiers are not displayed.');
 }
 if(view==='reports')body=adminPanel('Download summary','<p>Download aggregate audience, profile and recorded activity statistics. No names, emails or session tokens are included.</p><a class="action" href="/administration?view=reports&amp;days='+days+'&amp;download=1">Download CSV report</a>')+missing;
 if(view==='settings')body=adminPanel('Access & data',adminTable(['Setting','Status'],[['Owner authorization','Verified website session matched to configured Firebase UID'],['Audience database',audienceAvailable?'Connected':'Unavailable'],['Profile database','Connected'],['Reporting timezone','Toronto for login and guest dates; UTC for existing audience counts'],['Access','Read-only'],['Event coverage',coverage]]));
 if(view==='reports'&&url.searchParams.get('download')==='1'){
  const records=[['Metric','Value'],['Period (days)',days],['Saved profiles',registered],['New profiles (rolling period)',newAccounts],['Distinct accounts signed in today',todayAccounts],['Active guests',activeGuests],['Recorded login events',firstActivity?activityTotal('login'):'Unavailable'],['Recorded guest starts',firstActivity?activityTotal('guest'):'Unavailable'],['Estimated visits',sum('source')??'Unavailable'],['Page views',sum('page')??'Unavailable'],['Unique visitors','Not measured']];
  return new Response(records.map(r=>r.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n'),{headers:{...headers,'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="WII-Administration-Report.csv"'}});
 }
 return adminHTML(adminLayout(view,days,body));
}

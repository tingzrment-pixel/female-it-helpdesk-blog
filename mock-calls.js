(function(){
'use strict';
const M=window.WIIMock,$=id=>document.getElementById(id),C='wii.mock.custom.v1',H='wii.mock.history.v1';
let custom=M.readList(localStorage,C),history=M.readList(localStorage,H),selected=M.scenarios[0],filter='All',page='practice',call=null,held=false,muted=false,recording=null,pendingMic=false,noise=null,urls=[],previewUrl=null,utterance=null,speechTimer=null,voices=[],callerFileUrl=null,previewPlaying=false,audioRun=0;
const status=t=>$('status').textContent=t, el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const active=()=>!!call&&!call.ended;
// Personal avatar is separate from the fictional caller. Registered users use the existing account profile.
let myPhoto='',avatarDraft='',avatarProfile=null,avatarReady=false,avatarGuest=false,avatarBusy=false,avatarRevision=0;
const portraitCatalog=M.avatars||{};
function initials(name){return String(name||'Me').trim().split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0].toUpperCase()).join('')||'ME';}
function safePhoto(value){return typeof value==='string'&&value.length<=60000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value)?value:'';}
function showAvatar(node,photo,name){node.replaceChildren();const src=safePhoto(photo);if(src){const image=el('img');image.src=src;image.alt='';image.addEventListener('error',()=>{node.replaceChildren();node.textContent=initials(name);});node.append(image);}else node.textContent=initials(name);}
function avatarName(){return avatarProfile?.full_name||'Me';}
function syncMyAvatar(){showAvatar($('my-avatar'),myPhoto,avatarName());$('my-avatar-name').textContent=avatarProfile?.full_name||'My avatar';}
async function loadMyAvatar(){
 try{const r=await fetch('/auth/profile',{credentials:'same-origin',cache:'no-store'});if(r.status===401){avatarGuest=true;avatarReady=true;return;}if(!r.ok)throw Error('Could not load your account.');const data=await r.json();if(!data.profile)throw Error('Profile unavailable.');avatarProfile=data.profile;myPhoto=safePhoto(data.profile.avatar);avatarReady=true;syncMyAvatar();if(page==='personal')showAvatar($('caller-avatar'),myPhoto,avatarName());}
 catch{avatarReady=true;avatarGuest=false;}
}
function renderAvatarGallery(){const gallery=$('avatar-gallery');gallery.replaceChildren();for(const [key,item] of Object.entries(portraitCatalog)){const choice=el('button',undefined,'avatar-choice');choice.type='button';choice.setAttribute('aria-label','Choose sample '+item.name);choice.setAttribute('aria-pressed',String(avatarDraft===item.photo));const thumb=el('span',undefined,'avatar');showAvatar(thumb,item.photo,item.name);choice.append(thumb,el('small',item.name));choice.onclick=()=>{avatarRevision++;avatarDraft=item.photo;renderAvatarDraft();$('avatar-save').disabled=false;$('avatar-message').textContent='';};gallery.append(choice);}}
function renderAvatarDraft(){showAvatar($('avatar-preview'),avatarDraft,avatarName());$('avatar-preview-name').textContent=avatarProfile?.full_name||'My avatar';renderAvatarGallery();}
function avatarInfo(){return avatarGuest?'Guest avatars are temporary for this page. Sign in to save them to My Account.':avatarProfile?'Changes are saved to My Account and used in your WII profile.':'Account unavailable. Sign in or open My Account before saving.';}
$('edit-avatar').onclick=()=>{if(avatarBusy)return;avatarRevision++;avatarDraft=myPhoto;renderAvatarDraft();$('avatar-message').textContent='';$('avatar-save-info').textContent=avatarReady?avatarInfo():'Checking account availability…';$('avatar-save').disabled=!avatarReady;$('avatar-dialog').showModal();};
$('avatar-close').onclick=()=>{if(!avatarBusy){avatarRevision++;$('avatar-dialog').close();}};
$('avatar-dialog').addEventListener('cancel',e=>{if(avatarBusy)e.preventDefault();else avatarRevision++;});
$('avatar-reset').onclick=()=>{avatarRevision++;avatarDraft='';renderAvatarDraft();$('avatar-save').disabled=false;$('avatar-message').textContent='';};
async function prepareAvatar(file){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024)throw Error('Choose a JPG, PNG or WebP file under 8 MB.');
 const image=await createImageBitmap(file);try{if(!image.width||!image.height)throw Error('Invalid image.');const canvas=document.createElement('canvas');canvas.width=canvas.height=192;const side=Math.min(image.width,image.height);const context=canvas.getContext('2d');context.fillStyle='#ffffff';context.fillRect(0,0,192,192);context.drawImage(image,(image.width-side)/2,(image.height-side)/2,side,side,0,0,192,192);for(const quality of [.85,.7,.5]){const result=safePhoto(canvas.toDataURL('image/jpeg',quality));if(result)return result;}throw Error('Could not compress this picture.');}finally{image.close();}
}
$('avatar-upload').onchange=async()=>{const file=$('avatar-upload').files?.[0];if(!file)return;const revision=++avatarRevision;$('avatar-save').disabled=true;$('avatar-message').textContent='Preparing image…';try{const photo=await prepareAvatar(file);if(revision!==avatarRevision)return;avatarDraft=photo;renderAvatarDraft();$('avatar-message').textContent='Picture ready. Save to apply.';}catch(e){if(revision===avatarRevision)$('avatar-message').textContent=e.message||'Could not read this image.';}finally{if(revision===avatarRevision)$('avatar-save').disabled=false;$('avatar-upload').value='';}};
$('avatar-save').onclick=async()=>{
 if(avatarBusy||!avatarReady||$('avatar-save').disabled)return;avatarRevision++;const photo=avatarDraft;avatarBusy=true;$('avatar-save').disabled=true;$('avatar-close').disabled=true;
 try{if(avatarGuest){myPhoto=photo;}else{if(!avatarProfile)throw Error('Account unavailable. Sign in or open My Account.');
 const current=await fetch('/auth/profile',{credentials:'same-origin',cache:'no-store'});if(!current.ok)throw Error('Sign in again to save your avatar.');const {profile:p}=await current.json();
 if(!p?.full_name||!p?.job_title||!p?.country_of_origin)throw Error('Complete your name, job title and country in My Account first.');
 if(p.email!==avatarProfile.email)throw Error('The signed-in account changed. Refresh before saving.');
 const result=await fetch('/auth/profile',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({full_name:p.full_name,job_title:p.job_title,country_of_origin:p.country_of_origin,avatar:photo})});if(!result.ok)throw Error('Avatar could not be saved. Try again.');const data=await result.json();avatarProfile=data.profile;myPhoto=safePhoto(data.profile?.avatar);}
 syncMyAvatar();if(page==='personal')showAvatar($('caller-avatar'),myPhoto,avatarName());$('avatar-dialog').close();
 }catch(e){$('avatar-message').textContent=e.message;}finally{avatarBusy=false;$('avatar-save').disabled=false;$('avatar-close').disabled=false;}
};
function fillTools(id){Object.entries(M.tools).forEach(([key,v])=>{let o=el('option',v[0]);o.value=key;$(id).append(o);});}fillTools('custom-tool');
function toolUrl(tool){return ({ticketing:'/ticketing#tickets',server:'/lab',virtual:'/virtualization',workstation:'/client-pc?os=windows',network:'/network'})[tool]||'/lab';}
function openExternal(url){window.open(url,'_blank','noopener,noreferrer');}
$('open-ticket').onclick=()=>openExternal(toolUrl('ticketing'));
let kbMode='local',kbSerial=0,kbArticles=null;
function kbAllowed(){return page==='personal'||$('assistance').value!=='exam';}
function kbVisibility(){
 const allow=kbAllowed();$('kb-guided').hidden=!allow;$('kb-exam').hidden=allow;
 if(!allow){kbSerial++;$('kb-results').hidden=true;}
 $('kb-recommendation').hidden=!$('kb-results').hidden||(page==='practice'&&!$('hints').checked);
}
function kbSource(mode){
 kbSerial++;kbMode=mode;const web=mode==='web';
 $('kb-local').setAttribute('aria-pressed',String(!web));$('kb-web').setAttribute('aria-pressed',String(web));
 $('kb-local-pane').hidden=web;$('kb-web-pane').hidden=!web;$('kb-results').hidden=true;
 $('kb-status').textContent='';kbVisibility();
}
function updateKnowledge(s){
 const g=M.guideFor(s);$('kb-query').value=g.query;$('kb-rec-title').textContent=g.title;
 $('kb-rec-label').textContent=s&&M.scenarios.some(x=>x.id===s.id)?'Recommended for this scenario':'General troubleshooting guide';
 $('kb-rec-link').href='/reference#'+g.id;
 $('kb-steps').replaceChildren(...g.steps.map(t=>el('li',t)));
 const related=$('kb-secondary');related.replaceChildren();
 if(g.related){const a=el('a','Related guide · '+g.related+' ↗');a.href='/reference#'+g.related;a.target='_blank';a.rel='noopener noreferrer';related.append(a);}
 kbSource('local');
}
async function loadKb(){
 if(kbArticles)return kbArticles;
 const r=await fetch('/reference',{credentials:'same-origin'});
 if(!r.ok)throw Error('Knowledge Base is unavailable.');
 const doc=new DOMParser().parseFromString(await r.text(),'text/html');
 const entries=[...doc.querySelectorAll('details[id]')].filter(n=>/^KB-\d+$/.test(n.id)).map(n=>{
  const summary=n.querySelector('summary')?.textContent||n.id;
  const category=n.querySelector('summary strong')?.textContent||'';
  return {id:n.id,title:summary.replace(category,'').trim()||n.id,tags:n.dataset.tags||'',body:n.querySelector('.steps')?.textContent||''};
 });
 if(!entries.length)throw Error('No guides found. Sign in or open the main Knowledge Base.');
 kbArticles=entries;return entries;
}
async function searchKb(){
 if(!kbAllowed())return;
 const q=$('kb-query').value.trim();if(!q){$('kb-status').textContent='Enter a troubleshooting topic.';return;}
 if(kbMode==='web'){research('web');return;}
 const token=++kbSerial;$('kb-results').hidden=false;$('kb-recommendation').hidden=true;$('kb-result-list').replaceChildren();$('kb-result-status').textContent='Searching the WII Knowledge Base…';
 try{
  const entries=await loadKb();if(token!==kbSerial||!kbAllowed())return;
  const results=M.searchGuides(entries,q);
  $('kb-result-status').textContent=results.length?'Showing '+Math.min(results.length,8)+' of '+results.length+' matching guides.':'No matching guides. Try different keywords or broader web research.';
  for(const g of results.slice(0,8)){const a=el('a',undefined,'kb-result');a.href='/reference#'+g.id;a.target='_blank';a.rel='noopener noreferrer';a.append(el('small',g.id),el('strong',g.title),el('span','Open guide ↗'));$('kb-result-list').append(a);}
 }catch(e){if(token===kbSerial)$('kb-result-status').textContent=e.message+' Use Browse all WII guides to try again.';}
}
function research(provider){
 if(!kbAllowed())return;const query=$('kb-query').value.trim();
 if(!query){$('kb-status').textContent='Enter generic issue keywords first.';return;}
 if(!confirm('Search the internet for these keywords? Remove names, account IDs, passwords, internal hostnames and ticket details before continuing.\n\n'+query))return;
 openExternal(M.researchUrl(provider,query));$('kb-status').textContent='Research opened in a new tab. Verify source and date before using a proposed fix.';
}
$('kb-form').onsubmit=e=>{e.preventDefault();searchKb();};
$('kb-local').onclick=()=>kbSource('local');$('kb-web').onclick=()=>kbSource('web');
$('kb-reset').onclick=()=>kbSource('local');$('web-learn').onclick=()=>research('learn');$('web-all').onclick=()=>research('web');
function renderScenarios(){const list=$('scenario-list');list.replaceChildren();for(const s of [...M.scenarios,...custom].filter(s=>(filter==='All'||s.tier===filter)&&[s.title,s.caller,s.tier,M.tools[s.tool]?.[0]].join(' ').toLowerCase().includes($('scenario-search').value.trim().toLowerCase()))){const b=el('button',undefined,'scenario');b.type='button';b.setAttribute('aria-pressed',String(selected?.id===s.id));b.disabled=active();b.append(el('strong',s.title),el('small',s.tier+' · '+M.tools[s.tool]?.[0]));b.onclick=()=>{selected=s;preview();renderScenarios();};list.append(b);}if(!list.children.length)list.append(el('p','No scenarios in this category.','help'));}
$('filters').onclick=e=>{const b=e.target.closest('[data-filter]');if(!b)return;filter=b.dataset.filter;document.querySelectorAll('[data-filter]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));renderScenarios();};
$('scenario-search').oninput=renderScenarios;
function preview(){const s=page==='personal'?{caller:'Personal practice',title:'Your own training session'}:selected;$('caller-name').textContent=s.caller;$('caller-scenario').textContent=s.title;showAvatar($('caller-avatar'),page==='personal'?myPhoto:portraitCatalog[s.id]?.photo,page==='personal'?avatarName():s.caller);$('caller-mode').textContent=page==='personal'?'Self / partner role-play':'Scripted simulated caller';$('voice-controls').hidden=page==='personal';$('hint').textContent=$('hints').checked&&page==='practice'?s.hint||'':'';$('fault-option').hidden=page!=='practice'||s.fault==='none';if(!active())$('apply-lab-fault').checked=false;$('open-practice-tool').href=toolUrl(s.tool);updateKnowledge(page==='personal'?null:s);}
function setPage(next){if(active()){status('End the call before changing training sections.');return;}if(pendingMic||recording){status('Stop recording before changing sections.');return;}stopSpeech();clearPreview();page=next;document.querySelectorAll('[data-page]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.page===page)));$('workspace').hidden=!['practice','personal'].includes(page);$('recordings-page').hidden=page!=='recordings';$('history-page').hidden=page!=='history';$('scenario-side').hidden=page==='personal';$('personal-side').hidden=page!=='personal';$('customizer').hidden=page==='personal';$('start').hidden=page==='personal';preview();if(page==='recordings')loadRecordings();if(page==='history')renderHistory();}
document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>setPage(b.dataset.page));
document.querySelectorAll('[data-pane]').forEach(b=>b.onclick=()=>{if(b.dataset.pane==='transcript'&&!$('transcript-enabled').checked&&page==='practice'){status('Enable the scripted transcript in Call customizer.');return;}document.querySelectorAll('[data-pane]').forEach(x=>{x.setAttribute('aria-selected',String(x===b));$('pane-'+x.dataset.pane).hidden=x!==b;});});
function assistance(){const exam=$('assistance').value==='exam';for(const k of ['hints','transcript-enabled']){$(k).checked=!exam;$(k).disabled=exam;}updateAssistance();}
function updateAssistance(){if(!$('transcript-enabled').checked&&page==='practice')document.querySelector('[data-pane=notes]').click();$('hint').textContent=$('hints').checked&&page==='practice'?(call?.scenario||selected).hint||'':'';renderTranscript();kbVisibility();}
$('assistance').onchange=assistance;$('hints').onchange=updateAssistance;$('transcript-enabled').onchange=updateAssistance;$('pace').oninput=updateAudioLevels;
$('create-custom').onclick=()=>$('custom-dialog').showModal();$('cancel-custom').onclick=()=>$('custom-dialog').close();
$('custom-form').onsubmit=e=>{e.preventDefault();try{let s=M.custom($('custom-title').value,$('custom-prompt').value,$('custom-tool').value,$('custom-fault').value);if(s.fault!=='none')s.tool='server';const next=[s,...custom];M.saveList(localStorage,C,next);custom=next;selected=s;filter='Custom';document.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter==='Custom')));$('custom-dialog').close();e.target.reset();renderScenarios();preview();}catch(err){alert(err.message);}};
const ticks=()=>active()?Math.floor((Date.now()-call.started)/1000):call?.duration||0;setInterval(()=>$('call-timer').textContent=M.formatTime(ticks()),500);
const voiceStatus=text=>$('voice-status').textContent=text;
const micStatus=text=>$('mic-status').textContent=text;
const synth=window.speechSynthesis;
const callerAudio=$('caller-audio'),fileMode=()=>$('voice-source').value==='file';
const prosody={calm:[1,1],stressed:[1.10,1.08],confused:[.88,.96],frustrated:[1.02,1.03],skeptical:[.95,.97]};
function natural(v){return /natural|neural|enhanced|premium/i.test(v.name);}
function voiceRank(v){return (natural(v)?20:/google|microsoft online/i.test(v.name)?10:0)+Number(v.localService)*2+Number(v.default);}
function refreshVoices(){
 const previous=$('caller-voice').value,region=$('caller-accent').value;
 try{voices=synth?synth.getVoices().filter(v=>/^en(?:[-_]|$)/i.test(v.lang)).sort((a,b)=>voiceRank(b)-voiceRank(a)||a.name.localeCompare(b.name)):[];}catch{voices=[];}
 const eligible=voices.filter(v=>region==='auto'||region==='all'||v.lang.replace('_','-').toLowerCase()===region.toLowerCase());
 $('caller-voice').replaceChildren();
 for(const v of eligible){const opt=el('option',v.name+' · '+v.lang+(natural(v)?' (natural/enhanced)':''));opt.value=v.voiceURI;$('caller-voice').append(opt);}
 if(!eligible.length){const opt=el('option',voices.length?'No matching voice installed':'No English voice detected');opt.value='';$('caller-voice').append(opt);}
 if(eligible.some(v=>v.voiceURI===previous))$('caller-voice').value=previous;
 if(!fileMode()&&!utterance)describeVoice();
}
function describeVoice(){
 const v=voices.find(x=>x.voiceURI===$('caller-voice').value);
 voiceStatus(v?(natural(v)?'Natural/enhanced voice reported by device. ':'Standard device voice; quality varies. ')+v.lang+(v.localService?' · Local voice.':' · May require internet.'):'No voice for this accent. Choose another accent or import an audio recording.');
}
function updateAudioLevels(){
 const pace=Number($('pace').value),volume=Number($('caller-volume').value)/100;
 $('pace-label').value=pace.toFixed(2)+'×';$('volume-label').value=Math.round(volume*100)+'%';$('noise-label').value=$('noise-level').value+'%';
 callerAudio.playbackRate=pace;callerAudio.volume=volume;
 if(noise)noise.gain.gain.setTargetAtTime(noiseLevel(),noise.ctx.currentTime,.04);
}
function playing(mark){
 previewPlaying=mark;
 document.querySelector('.phone').classList.toggle('speaking',mark);
 $('stop-voice').disabled=!mark&&!utterance;
 if(mark&&!noise)startNoise();
 if(!mark&&!active())stopNoise();
}
function stopSpeech(){
 audioRun++;clearTimeout(speechTimer);speechTimer=null;utterance=null;
 try{synth?.cancel();}catch{}
 callerAudio.pause();playing(false);
}
function say(text){
 if(held||page==='personal'||fileMode())return;
 stopSpeech();refreshVoices();
 const voice=voices.find(v=>v.voiceURI===$('caller-voice').value);
 if(!synth||typeof window.SpeechSynthesisUtterance!=='function'||!voice){voiceStatus('No matching voice is available. Choose a different accent or local recording. Caller text is still available.');return;}
 try{
  const u=new SpeechSynthesisUtterance(text),[rate,pitch]=prosody[$('persona').value]||prosody.calm;
  u.voice=voice;u.lang=voice.lang;u.rate=Math.max(.6,Math.min(1.4,Number($('pace').value)*rate));u.pitch=pitch;u.volume=Number($('caller-volume').value)/100;utterance=u;
  voiceStatus('Starting '+voice.name+'…');$('stop-voice').disabled=false;
  const finish=message=>{if(utterance!==u)return;clearTimeout(speechTimer);speechTimer=null;utterance=null;playing(false);voiceStatus(message);};
  u.onstart=()=>{if(utterance!==u)return;clearTimeout(speechTimer);playing(true);voiceStatus('Caller speaking · '+voice.name);speechTimer=setTimeout(()=>{if(utterance===u){stopSpeech();voiceStatus('Speech timed out. Try replay or another voice.');}},Math.max(30000,text.length*170));};
  u.onend=()=>finish('Speech finished. Replay to apply new voice, pace or volume settings.');
  u.onerror=e=>finish('Speech could not play ('+(e.error||'voice error')+'). Choose another voice, test speakers or use caller text.');
  speechTimer=setTimeout(()=>{if(utterance===u){stopSpeech();voiceStatus('No speech start detected. Try another voice, Test speakers or a local recording.');}},8000);
  synth.resume();synth.speak(u);
 }catch(e){stopSpeech();voiceStatus('Speech unavailable: '+e.message);}
}
function sourceChanged(){
 stopSpeech();const local=fileMode();$('device-voices').hidden=local;$('file-voice').hidden=!local;
 $('persona').disabled=local;
 if(local)voiceStatus('Select a local recording. Its original accent and personality are preserved.');else describeVoice();
 controls();
}
function playLocal(){
 if(held||page==='personal'||!fileMode())return;
 if(!callerFileUrl){voiceStatus('Choose an audio recording first.');return;}
 stopSpeech();const token=audioRun;callerAudio.currentTime=0;updateAudioLevels();
 callerAudio.play().catch(()=>{if(token===audioRun){playing(false);voiceStatus('Playback failed. Try a browser-compatible MP3 or WAV file.');}});
}
callerAudio.addEventListener('play',()=>{if(held||page!=='practice'||!fileMode()){callerAudio.pause();return;}playing(true);voiceStatus('Playing your local recording.');});
callerAudio.addEventListener('pause',()=>{if(fileMode()&&!utterance)playing(false);});
callerAudio.addEventListener('ended',()=>{playing(false);voiceStatus('Recording finished. Replay or end the call.');});
callerAudio.addEventListener('error',()=>{if(callerFileUrl){playing(false);voiceStatus('Audio could not be decoded. Choose another file.');}});
$('caller-file').onchange=()=>{
 stopSpeech();const f=$('caller-file').files[0];if(callerFileUrl)URL.revokeObjectURL(callerFileUrl);callerFileUrl=null;callerAudio.removeAttribute('src');callerAudio.load();
 if(!f){$('caller-file-info').textContent='No file selected.';return;}
 if(f.size>50*1024*1024||!(f.type.startsWith('audio/')||/\.(mp3|wav|m4a|ogg|webm)$/i.test(f.name))){$('caller-file').value='';voiceStatus('Choose an audio file under 50 MB.');return;}
 callerFileUrl=URL.createObjectURL(f);callerAudio.src=callerFileUrl;$('caller-file-info').textContent=f.name+' · local playback only; no upload.';voiceStatus('Recording ready. Test audio or start the call.');
};
$('voice-source').onchange=sourceChanged;
$('caller-accent').onchange=()=>{stopSpeech();refreshVoices();};
$('caller-voice').onchange=()=>{stopSpeech();describeVoice();};
$('caller-volume').oninput=updateAudioLevels;
refreshVoices();synth?.addEventListener?.('voiceschanged',refreshVoices);
$('test-voice').onclick=()=>fileMode()?playLocal():say('Hello, this is a Women in IT practice call. Can you hear me?');
$('replay-voice').onclick=()=>{if(active()&&!held&&!call.personal){if(fileMode())playLocal();else say($('caller-current').textContent);}};
$('stop-voice').onclick=()=>{stopSpeech();voiceStatus('Caller audio stopped.');};
$('test-speakers').onclick=async()=>{let ctx;try{const AC=window.AudioContext||window.webkitAudioContext;ctx=new AC();await ctx.resume();const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime;g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.08,t+.025);g.gain.exponentialRampToValueAtTime(.001,t+.4);o.frequency.value=440;o.connect(g).connect(ctx.destination);o.start(t);o.stop(t+.42);o.onended=()=>ctx.close().catch(()=>{});voiceStatus('Short test tone played. If silent, check your system and tab volume.');}catch{ctx?.close().catch(()=>{});voiceStatus('Speaker test unavailable. Check browser audio settings.');}};
function noiseLevel(){return Number($('noise-level').value)/100*.15;}
function stopNoise(){if(noise){clearInterval(noise.interval);try{noise.source?.stop();noise.ctx.close().catch(()=>{});}catch{}noise=null;}}
function startNoise(){
 stopNoise();const type=$('noise').value;if((!active()&&!previewPlaying)||held||page==='personal'||type==='none')return;
 let ctx;try{
  const AC=window.AudioContext||window.webkitAudioContext;ctx=new AC();const gain=ctx.createGain();gain.gain.value=noiseLevel();gain.connect(ctx.destination);noise={ctx,gain};ctx.resume().catch(()=>{});
  if(type==='typing'){noise.interval=setInterval(()=>{if(!noise||noise.ctx!==ctx||ctx.state!=='running')return;const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime;o.type='triangle';o.frequency.value=650+Math.random()*1000;g.gain.setValueAtTime(.22,t);g.gain.exponentialRampToValueAtTime(.001,t+.055);o.connect(g).connect(gain);o.start(t);o.stop(t+.06);o.onended=()=>{o.disconnect();g.disconnect();};},180);return;}
  const buf=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate),a=buf.getChannelData(0);let last=0;
  for(let i=0;i<a.length;i++){const w=Math.random()*2-1;last=(last+.06*w)/1.06;a[i]=type==='static'?w*.4:last*3;}
  const source=ctx.createBufferSource(),f=ctx.createBiquadFilter();source.buffer=buf;source.loop=true;
  f.type=type==='static'?'highpass':type==='office'?'bandpass':'lowpass';f.frequency.value=type==='static'?1300:type==='office'?450:230;f.Q.value=.7;source.connect(f).connect(gain);source.start();noise.source=source;
 }catch{if(ctx)ctx.close().catch(()=>{});noise=null;}
}
$('noise').onchange=startNoise;$('noise-level').oninput=updateAudioLevels;updateAudioLevels();
function log(who,text){if(!call)return;call.lines.push({who,text,time:M.formatTime(ticks())});renderTranscript();}
function renderTranscript(){const t=$('transcript');t.replaceChildren();if(page==='practice'&&!$('transcript-enabled').checked){t.append(el('p','Transcript disabled.'));return;}for(const l of call?.lines||[]){const p=el('p');p.append(el('strong',l.time+' · '+l.who+': '),document.createTextNode(l.text));t.append(p);}t.scrollTop=t.scrollHeight;}
function controls(){const a=active();for(const k of ['mute','hold','transfer','end'])$(k).disabled=!a;$('start').disabled=a;$('personal-start').disabled=a;$('create-custom').disabled=a;$('apply-lab-fault').disabled=a;$('reply-send').disabled=!a||held;$('next-line').disabled=!a||held||page==='personal'||fileMode()||call?.index>=call?.scenario.lines.length;$('verify').disabled=!call?.faultApplied;$('record').disabled=!a||pendingMic||!!recording||!$('consent').checked;$('stop-record').disabled=!recording||!!recording.stopping;$('replay-voice').disabled=!a||held||page==='personal';$('test-voice').disabled=held||page==='personal';$('voice-source').disabled=a;$('caller-file').disabled=a;$('test-speakers').disabled=held||page==='personal';$('call-status').textContent=a?(held?'On hold':'In call'):call?.ended?'Completed':'Ready';$('hold').textContent=held?'Resume':'Hold';$('mute').textContent=muted?'Unmute':'Mute';renderScenarios();}
$('consent').onchange=controls;
function store(){return window.WIIServerLab.createStore(localStorage,window.LabDirectory);}
function start(s,personal=false){if(active()||pendingMic||recording)return;if(!personal&&fileMode()&&!callerFileUrl){voiceStatus('Choose a caller recording before starting.');return;}stopSpeech();clearPreview();let applied=false;if(s.fault!=='none'&&$('apply-lab-fault').checked&&confirm('Apply this fictional fault to your shared server lab? It will remain until you fix or reset it.')){try{applied=M.applyFault(store(),window.WIIServerLab,window.LabDirectory,s.fault);}catch(e){status('Cannot apply fault: '+e.message);return;}}
 call={id:M.id(),scenario:s,started:Date.now(),lines:[],index:0,faultApplied:applied,personal,ended:false};held=muted=false;$('notes').value='';$('outcome').value='In progress';$('verification').textContent='';$('call-queue').textContent='Service Desk';$('consent').checked=false;$('rec-status').textContent='Off';$('mic-device').textContent='Microphone off';$('mic-level').value=0;micStatus('Confirm consent, press Record mic, then speak to check the input level.');document.querySelectorAll('#rubric input').forEach(x=>x.checked=false);document.querySelector('[data-pane=notes]').click();status('');preview();
 if(personal){$('caller-name').textContent=s.caller;$('caller-scenario').textContent=s.title;log('Session',s.intro);$('caller-current').textContent=s.intro;}else{if(fileMode()){$('caller-current').textContent='Local caller recording · listen and respond. No automatic transcript.';log('System','Local caller recording selected; speech is not transcribed.');playLocal();}else{const opening=(M.personas[$('persona').value]||'')+s.intro;log(s.caller,opening);$('caller-current').textContent=opening;say(opening);if(!$('transcript-enabled').checked)status('Caller: '+opening);}startNoise();}controls();}
$('start').onclick=()=>start(selected);
$('personal-start').onclick=()=>start({id:'personal',title:$('personal-name').value.trim()||'Personal practice',caller:$('personal-mode').value==='partner'?'Partner role-play':'Self practice',intro:$('personal-prompt').value.trim()||'Practise a professional greeting, triage and close.',lines:[],fault:'none',tool:selected.tool},true);
function nextLine(){if(!active()||held||call.personal||fileMode())return;const s=call.scenario;if(call.index>=s.lines.length)return;let msg=s.lines[call.index++];const prefix={stressed:'I need to get back to work quickly. ',confused:'Could you walk me through this? ',frustrated:'This is really disrupting my work. ',skeptical:'How can we be sure? '};if(call.index===1)msg=(prefix[$('persona').value]||'')+msg;if($('difficulty').value==='Advanced')msg+=' Please explain how you know.';if($('difficulty').value==='Intermediate')msg+=' What is the next step?';log(s.caller,msg);$('caller-current').textContent=msg;say(msg);if(!$('transcript-enabled').checked)status('Caller: '+msg);controls();}
$('next-line').onclick=nextLine;$('reply-form').onsubmit=e=>{e.preventDefault();if(!active()||held)return;const t=$('reply').value.trim();if(t){log('You',t);$('reply').value='';nextLine();}};
$('mute').onclick=()=>{if(!active())return;muted=!muted;if(recording)recording.stream.getAudioTracks().forEach(t=>t.enabled=!muted&&!held);controls();};
$('hold').onclick=()=>{if(!active())return;held=!held;if(recording)recording.stream.getAudioTracks().forEach(t=>t.enabled=!muted&&!held);if(held){stopSpeech();voiceStatus('Caller on hold.');stopNoise();}else{voiceStatus('Call resumed. Replay caller if needed.');startNoise();}log('System',held?'Call placed on hold.':'Call resumed.');controls();};
$('transfer').onclick=()=>{if(!active())return;const q=prompt('Simulated transfer queue: Level 2, IAM, Network, or Vendor','Level 2');if(q&&['Level 2','IAM','Network','Vendor'].includes(q)){$('call-queue').textContent=q;$('outcome').value='Escalated';log('System','Transferred to '+q+' (simulation).');}};
M.checks.forEach((t,i)=>{const l=el('label',undefined,'check'),c=el('input');c.type='checkbox';c.value=i;l.append(c,document.createTextNode(t));$('rubric').append(l);});
$('verify').onclick=()=>{if(!call?.faultApplied)return;try{const passed=M.verifyFault(store(),window.LabDirectory,call.scenario.fault);$('verification').textContent=passed?'Verified: simulated fault is cleared.':'Not yet resolved. Check the lab state.';call.verified=passed;}catch(e){$('verification').textContent=e.message;}};
function summary(){return {id:call.id,title:call.scenario.title,caller:call.scenario.caller,date:new Date(call.started).toISOString(),duration:call.duration,notes:$('notes').value,outcome:$('outcome').value,lines:call.lines,checked:[...document.querySelectorAll('#rubric input:checked')].map(x=>M.checks[Number(x.value)]),verified:call.verified??null};}
function saveHistory(){if(!call?.ended)return;try{const x=summary(),next=[x,...history.filter(h=>h.id!==x.id)].slice(0,100);M.saveList(localStorage,H,next);history=next;}catch{status('Could not save history; copy your notes before leaving.');}}
$('end').onclick=()=>{if(!active())return;call.duration=ticks();call.ended=true;stopSpeech();voiceStatus('Call ended.');stopNoise();stopRecord();held=muted=false;log('System','Call ended.');saveHistory();controls();};
$('notes').onchange=saveHistory;$('outcome').onchange=saveHistory;$('rubric').onchange=saveHistory;$('verify').addEventListener('click',saveHistory);
$('copy-notes').onclick=async()=>{try{await navigator.clipboard.writeText($('notes').value);status('Notes copied. Paste into your practice ticket.');}catch{status('Clipboard unavailable; select and copy the notes manually.');}};
function db(){return new Promise((res,rej)=>{const r=indexedDB.open('wii-mock-recordings',1);r.onupgradeneeded=()=>r.result.createObjectStore('recordings',{keyPath:'id'});r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});}
async function dbOp(mode,fn){const d=await db();return new Promise((res,rej)=>{const tx=d.transaction('recordings',mode),r=fn(tx.objectStore('recordings'));tx.oncomplete=()=>{d.close();res(r.result);};tx.onabort=tx.onerror=()=>{d.close();rej(tx.error||Error('Recording storage failed.'));};});}
async function saveRecording(item){await dbOp('readwrite',s=>s.put(item));}
function clearPreview(){
 const audio=$('record-audio');audio.pause();audio.removeAttribute('src');audio.load();
 if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null;}
 $('record-preview').hidden=true;$('record-playback-status').textContent='';
}
function showPreview(blob){
 clearPreview();previewUrl=URL.createObjectURL(blob);const audio=$('record-audio');audio.src=previewUrl;audio.muted=false;audio.volume=1;$('record-preview').hidden=false;
}
$('record-audio').addEventListener('error',()=>{if(previewUrl)$('record-playback-status').textContent='This audio format could not be played here. Export it from Recordings to try a compatible player.';});
$('record-audio').addEventListener('playing',()=>$('record-playback-status').textContent='Playing captured microphone audio. Check your speaker volume if needed.');
function stopMeter(entry){
 if(entry.meterTimer)clearInterval(entry.meterTimer);
 if(entry.ctx)try{entry.ctx.close().catch(()=>{});}catch{}
 $('mic-level').value=0;
}
function startMeter(entry){
 const AC=window.AudioContext||window.webkitAudioContext;
 if(!AC){micStatus('Recording microphone. Level monitoring is not supported in this browser.');return;}
 try{
  const ctx=new AC(),source=ctx.createMediaStreamSource(entry.stream),analyser=ctx.createAnalyser();
  entry.ctx=ctx;analyser.fftSize=1024;source.connect(analyser); // no speaker connection, avoids feedback
  const samples=new Float32Array(analyser.fftSize);
  ctx.resume().catch(()=>{});
  entry.meterTimer=setInterval(()=>{
    if(recording!==entry||entry.stopping)return;
    if(ctx.state!=='running'){micStatus('Recording. Microphone meter unavailable while audio context is suspended.');return;}
    entry.meterAvailable=true;
    analyser.getFloatTimeDomainData(samples);
    let energy=0;for(const v of samples)energy+=v*v;
    const rms=Math.sqrt(energy/samples.length),level=Math.min(100,Math.round(rms*320));
    $('mic-level').value=level;
    if(rms>=0.006&&!held&&!muted){entry.signalObserved=true;entry.lastSignal=Date.now();}
    const track=entry.stream.getAudioTracks()[0];
    micStatus(held?'On hold · microphone muted.':muted?'Microphone muted.':track?.muted?'Microphone input unavailable. Check your device.':Date.now()-(entry.lastSignal||0)<1100?'Microphone signal detected · recording.':Date.now()-entry.started>1800?'Recording, but little or no input detected. Speak or check your selected microphone.':'Recording · speak into your microphone.');
  },160);
 }catch(e){micStatus('Recording microphone. Live level meter unavailable.');}
}
async function startRecord(){
 if(!active()||!$('consent').checked||pendingMic||recording)return;
 if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==='undefined'){micStatus('Microphone recording needs HTTPS and a supported browser (Edge, Chrome or Firefox).');return;}
 const session=call;pendingMic=true;clearPreview();$('rec-status').textContent='Permission';micStatus('Allow microphone access in your browser.');controls();
 let stream, entry;
 try{
  stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
  if(!active()||call!==session||!$('consent').checked){stream.getTracks().forEach(t=>t.stop());$('rec-status').textContent='Off';micStatus('Recording cancelled.');return;}
  const track=stream.getAudioTracks()[0];if(!track||track.readyState!=='live')throw Error('No working microphone found.');
  const mime=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(t=>MediaRecorder.isTypeSupported?.(t));
  const mr=mime?new MediaRecorder(stream,{mimeType:mime}):new MediaRecorder(stream),chunks=[];
  let bytes=0;
  entry={stream,mr,session,started:Date.now(),chunks,signalObserved:false,meterAvailable:false,stopping:false};
  recording=entry;track.enabled=!muted&&!held;
  $('mic-device').textContent=track.label||'Default microphone';
  mr.ondataavailable=e=>{if(e.data.size){chunks.push(e.data);bytes+=e.data.size;if(bytes>=50*1024*1024)stopRecord();}};
  mr.onerror=e=>{entry.failed=true;micStatus('Recording failed: '+(e.error?.message||'media error'));stopRecord();};
  track.addEventListener('ended',()=>{if(recording===entry&&!entry.stopping){micStatus('Microphone disconnected. Stopping recording.');stopRecord();}});
  mr.onstop=async()=>{
   clearTimeout(entry.limit);stopMeter(entry);stream.getTracks().forEach(t=>t.stop());
   try{
    const blob=new Blob(chunks,{type:mr.mimeType||chunks[0]?.type||'audio/webm'});
    if(!blob.size)throw Error('No audio was captured. Check microphone access and try again.');
    const signal=entry.meterAvailable?entry.signalObserved:null;
    showPreview(blob);
    await saveRecording({id:M.id(),title:session.scenario.title,callId:session.id,date:new Date(entry.started).toISOString(),duration:Math.round(((entry.stopped||Date.now())-entry.started)/1000),blob,signalObserved:signal});
    micStatus(entry.failed?'Partial recording saved. Listen back to check it.':signal===false?'Recording saved, but no clear microphone signal was detected. Listen back and check your input device.':'Recording saved locally. Listen back below.');
   }catch(e){micStatus('Recording could not be saved: '+e.message);}
   finally{if(recording===entry)recording=null;$('rec-status').textContent='Off';$('mic-device').textContent='Microphone off';controls();if(page==='recordings')loadRecordings();}
  };
  mr.start(500);entry.limit=setTimeout(stopRecord,30*60*1000);
  $('rec-status').textContent='Recording';micStatus('Recording actual microphone audio. Speak into your microphone.');startMeter(entry);
 }catch(e){if(entry)stopMeter(entry);stream?.getTracks().forEach(t=>t.stop());recording=null;$('rec-status').textContent='Off';$('mic-device').textContent='Microphone off';micStatus(e.name==='NotAllowedError'?'Microphone access denied. Allow microphone permission in your browser and Windows sound/privacy settings.':e.name==='NotFoundError'?'No microphone was found. Connect or select your microphone in system settings.':'Microphone unavailable: '+e.message);}
 finally{pendingMic=false;controls();}
}
function stopRecord(){
 const entry=recording;if(!entry||entry.stopping)return;entry.stopping=true;entry.stopped=Date.now();clearTimeout(entry.limit);stopMeter(entry);
 $('rec-status').textContent='Saving';micStatus('Finalizing captured audio…');controls();
 // Wait for final MediaRecorder data and stop event before releasing the stream.
 if(entry.mr.state!=='inactive'){try{entry.mr.stop();}catch{entry.stream.getTracks().forEach(t=>t.stop());recording=null;$('rec-status').textContent='Off';micStatus('Unable to finalize the audio recording.');controls();}}
}
$('record').onclick=startRecord;$('stop-record').onclick=stopRecord;
$('consent').addEventListener('change',()=>{if(!$('consent').checked){stopRecord();recording?.stream.getTracks().forEach(t=>t.stop());}});
function revoke(){urls.forEach(u=>URL.revokeObjectURL(u));urls=[];}
async function loadRecordings(){const list=$('recording-list');revoke();list.replaceChildren();try{const items=await dbOp('readonly',s=>s.getAll());if(page!=='recordings')return;if(!items.length)list.append(el('p','No recordings saved yet.'));for(const x of items.sort((a,b)=>b.date.localeCompare(a.date))){const div=el('div',undefined,'record-item'),u=URL.createObjectURL(x.blob);urls.push(u);const audio=el('audio');audio.controls=true;audio.preload='metadata';audio.src=u;audio.muted=false;audio.volume=1;const playback=el('p',x.signalObserved===false?'No clear microphone signal was detected during capture.':x.signalObserved===true?'Microphone signal detected during capture.':'Audio file · input level not verified.','help');audio.addEventListener('error',()=>playback.textContent='Playback unavailable in this browser. Try downloading the audio file.');const a=el('a','Download');a.href=u;a.download='wii-call-'+x.id+(x.blob.type.includes('mp4')?'.m4a':x.blob.type.includes('wav')?'.wav':x.blob.type.includes('mpeg')?'.mp3':x.blob.type.includes('ogg')?'.ogg':'.webm');const del=el('button','Delete');del.onclick=async()=>{if(confirm('Delete this local recording?')){try{await dbOp('readwrite',s=>s.delete(x.id));loadRecordings();}catch(e){alert(e.message);}}};div.append(el('strong',x.title),el('p',new Date(x.date).toLocaleString()+(x.duration!=null?' · '+M.formatTime(x.duration):'')),audio,playback,a,document.createTextNode('  '),del);list.append(div);}}catch(e){list.append(el('p','Recording storage unavailable: '+e.message));}}
$('upload').onchange=async()=>{const f=$('upload').files[0];if(!f)return;try{if(!f.type.startsWith('audio/')||f.size>50*1024*1024)throw Error('Choose an audio file under 50 MB.');if(!confirm('Confirm you have consent to store this recording locally.'))return;await saveRecording({id:M.id(),title:f.name,date:new Date().toISOString(),blob:f});loadRecordings();}catch(e){alert(e.message);}finally{$('upload').value='';}};
function renderHistory(){const list=$('history-list');list.replaceChildren();if(!history.length)list.append(el('p','No completed calls yet.'));for(const x of history){const d=el('details',undefined,'history-item'),s=el('summary',x.title+' · '+M.formatTime(x.duration)+' · '+x.outcome);d.append(s,el('p',new Date(x.date).toLocaleString()),el('p',x.notes||'No notes.'),el('p','Self-assessment: '+x.checked.length+' / '+M.checks.length),el('p',x.verified===null?'Lab result: not verified':x.verified?'Lab result: verified':'Lab result: not resolved'));for(const l of x.lines||[])d.append(el('p',l.time+' · '+l.who+': '+l.text));const b=el('button','Delete history entry');b.onclick=()=>{if(confirm('Delete this history entry?'))try{const next=history.filter(y=>y.id!==x.id);M.saveList(localStorage,H,next);history=next;renderHistory();}catch(e){alert(e.message);}};d.append(b);list.append(d);}}
window.addEventListener('beforeunload',e=>{if(active()||recording||pendingMic){e.preventDefault();e.returnValue='';}});window.addEventListener('pagehide',()=>{stopSpeech();stopNoise();if(recording){stopMeter(recording);recording.stream.getTracks().forEach(t=>t.stop());}clearPreview();revoke();if(callerFileUrl)URL.revokeObjectURL(callerFileUrl);});
const initial=new URLSearchParams(location.search).get('tool');if(Object.hasOwn(M.tools,initial)){selected=M.scenarios.find(s=>s.tool===initial)||selected;}preview();controls();loadMyAvatar().then(()=>{$('edit-avatar').disabled=false;});
})();

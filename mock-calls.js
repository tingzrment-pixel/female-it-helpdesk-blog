(function(){
'use strict';
const M=window.WIIMock,$=id=>document.getElementById(id),C='wii.mock.custom.v1',H='wii.mock.history.v1';
let custom=M.readList(localStorage,C),history=M.readList(localStorage,H),selected=M.scenarios[0],filter='All',page='practice',call=null,held=false,muted=false,recording=null,pendingMic=false,noise=null,urls=[],previewUrl=null,utterance=null,speechTimer=null,voices=[];
const status=t=>$('status').textContent=t, el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const active=()=>!!call&&!call.ended;
function fillTools(id){Object.entries(M.tools).forEach(([key,v])=>{let o=el('option',v[0]);o.value=key;$(id).append(o);});}fillTools('lab-tool');fillTools('custom-tool');
function lab(tool){if(!Object.hasOwn(M.tools,tool))tool='server';$('lab-tool').value=tool;const src=M.tools[tool][1];if($('lab-frame').getAttribute('src')!==src)$('lab-frame').src=src;}
// Keep the embedded practice area free of duplicate global navigation/footer,
 // including when a same-origin tool navigates to another page within the iframe.
 $('lab-frame').addEventListener('load',()=>{
  try{
   const doc=$('lab-frame').contentDocument;
   if(!doc||doc.location.origin!==location.origin||!doc.body)return;
   doc.documentElement.classList.add('wii-mock-embed');
   doc.body.setAttribute('data-wii-no-resume','');
   if(!doc.getElementById('wii-embedded-chrome')){
    const sheet=doc.createElement('style');
    sheet.id='wii-embedded-chrome';
    sheet.textContent='html.wii-mock-embed body>nav,html.wii-mock-embed body>footer,html.wii-mock-embed .wii-page-end,html.wii-mock-embed .wii-mock-entry{display:none!important}';
    doc.head.append(sheet);
   }
  }catch{/* External content is not modified. */}
 });
 $('lab-tool').onchange=()=>lab($('lab-tool').value);$('open-ticket').onclick=()=>lab('ticketing');
$('expand').onclick=()=>{const expanded=$('workspace').classList.toggle('expanded');$('expand').textContent=expanded?'Restore layout':'Expand lab';$('expand').setAttribute('aria-expanded',String(expanded));};
function renderScenarios(){const list=$('scenario-list');list.replaceChildren();for(const s of [...M.scenarios,...custom].filter(s=>filter==='All'||s.tier===filter)){const b=el('button',undefined,'scenario');b.type='button';b.setAttribute('aria-pressed',String(selected?.id===s.id));b.disabled=active();b.append(el('strong',s.title),el('small',s.tier+' · '+M.tools[s.tool]?.[0]));b.onclick=()=>{selected=s;preview();renderScenarios();lab(s.tool);};list.append(b);}if(!list.children.length)list.append(el('p','No scenarios in this category.','help'));}
$('filters').onclick=e=>{const b=e.target.closest('[data-filter]');if(!b)return;filter=b.dataset.filter;document.querySelectorAll('[data-filter]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));renderScenarios();};
function preview(){const s=page==='personal'?{caller:'Personal practice',title:'Your own training session'}:selected;$('caller-name').textContent=s.caller;$('caller-scenario').textContent=s.title;$('caller-avatar').textContent=s.caller.split(' ').map(x=>x[0]).slice(0,2).join('');$('caller-mode').textContent=page==='personal'?'Self / partner role-play':'Scripted simulated caller';$('voice-controls').hidden=page==='personal';$('hint').textContent=$('hints').checked&&page==='practice'?s.hint||'':'';}
function setPage(next){if(active()){status('End the call before changing training sections.');return;}if(pendingMic||recording){status('Stop recording before changing sections.');return;}stopSpeech();clearPreview();page=next;document.querySelectorAll('[data-page]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.page===page)));$('workspace').hidden=!['practice','personal'].includes(page);$('recordings-page').hidden=page!=='recordings';$('history-page').hidden=page!=='history';$('scenario-side').hidden=page==='personal';$('personal-side').hidden=page!=='personal';$('customizer').hidden=page==='personal';$('start').hidden=page==='personal';preview();if(page==='recordings')loadRecordings();if(page==='history')renderHistory();}
document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>setPage(b.dataset.page));
document.querySelectorAll('[data-pane]').forEach(b=>b.onclick=()=>{if(b.dataset.pane==='transcript'&&!$('transcript-enabled').checked&&page==='practice'){status('Enable the scripted transcript in Call customizer.');return;}document.querySelectorAll('[data-pane]').forEach(x=>{x.setAttribute('aria-selected',String(x===b));$('pane-'+x.dataset.pane).hidden=x!==b;});});
function assistance(){const exam=$('assistance').value==='exam';for(const k of ['hints','transcript-enabled']){$(k).checked=!exam;$(k).disabled=exam;}updateAssistance();}
function updateAssistance(){if(!$('transcript-enabled').checked&&page==='practice')document.querySelector('[data-pane=notes]').click();$('hint').textContent=$('hints').checked&&page==='practice'?(call?.scenario||selected).hint||'':'';renderTranscript();}
$('assistance').onchange=assistance;$('hints').onchange=updateAssistance;$('transcript-enabled').onchange=updateAssistance;$('pace').oninput=()=>$('pace-label').value=Number($('pace').value).toFixed(2)+'×';
$('create-custom').onclick=()=>$('custom-dialog').showModal();$('cancel-custom').onclick=()=>$('custom-dialog').close();
$('custom-form').onsubmit=e=>{e.preventDefault();try{let s=M.custom($('custom-title').value,$('custom-prompt').value,$('custom-tool').value,$('custom-fault').value);if(s.fault!=='none')s.tool='server';const next=[s,...custom];M.saveList(localStorage,C,next);custom=next;selected=s;filter='Custom';document.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter==='Custom')));$('custom-dialog').close();e.target.reset();renderScenarios();preview();lab(s.tool);}catch(err){alert(err.message);}};
const ticks=()=>active()?Math.floor((Date.now()-call.started)/1000):call?.duration||0;setInterval(()=>$('call-timer').textContent=M.formatTime(ticks()),500);
const voiceStatus=text=>$('voice-status').textContent=text;
const micStatus=text=>$('mic-status').textContent=text;
const synth=window.speechSynthesis;
function refreshVoices(){
 if(!synth)return;
 try{
  const previous=$('caller-voice').value;
  voices=synth.getVoices().filter(v=>/^en(?:-|_)/i.test(v.lang)||v.lang==='en').sort((a,b)=>Number(b.localService)-Number(a.localService)||Number(b.default)-Number(a.default));
  $('caller-voice').replaceChildren(el('option','Automatic (prefer local English)'));
  $('caller-voice').firstChild.value='';
  for(const v of voices){const opt=el('option',v.name+' · '+v.lang+(v.localService?' (local)':' (browser service)'));opt.value=v.voiceURI;$('caller-voice').append(opt);}
  if(voices.some(v=>v.voiceURI===previous))$('caller-voice').value=previous;
 }catch{}
}
function stopSpeech(){
 clearTimeout(speechTimer);speechTimer=null;utterance=null;
 document.querySelector('.phone').classList.remove('speaking');
 try{synth?.cancel();}catch{}
}
function say(text){
 if(held||page==='personal')return;
 if(!synth||typeof window.SpeechSynthesisUtterance!=='function'){
  voiceStatus('Speech is unavailable in this browser. Caller text is still available.');return;
 }
 stopSpeech();
 try{
  refreshVoices();
  const chosen=voices.find(v=>v.voiceURI===$('caller-voice').value);
  const voice=chosen||voices.find(v=>v.localService)||voices.find(v=>v.default)||voices[0];
  const u=new SpeechSynthesisUtterance(text);
  if(voice)u.voice=voice; // With no enumerated voices, allow the browser to select its default.
  u.lang=voice?.lang||'en-US';u.rate=Number($('pace').value);u.volume=1;utterance=u;
  voiceStatus('Starting '+(voice?.name||'browser default voice')+'…');
  const finish=message=>{if(utterance!==u)return;clearTimeout(speechTimer);speechTimer=null;utterance=null;document.querySelector('.phone').classList.remove('speaking');voiceStatus(message);};
  u.onstart=()=>{if(utterance!==u)return;clearTimeout(speechTimer);document.querySelector('.phone').classList.add('speaking');voiceStatus('Caller speaking · '+(voice?.name||'browser default'));speechTimer=setTimeout(()=>{if(utterance===u){stopSpeech();voiceStatus('Speech timed out. Try Replay caller or select another voice.');}},Math.max(30000,text.length*170));};
  u.onend=()=>finish('Speech finished. If inaudible, check speaker output or select another voice.');
  u.onerror=e=>finish('Speech could not play ('+(e.error||'voice error')+'). Try another voice, check system speech settings, or use caller text.');
  speechTimer=setTimeout(()=>{if(utterance===u){stopSpeech();voiceStatus('No speech start detected. Try Test audio or another voice; check installed speech voices.');}},8000);
  synth.resume();synth.speak(u);
 }catch(e){stopSpeech();voiceStatus('Speech unavailable: '+e.message);}
}
refreshVoices();synth?.addEventListener?.('voiceschanged',refreshVoices);
$('test-voice').onclick=()=>say('Hello, this is a Women in IT practice call. Can you hear me?');
$('replay-voice').onclick=()=>{if(active()&&!held&&!call.personal)say($('caller-current').textContent);};
function stopNoise(){if(noise){try{noise.source.stop();noise.ctx.close();}catch{}noise=null;}}
function startNoise(){stopNoise();if(!active()||held||page==='personal'||$('noise').value==='quiet')return;try{const ctx=new (window.AudioContext||window.webkitAudioContext)(),buf=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),a=buf.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=(Math.random()*2-1)*.6;const source=ctx.createBufferSource(),gain=ctx.createGain(),f=ctx.createBiquadFilter();source.buffer=buf;source.loop=true;f.type=$('noise').value==='static'?'highpass':'lowpass';f.frequency.value=$('noise').value==='static'?1200:400;gain.gain.value=Number($('noise-level').value)/100*.10;source.connect(f).connect(gain).connect(ctx.destination);source.start();noise={ctx,source,gain};}catch{}}
$('noise').onchange=startNoise;$('noise-level').oninput=()=>{if(noise)noise.gain.gain.value=Number($('noise-level').value)/100*.10;};
function log(who,text){if(!call)return;call.lines.push({who,text,time:M.formatTime(ticks())});renderTranscript();}
function renderTranscript(){const t=$('transcript');t.replaceChildren();if(page==='practice'&&!$('transcript-enabled').checked){t.append(el('p','Transcript disabled.'));return;}for(const l of call?.lines||[]){const p=el('p');p.append(el('strong',l.time+' · '+l.who+': '),document.createTextNode(l.text));t.append(p);}t.scrollTop=t.scrollHeight;}
function controls(){const a=active();for(const k of ['mute','hold','transfer','end'])$(k).disabled=!a;$('start').disabled=a;$('personal-start').disabled=a;$('create-custom').disabled=a;$('reply-send').disabled=!a||held;$('next-line').disabled=!a||held||page==='personal'||call?.index>=call?.scenario.lines.length;$('verify').disabled=!call?.faultApplied;$('record').disabled=!a||pendingMic||!!recording||!$('consent').checked;$('stop-record').disabled=!recording||!!recording.stopping;$('replay-voice').disabled=!a||held||page==='personal';$('test-voice').disabled=held||page==='personal';$('call-status').textContent=a?(held?'On hold':'In call'):call?.ended?'Completed':'Ready';$('hold').textContent=held?'Resume':'Hold';$('mute').textContent=muted?'Unmute':'Mute';renderScenarios();}
$('consent').onchange=controls;
function store(){return window.WIIServerLab.createStore(localStorage,window.LabDirectory);}
function start(s,personal=false){if(active()||pendingMic||recording)return;stopSpeech();clearPreview();let applied=false;if(s.fault!=='none'){if(!confirm('Apply this fictional fault to your shared server lab? It will remain until you fix or reset it.'))return;try{applied=M.applyFault(store(),window.WIIServerLab,window.LabDirectory,s.fault);}catch(e){status('Cannot apply fault: '+e.message);return;}}
 call={id:M.id(),scenario:s,started:Date.now(),lines:[],index:0,faultApplied:applied,personal,ended:false};held=muted=false;$('notes').value='';$('outcome').value='In progress';$('verification').textContent='';$('call-queue').textContent='Service Desk';$('consent').checked=false;$('rec-status').textContent='Off';$('mic-device').textContent='Microphone off';$('mic-level').value=0;micStatus('Confirm consent, press Record mic, then speak to check the input level.');document.querySelectorAll('#rubric input').forEach(x=>x.checked=false);document.querySelector('[data-pane=notes]').click();status('');preview();
 if(personal){$('caller-name').textContent=s.caller;$('caller-scenario').textContent=s.title;log('Session',s.intro);$('caller-current').textContent=s.intro;}else{lab(s.tool);const opening=M.personas[$('persona').value]+s.intro;log(s.caller,opening);$('caller-current').textContent=opening;say(opening);if(!$('transcript-enabled').checked)status('Caller: '+opening);startNoise();}controls();}
$('start').onclick=()=>start(selected);
$('personal-start').onclick=()=>start({id:'personal',title:$('personal-name').value.trim()||'Personal practice',caller:$('personal-mode').value==='partner'?'Partner role-play':'Self practice',intro:$('personal-prompt').value.trim()||'Practise a professional greeting, triage and close.',lines:[],fault:'none',tool:$('lab-tool').value},true);
function nextLine(){if(!active()||held||call.personal)return;const s=call.scenario;if(call.index>=s.lines.length)return;let msg=s.lines[call.index++];if($('difficulty').value==='Advanced')msg+=' Please explain how you know.';if($('difficulty').value==='Intermediate')msg+=' What is the next step?';log(s.caller,msg);$('caller-current').textContent=msg;say(msg);if(!$('transcript-enabled').checked)status('Caller: '+msg);controls();}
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
window.addEventListener('beforeunload',e=>{if(active()||recording||pendingMic){e.preventDefault();e.returnValue='';}});window.addEventListener('pagehide',()=>{stopSpeech();stopNoise();if(recording){stopMeter(recording);recording.stream.getTracks().forEach(t=>t.stop());}clearPreview();revoke();});
const initial=new URLSearchParams(location.search).get('tool');if(Object.hasOwn(M.tools,initial)){selected=M.scenarios.find(s=>s.tool===initial)||selected;lab(initial);}else lab(selected.tool);preview();controls();
})();

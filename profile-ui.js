(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const initials=name=>String(name||'').trim().split(/\s+/u).filter(Boolean).slice(0,2).map(word=>Array.from(word)[0].toLocaleUpperCase()).join('')||'?';
  const validAvatar=v=>typeof v==='string'&&v.length<=60000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(v);
  function avatar(prefix,name,photo){
    const fallback=$(prefix+'-avatar-initials'),img=$(prefix+'-avatar-image');
    if(!fallback||!img)return;
    fallback.textContent=initials(name);
    if(validAvatar(photo)){img.onerror=()=>{img.hidden=true;fallback.hidden=false;img.removeAttribute('src');};img.src=photo;img.hidden=false;fallback.hidden=true;}
    else{img.hidden=true;fallback.hidden=false;img.removeAttribute('src');}
  }
  async function get(path){
    const r=await fetch(path,{credentials:'same-origin',cache:'no-store'});
    const d=await r.json();if(!r.ok||!d.profile)throw Error(d.message||'Could not load your profile.');return d.profile;
  }
  function ticketProfile(){
    if(!$('ticket-account-profile'))return;
    get('/auth/profile-summary').then(p=>{
      $('ticket-profile-name').textContent=p.full_name||'Complete your profile';
      $('ticket-profile-job').textContent=p.job_title||'My Account';
      avatar('ticket',p.full_name,p.avatar);
    }).catch(()=>{/* Leave the generic My Account link available. */});
  }
  let currentAvatar='',busy=false,loading=false,generation=0,photoBusy=false;
  function status(id,message,error=false){const n=$(id);n.textContent=message;n.dataset.error=String(error);}
  function applyProfile(p){
    currentAvatar=validAvatar(p.avatar)?p.avatar:'';
    $('account-full-name').value=p.full_name||'';
    $('account-email').value=p.email||'';
    $('account-job-title').value=p.job_title||'';
    $('account-country').value=p.country_of_origin||'';
    $('account-display-name').textContent=p.full_name||'Complete your profile';
    $('account-display-job').textContent=p.job_title||'';
    $('account-email-note').textContent=p.email?'Your verified Firebase sign-in email is read-only here.':'Sign out using the navigation bar, then sign in again to sync your verified email. You can save the other profile fields now.';
    avatar('account',p.full_name,currentAvatar);
    $('account-photo-remove').disabled=!currentAvatar;
  }
  function controls(){
    $('account-save').disabled=busy||photoBusy;
    $('account-photo-input').disabled=busy||photoBusy;
    $('account-photo-remove').disabled=busy||!currentAvatar;
    for(const id of ['account-full-name','account-job-title','account-country'])$(id).disabled=busy;
  }
  async function loadAccount(){
    if(!$('account-profile-form')||loading)return;
    loading=true;
    try{
      const p=await get('/auth/profile');
      applyProfile(p);$('account-profile-form').hidden=false;
      status('profile-load-status',p.full_name&&p.country_of_origin?'':'Complete your name and country of origin to personalize your workspace.');
    }catch(e){status('profile-load-status','Unable to load your profile. Refresh the page to try again.',true);}
    finally{loading=false;}
  }
  function bindAccount(){
    const form=$('account-profile-form');if(!form)return;
    $('account-full-name').addEventListener('input',()=>avatar('account',$('account-full-name').value,currentAvatar));
    $('account-photo-remove').addEventListener('click',()=>{
      generation++;photoBusy=false;currentAvatar='';avatar('account',$('account-full-name').value,'');controls();
      status('profile-save-status','Select Save changes to remove the photo.');
    });
    $('account-photo-input').addEventListener('change',async()=>{
      const input=$('account-photo-input'),file=input.files?.[0],request=++generation;input.value='';
      if(!file)return;
      if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024){status('profile-save-status','Choose a PNG, JPEG or WebP image up to 5 MB.',true);return;}
      photoBusy=true;controls();status('profile-save-status','Preparing photo…');
      const url=URL.createObjectURL(file);
      try{
        const image=new Image();image.src=url;await image.decode();
        const w=image.naturalWidth,h=image.naturalHeight;if(!w||!h||w*h>25000000)throw Error('image');
        const size=Math.min(w,h),canvas=document.createElement('canvas');canvas.width=160;canvas.height=160;
        const ctx=canvas.getContext('2d');ctx.fillStyle='#edf5f1';ctx.fillRect(0,0,160,160);
        ctx.drawImage(image,(w-size)/2,(h-size)/2,size,size,0,0,160,160);
        const result=canvas.toDataURL('image/jpeg',.76);if(!validAvatar(result))throw Error('image');
        if(request!==generation)return;currentAvatar=result;avatar('account',$('account-full-name').value,currentAvatar);
        status('profile-save-status','Photo ready. Select Save changes.');
      }catch{if(request===generation)status('profile-save-status','Could not use this photo. Choose another image.',true);}
      finally{URL.revokeObjectURL(url);if(request===generation){photoBusy=false;controls();}}
    });
    form.addEventListener('submit',async e=>{
      e.preventDefault();if(busy||photoBusy)return;
      const full_name=$('account-full-name').value.trim(),job_title=$('account-job-title').value.trim(),country_of_origin=$('account-country').value.trim();
      if(!full_name||!job_title||!country_of_origin||[full_name,job_title,country_of_origin].some(v=>v.length>100||/[\x00-\x1f\x7f]/.test(v))){status('profile-save-status','Enter a name, job title and country of origin within the limits.',true);return;}
      busy=true;controls();status('profile-save-status','Saving…');
      try{
        const r=await fetch('/auth/profile',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({full_name,job_title,country_of_origin,avatar:currentAvatar})});
        const d=await r.json();if(!r.ok||!d.profile)throw Error(d.message||'Could not save your profile.');
        applyProfile(d.profile);status('profile-load-status','');status('profile-save-status','Profile saved. Your ticket workspace will show the updated information.');
      }catch(e){status('profile-save-status',e.message||'Unable to save your profile.',true);}
      finally{busy=false;controls();}
    });
  }
  window.WiiProfile={loadAccount};
  bindAccount();ticketProfile();
})();

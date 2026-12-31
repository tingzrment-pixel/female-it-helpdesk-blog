(function () {
    // Resume only the currently authenticated account. Do not store personal data in browser storage.
    const resumeEligible = !document.body.hasAttribute('data-wii-no-resume') && !/^\/(?:account|welcome)(?:\.html)?\/?$/.test(location.pathname);
    let lastSaved = '', resumeTag = null, pending = Promise.resolve();
    const currentScreen = () => location.pathname + location.search + location.hash;
    const resumeReady = resumeEligible ? fetch('/auth/status',{credentials:'same-origin',cache:'no-store'}).then(async response => {
        if(response.ok){const data=await response.json();if(data.signedIn)resumeTag=data.resumeTag||null;}
    }).catch(()=>{}) : Promise.resolve();
    function rememberScreen() {
        if(!resumeEligible)return Promise.resolve();
        const screen=currentScreen();
        pending=pending.then(()=>resumeReady).then(async()=>{
            if(!resumeTag||screen===lastSaved)return;
            const response=await fetch('/auth/resume',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({screen,resumeTag}),keepalive:true});
            if(response.ok)lastSaved=screen;
            else if(response.status===401)resumeTag=null;
        }).catch(()=>{});
        return pending;
    }
    if(resumeEligible){
        rememberScreen();
        window.addEventListener('hashchange',rememberScreen);
        window.addEventListener('popstate',rememberScreen);
        // Carousel and reference paging change URL without a hashchange event.
        for(const method of ['pushState','replaceState']){
            const original=history[method];
            history[method]=function(...args){const result=original.apply(this,args);rememberScreen();return result;};
        }
    }
    // Shared logout action also supports standalone practice interfaces.
    async function signOut(button) {
        if (button.disabled) return;
        button.disabled = true;
        try {
            await rememberScreen();
            const response = await fetch('/auth/logout', {method:'POST', credentials:'same-origin', headers:{'Content-Type':'application/json'}, body:'{}'});
            if (!response.ok) throw new Error('Sign out failed');
            location.assign('/');
        } catch {
            button.disabled = false;
            window.alert('Unable to sign out. Please try again.');
        }
    }
    async function accountStatus() {
        try {
            const response = await fetch('/auth/status', {credentials:'same-origin', cache:'no-store'});
            return response.ok ? await response.json() : null;
        } catch { return null; }
    }
    async function isSignedIn() { const status = await accountStatus(); return status ? status.signedIn === true : null; }
    const embedded = window.self !== window.top || document.documentElement.classList.contains('wii-lab-embed');
    const dedicated = document.querySelectorAll('[data-wii-signout]');
    // Full-size website pages get one common header. Embedded workstation views retain their own controls.
    if (embedded) {
        for (const button of dedicated) button.addEventListener('click', () => signOut(button));
        if (dedicated.length) isSignedIn().then(active => { if (active === true) for (const button of dedicated) button.hidden = false; });
        return;
    }
    let nav = document.querySelector('body > nav');
    if (!nav) {
        nav = document.createElement('nav');
        const newBrand = document.createElement('a');
        newBrand.className = 'brand';
        newBrand.href = '/';
        const mark = document.createElement('b');
        mark.textContent = 'WII';
        const name = document.createElement('span');
        name.textContent = 'Women In IT';
        const tagline = document.createElement('small');
        tagline.textContent = 'LEARN · GROW · BELONG';
        name.appendChild(tagline);
        newBrand.appendChild(mark);
        newBrand.appendChild(name);
        const newLinks = document.createElement('div');
        newLinks.className = 'row';
        nav.appendChild(newBrand);
        nav.appendChild(newLinks);
        document.body.prepend(nav);
    }
    const links = nav.querySelector('.row');
    if (!links || nav.classList.contains('wii-permanent-nav')) return;
    for (const button of dedicated) button.hidden = true;
    nav.classList.add('wii-permanent-nav','wii-unified-nav');
    nav.setAttribute('data-wii-global','');
    nav.setAttribute('aria-label','Main navigation');
    links.classList.add('wii-permanent-links');
    nav.querySelectorAll('.menu-toggle').forEach(button => button.remove());
    const current = location.pathname.replace(/\.html$/, '').replace(/\/$/, '').replace(/\/index$/, '') || '/';
    const svg = path => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>';
    const brand = nav.querySelector('.brand');
    if (brand) {
        brand.href = '/';
        brand.setAttribute('aria-label', 'Women in IT — Home');
    }
    links.replaceChildren();
    links.id = 'site-links';
    links.setAttribute('aria-label', 'Main navigation');

    const landing = document.createElement('a');
    landing.href = '/';
    landing.className = 'wii-landing-link';
    landing.textContent = 'Home';
    if (current === '/' || current === '/welcome') landing.setAttribute('aria-current', 'page');
    links.appendChild(landing);
    const home = document.createElement('button');
    home.type = 'button';
    home.className = 'wii-home-toggle';
    home.id = 'wii-home-toggle';
    home.innerHTML = '<span>Tools</span>' + svg('<path d="m6 9 6 6 6-6"/>');
    home.setAttribute('aria-expanded', 'false');
    home.setAttribute('aria-controls', 'wii-home-dropdown');
    home.setAttribute('aria-label', 'Tools navigation');
    home.title = 'Open tools menu';
    links.appendChild(home);

    const search = document.createElement('a');
    search.href = '/reference';
    search.innerHTML = svg('<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>') + '<span class="search-label">Search</span>';
    search.setAttribute('aria-label', 'Search the knowledge base');
    search.title = 'Search the knowledge base';
    if (current === '/reference') search.setAttribute('aria-current', 'page');
    links.appendChild(search);
    const action = document.createElement('button');
    action.type = 'button';
    action.className = 'wii-home-account';
    let accountActive = document.body.dataset.homeAuth === 'signed-in', ownerActive = false;
    action.textContent = accountActive ? 'Sign out' : 'Sign in';
    action.disabled = true; // Wait for the server role before allowing the initial action.
    action.addEventListener('click', async () => {
        if (ownerActive) {
            if (!ownerPanel.hidden) { setOwnerOpen(false); return; }
            const status = await refreshAccount();
            if (status?.signedIn === true && status.isAdmin === true && ownerActive) setOwnerOpen(true);
            return;
        }
        if (accountActive) signOut(action);
        else location.assign('/account');
    });
    links.appendChild(action);

    const panel = document.createElement('div');
    panel.id = 'wii-home-dropdown';
    panel.className = 'wii-home-dropdown';
    panel.hidden = true;
    panel.setAttribute('aria-label', 'Explore Women in IT');
    const items = [
        {label:'Practice', href:'/practice', icon:'<rect x="3" y="3" width="18" height="13" rx="2"/><path d="M8 21h8m-4-5v5"/>'},
        {label:'Learning Path', href:'/learning', icon:'<path d="m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5"/>'},
        {label:'Mission and Vision', href:'/mission-vision', icon:'<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>'},
        {label:'Login or Sign up', href:'/account', icon:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2z"/>'}
    ];
    for (const item of items) {
        const link = document.createElement('a');
        link.href = item.href;
        link.innerHTML = svg(item.icon);
        const title = document.createElement('h4');
        title.textContent = item.label;
        link.appendChild(title);
        if (current === item.href) link.setAttribute('aria-current', 'page');
        link.addEventListener('click', () => setOpen(false));
        panel.appendChild(link);
    }
    nav.appendChild(panel);
    const accountLink = panel.querySelector('a[href="/account"]');
    const logout = document.createElement('button');
    logout.type = 'button';
    logout.className = 'wii-menu-signout';
    logout.innerHTML = svg('<path d="M10 17l5-5-5-5m5 5H3m9-8h8v16h-8"/>') + '<span>Sign out</span>';
    logout.addEventListener('click', () => signOut(logout));
    // This detached menu is only mounted after the server confirms the owner UID.
    // The actual route independently authorizes every request; visibility is not security.
    const ownerPanel = document.createElement('div');
    ownerPanel.id = 'wii-owner-menu';
    ownerPanel.className = 'wii-owner-menu';
    ownerPanel.hidden = true;
    ownerPanel.setAttribute('aria-label','Administrator account');
    const ownerIdentity = document.createElement('div');
    ownerIdentity.className = 'wii-owner-identity';
    ownerIdentity.innerHTML = '<span class="wii-owner-avatar" aria-hidden="true">'+svg('<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2z"/>')+'</span><div><strong>My account</strong><small>Website Administrator</small></div>';
    ownerPanel.appendChild(ownerIdentity);
    function ownerLink(label,href,icon) {
        const link=document.createElement('a');
        link.href=href;
        link.innerHTML=svg(icon);
        const text=document.createElement('span');
        text.textContent=label;
        link.appendChild(text);
        link.addEventListener('click',()=>setOwnerOpen(false));
        ownerPanel.appendChild(link);
        return link;
    }
    ownerLink('My account','/account','<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2z"/>');
    const adminLink=ownerLink('Administration Dashboard','/administration','<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>');
    adminLink.className='wii-owner-admin-link';
    const ownerLogout=document.createElement('button');
    ownerLogout.type='button';
    ownerLogout.innerHTML=svg('<path d="M10 17l5-5-5-5m5 5H3m9-8h8v16h-8"/>')+'<span>Sign out</span>';
    ownerLogout.addEventListener('click',()=>signOut(ownerLogout));
    ownerPanel.appendChild(ownerLogout);
    let profileGeneration=0;
    function resetOwnerIdentity(){
        ownerIdentity.querySelector('strong').textContent='My account';
        ownerIdentity.querySelector('.wii-owner-avatar').innerHTML=svg('<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2z"/>');
    }
    function loadOwnerIdentity(){
        const generation=++profileGeneration;
        fetch('/auth/profile-summary',{credentials:'same-origin',cache:'no-store'}).then(async r=>{
            if(!r.ok)return;
            const data=await r.json();
            if(!ownerActive||generation!==profileGeneration)return;
            const name=typeof data.profile?.full_name==='string'?data.profile.full_name.trim():'';
            if(!name)return;
            ownerIdentity.querySelector('strong').textContent=name;
            ownerIdentity.querySelector('.wii-owner-avatar').textContent=name.split(/\s+/u).filter(Boolean).slice(0,2).map(w=>Array.from(w)[0].toLocaleUpperCase()).join('');
        }).catch(()=>{});
    }
    function setOwnerOpen(open,focus=false){
        ownerPanel.hidden=!(open&&ownerActive);
        if(ownerActive)action.setAttribute('aria-expanded',String(!ownerPanel.hidden));
        if(!ownerPanel.hidden)setOpen(false);
        if(focus)action.focus();
    }
    function setAccount(active,admin=false) {
        accountActive = active;
        const wasOwner=ownerActive;
        ownerActive=active&&admin===true;
        if(ownerActive){
            action.innerHTML=svg('<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2z"/>')+'<span>My account</span>'+svg('<path d="m6 9 6 6 6-6"/>');
            action.setAttribute('aria-controls',ownerPanel.id);
            action.setAttribute('aria-expanded',String(!ownerPanel.hidden));
            if(!nav.contains(ownerPanel))nav.appendChild(ownerPanel);
            if(!wasOwner)loadOwnerIdentity();
        }else{
            profileGeneration++;
            resetOwnerIdentity();
            setOwnerOpen(false);
            ownerPanel.remove();
            action.removeAttribute('aria-controls');
            action.removeAttribute('aria-expanded');
            action.textContent=active?'Sign out':'Sign in';
        }
        if (accountLink) accountLink.querySelector('h4').textContent = active ? 'My account' : 'Login or Sign up';
        if (active) {
            if (!panel.contains(logout)) panel.appendChild(logout);
            panel.classList.add('wii-signed-in');
        } else {
            logout.remove();
            panel.classList.remove('wii-signed-in');
        }
    }

    let accountRequest=0;
    async function refreshAccount() {
        const request=++accountRequest;
        const status=await accountStatus();
        if(request!==accountRequest)return null;
        if(status)setAccount(status.signedIn===true,status.isAdmin===true);
        else if(ownerActive)setOwnerOpen(false);
        return status;
    }
    setAccount(accountActive);
    refreshAccount().finally(() => { action.disabled = false; });
    window.addEventListener('pageshow',event=>{if(event.persisted)refreshAccount();});

    function setOpen(open, focus = false) {
        panel.hidden = !open;
        home.setAttribute('aria-expanded', String(open));
        if (open) { setOwnerOpen(false); refreshAccount(); }
        if (focus) home.focus();
    }
    home.addEventListener('click', () => setOpen(panel.hidden));
    document.addEventListener('click', event => {
        if (!nav.contains(event.target)) { if(!panel.hidden)setOpen(false); if(!ownerPanel.hidden)setOwnerOpen(false); }
    });
    nav.addEventListener('keydown', event => {
        if(event.key==='Escape'&&!ownerPanel.hidden){event.preventDefault();setOwnerOpen(false,true);return;}
        if (event.key === 'Escape' && !panel.hidden) {
            event.preventDefault();
            setOpen(false, true);
        }
        if (event.key === 'ArrowDown' && event.target === home) {
            event.preventDefault();
            setOpen(true);
            panel.querySelector('a')?.focus();
        }
    });
    nav.addEventListener('focusout', event => {
        if (event.relatedTarget && !nav.contains(event.relatedTarget)) {setOpen(false);setOwnerOpen(false);}
    });

    // Original, deterministic geometric mesh. No stock artwork or external request.
    function applyNetworkBackground() {
        document.body.classList.add('wii-network-background');
        if (current === '/exam-prep') document.body.classList.add('wii-network-dark-workspace');
        const canvas = document.createElement('canvas');
        canvas.width = 1440;
        canvas.height = 900;
        const ctx = canvas.getContext?.('2d');
        if (!ctx) return;
        let seed = 982103;
        const random = () => { seed = (Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; };
        const points = [];
        for (let i=0;i<140;i++) {
            const y = random()*940-20;
            const left = 950 - y*.85 + 60*Math.sin(y/100);
            const x = left + random()*(1470-left);
            const hue = 282 - Math.min(1,y/900)*103;
            const density = Math.max(.24,Math.min(1,(x-left+100)/400));
            points.push({x,y,hue,density,r:1.1+random()**2*5});
        }
        for (let i=0;i<points.length;i++) {
            const a = points[i];
            const nearby = points.map((b,j)=>({b,j,d:Math.hypot(a.x-b.x,a.y-b.y)}))
                .filter(n=>n.j!==i && n.d<190).sort((x,y)=>x.d-y.d).slice(0,4);
            for (const {b,j,d} of nearby) {
                if (j<i) continue;
                ctx.strokeStyle = 'hsla('+a.hue+',58%,55%,'+((.08+.1*(1-d/190))*a.density)+')';
                ctx.lineWidth=1;
                ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
            }
        }
        for (const a of points) {
            ctx.fillStyle='hsla('+a.hue+',64%,49%,'+(.25+.25*a.density)+')';
            ctx.beginPath();ctx.arc(a.x,a.y,a.r,0,Math.PI*2);ctx.fill();
        }
        document.body.style.setProperty('--wii-network-bg','url("'+canvas.toDataURL('image/png')+'")');
    }
    applyNetworkBackground();

    const style = document.createElement('style');
    style.id = 'wii-icon-navigation-style';
    style.textContent = `
        body > nav.wii-permanent-nav {
            display:flex !important; align-items:center !important; justify-content:space-between !important;
            flex-wrap:wrap !important; gap:10px !important; padding-block:5px !important; position:relative !important; z-index:40 !important; overflow:visible !important;
        }
        body > nav.wii-permanent-nav .wii-permanent-links {
            display:flex !important; position:static !important; visibility:visible !important;
            opacity:1 !important; transform:none !important; align-items:center !important;
            justify-content:flex-end !important; flex-wrap:nowrap !important; flex:0 0 auto !important;
            width:auto !important; max-width:none !important; height:auto !important; max-height:none !important;
            overflow:visible !important; padding:3px !important; margin:0 0 0 auto !important; gap:4px !important;
            border:1px solid #d9e7e1 !important; border-radius:10px !important;
            box-shadow:0 4px 13px #144b4220 !important; background:#fff !important;
        }
        body > nav.wii-permanent-nav .wii-permanent-links > :is(a,button) {
            display:flex !important; flex-direction:row !important; align-items:center !important; justify-content:center !important;
            gap:5px !important; color:#176c62 !important; background:transparent !important; font:650 12px/1.3 system-ui,sans-serif !important;
            text-transform:none !important; letter-spacing:normal !important; white-space:nowrap !important;
            padding:6px 10px !important; margin:0 !important; border:0 !important; border-radius:6px !important;
            text-decoration:none !important; min-height:34px !important; cursor:pointer !important;
        }
        body > nav.wii-permanent-nav .wii-permanent-links > .wii-home-toggle,
        body > nav.wii-permanent-nav .wii-permanent-links > a:is(:hover,:focus-visible,[aria-current]) {
            background:#08766a !important; color:#fff !important;
        }
        body > nav.wii-permanent-nav .wii-permanent-links svg {display:block !important;width:18px !important;height:18px !important;margin:0 !important;flex-shrink:0 !important;color:inherit !important;}
        body > nav.wii-permanent-nav .wii-home-toggle svg:last-child {width:12px !important;height:12px !important;transition:transform .16s;}
        body > nav.wii-permanent-nav .wii-home-toggle[aria-expanded="true"] svg:last-child {transform:rotate(180deg);}
        body > nav.wii-permanent-nav .search-label {position:absolute !important;width:1px !important;height:1px !important;overflow:hidden !important;clip-path:inset(50%) !important;white-space:nowrap !important;}
        body > nav.wii-permanent-nav .wii-home-dropdown {
            position:absolute !important; top:100%; left:max(4%,calc((100% - 1280px)/2)); right:max(4%,calc((100% - 1280px)/2));
            display:grid !important; grid-template-columns:repeat(4,minmax(0,1fr)); padding:4px; gap:0;
            background:#fff; border:1px solid #c9e0d7; border-radius:0 0 12px 12px;
            box-shadow:0 15px 25px -12px #194d4350; z-index:50; margin:0;
        }
        body > nav.home-nav.wii-permanent-nav .wii-home-dropdown {left:0;right:0;}
        body > nav.wii-permanent-nav .wii-home-dropdown[hidden] {display:none !important;}
        body > nav.wii-permanent-nav .wii-home-dropdown > :is(a,button) {
            display:flex !important; align-items:center !important; justify-content:center !important; gap:8px;
            text-decoration:none !important; color:#17403c; background:transparent; border-radius:6px;
            margin:0; padding:8px 9px; min-width:0; min-height:40px;
        }
        body > nav.wii-permanent-nav .wii-home-dropdown > * + * {border-left:1px solid #dce8e2;}
        body > nav.wii-permanent-nav .wii-home-dropdown :is(h4,.wii-menu-signout span) {font:700 14px/1.25 system-ui,sans-serif !important; color:inherit !important; margin:0 !important; letter-spacing:normal !important; text-transform:none !important; text-align:left;}
        body > nav.wii-permanent-nav .wii-home-dropdown svg {width:20px !important;height:20px !important;flex:none;color:#08766a;}
        body > nav.wii-permanent-nav .wii-home-dropdown > :is(a,button):is(:hover,:focus-visible,[aria-current]) {background:#e2f1eb;color:#095a50;}
        body > nav.wii-permanent-nav :is(.wii-permanent-links,.wii-home-dropdown) :is(a,button):focus-visible {outline:2px solid #127569;outline-offset:2px;}
        .wii-menu-signout {font:inherit!important;cursor:pointer;border:0;min-width:0!important;}
        .wii-menu-signout:disabled {opacity:.6;cursor:wait;}

        /* Detached, owner-only account menu. Ordinary navigation rules are unchanged. */
        body > nav.wii-permanent-nav .wii-owner-menu {
            position:absolute!important;top:100%!important;right:clamp(12px,2.35vw,32px)!important;
            width:min(300px,calc(100vw - 24px))!important;box-sizing:border-box!important;
            padding:12px!important;border:1px solid #bad7ca!important;background:#fff!important;
            border-radius:0 0 12px 12px!important;box-shadow:0 12px 26px #194d4338!important;z-index:60!important;
            display:flex!important;flex-direction:column!important;gap:4px!important;
        }
        body > nav.wii-permanent-nav .wii-owner-menu[hidden]{display:none!important;}
        body > nav.wii-permanent-nav .wii-owner-menu .wii-owner-identity{display:flex;align-items:center;gap:10px;padding:8px 6px 12px;border-bottom:1px solid #dce8e2;margin-bottom:3px;text-align:left;color:#153d38;}
        body > nav.wii-permanent-nav .wii-owner-menu .wii-owner-identity strong{font:700 14px/1.3 system-ui,sans-serif;display:block;overflow-wrap:anywhere;}
        body > nav.wii-permanent-nav .wii-owner-menu .wii-owner-identity small{font:12px/1.3 system-ui,sans-serif;color:#47766c;display:block;margin-top:3px;}
        body > nav.wii-permanent-nav .wii-owner-avatar{width:42px;height:42px;border-radius:50%;display:grid;place-items:center;flex:none;background:#cce8dc;color:#153d38;font:700 15px system-ui,sans-serif;}
        body > nav.wii-permanent-nav .wii-owner-menu > :is(a,button){box-sizing:border-box!important;display:flex!important;align-items:center!important;justify-content:flex-start!important;gap:9px!important;width:100%!important;min-height:43px!important;padding:9px 10px!important;margin:0!important;border:0!important;border-radius:7px!important;background:#fff!important;color:#153d38!important;text-decoration:none!important;text-transform:none!important;letter-spacing:normal!important;font:600 14px/1.3 system-ui,sans-serif!important;cursor:pointer!important;text-align:left!important;}
        body > nav.wii-permanent-nav .wii-owner-menu > .wii-owner-admin-link{background:#dcefe5!important;}
        body > nav.wii-permanent-nav .wii-owner-menu > :is(a,button):is(:hover,:focus-visible){background:#cce8dc!important;outline-offset:2px;}
        body > nav.wii-permanent-nav .wii-owner-menu svg,body > nav.wii-permanent-nav .wii-home-account[aria-controls="wii-owner-menu"] svg{width:19px!important;height:19px!important;flex:none;}
        body > nav.wii-permanent-nav .wii-home-account[aria-controls="wii-owner-menu"] {display:flex!important;align-items:center!important;gap:6px!important;}
        @media(max-width:420px){body > nav.wii-permanent-nav .wii-home-account[aria-controls="wii-owner-menu"] svg:first-child{display:none!important;}}

        @media(min-width:761px) {body > nav.wii-permanent-nav .wii-home-dropdown.wii-signed-in {grid-template-columns:repeat(5,minmax(0,1fr));}}
        @media(max-width:760px) {
            body > nav.wii-permanent-nav .wii-home-dropdown {grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;}
            body > nav.wii-permanent-nav .wii-home-dropdown > :is(a,button) {justify-content:flex-start;padding:8px 9px;min-height:44px;}
            body > nav.wii-permanent-nav .wii-home-dropdown > * + * {border-left:0;}
            body > nav.wii-permanent-nav .wii-home-dropdown :is(h4,.wii-menu-signout span) {font-size:14px !important;}
        }
        @media(max-width:420px) {
            body > nav.wii-permanent-nav .wii-permanent-links > :is(a,button) {padding:6px 8px !important;font-size:12px !important;}
            body > nav.wii-permanent-nav .wii-home-dropdown svg {width:20px !important;height:20px !important;}
            body > nav.wii-permanent-nav .wii-home-dropdown > :is(a,button) {gap:7px;}
        }
        @media(pointer:coarse) {
            body > nav.wii-permanent-nav .wii-permanent-links > :is(a,button) {min-height:44px !important;min-width:44px !important;}
            body > nav.wii-permanent-nav .wii-home-dropdown > :is(a,button) {min-height:44px;}
        }
        @media(prefers-reduced-motion:reduce) {body > nav.wii-permanent-nav .wii-home-toggle svg:last-child {transition:none;}}

        body.wii-network-background {
            background-color:#fff!important;background-image:var(--wii-network-bg,none)!important;
            background-repeat:no-repeat!important;background-position:right bottom!important;
            background-size:cover!important;background-attachment:fixed!important;
        }
        body.wii-network-background > main,
        body.wii-network-background .ticket-main {background-color:transparent!important;background-image:none!important;}
        /* Keep the dark exam-training workspace readable over the light outer background. */
        body.wii-network-background.wii-network-dark-workspace > :is(header,main,footer) {background-color:#101919!important;}
        body.wii-network-background.dashboard-home > main::before,
        body.wii-network-background.dashboard-home > main::after {display:none!important;}
        @media(max-width:640px) {
            body.wii-network-background {background-size:auto 100vh!important;background-position:right top!important;}
        }
        /* Identical Home navigation styling, isolated from page and simulator CSS. */
        @media all {
            body > nav.wii-permanent-nav.wii-unified-nav[data-wii-global][data-wii-global] {color-scheme:light!important;box-sizing:border-box!important;width:100%!important;max-width:none!important;min-height:61px!important;margin:0!important;padding:10px clamp(16px,2.35vw,32px)!important;border:0!important;border-bottom:1px solid #cde2da!important;border-radius:0!important;background:#fbf8f4!important;box-shadow:0 2px 9px #173e3910!important;top:auto!important;left:auto!important;right:auto!important;flex:0 0 auto!important;}
            body > nav.wii-permanent-nav.wii-unified-nav[data-wii-global][data-wii-global] > .brand {display:flex!important;align-items:center!important;gap:8px!important;font:650 15px/1.2 system-ui,sans-serif!important;letter-spacing:normal!important;color:#123c34!important;text-decoration:none!important;white-space:nowrap!important;margin:0!important;padding:0!important;background:none!important;border:0!important;max-width:none!important;}
            body > nav.wii-permanent-nav.wii-unified-nav[data-wii-global][data-wii-global] > .brand b {display:grid!important;place-items:center!important;box-sizing:border-box!important;background:#21796c!important;color:white!important;border-radius:7px!important;width:38px!important;height:38px!important;font:800 14px/1 system-ui,sans-serif!important;letter-spacing:0!important;padding:0!important;margin:0!important;}
            body > nav.wii-permanent-nav.wii-unified-nav[data-wii-global][data-wii-global] > .brand span {display:block!important;border-left:0!important;padding-left:0!important;}
            body > nav.wii-permanent-nav.wii-unified-nav[data-wii-global][data-wii-global] > .brand small {display:block!important;font:550 8px/1.2 system-ui,sans-serif!important;letter-spacing:.065em!important;color:#123c34!important;margin-top:3px!important;}
            body > nav.wii-permanent-nav.wii-unified-nav[data-wii-global][data-wii-global] .wii-permanent-links {border:0!important;box-shadow:none!important;background:transparent!important;gap:clamp(5px,1.35vw,19px)!important;padding:0!important;}
            body > nav.wii-permanent-nav.wii-unified-nav[data-wii-global][data-wii-global] .wii-permanent-links > :is(a,button) {box-sizing:border-box!important;background:transparent!important;color:#163c35!important;border-radius:0!important;position:relative!important;font:650 13px/1.3 system-ui,sans-serif!important;padding:8px 10px!important;min-width:0!important;box-shadow:none!important;}
            body > nav.wii-permanent-nav.wii-unified-nav[data-wii-global][data-wii-global] .wii-permanent-links > .wii-landing-link::after {content:none!important;}
            body > nav.wii-permanent-nav.wii-unified-nav[data-wii-global][data-wii-global] .wii-permanent-links > a[aria-current="page"]::after {content:""!important;height:3px;position:absolute;bottom:1px;left:9px;right:9px;background:#08766a;border-radius:3px;}
            body > nav.wii-permanent-nav.wii-unified-nav[data-wii-global][data-wii-global] .wii-permanent-links > .wii-home-account {background:#075448!important;color:white!important;border-radius:8px!important;padding-inline:17px!important;}
            body > nav.wii-permanent-nav.wii-unified-nav[data-wii-global][data-wii-global] .wii-permanent-links > :is(a,button):hover {color:#08766a!important;background:#e6f3ed!important;}
            body > nav.wii-permanent-nav.wii-unified-nav[data-wii-global][data-wii-global] .wii-permanent-links > .wii-home-account:hover {background:#13796b!important;color:white!important;}
            body > nav.wii-permanent-nav.wii-unified-nav[data-wii-global][data-wii-global] .search-label {position:static!important;width:auto!important;height:auto!important;overflow:visible!important;clip-path:none!important;}
            body > nav.wii-permanent-nav.wii-unified-nav[data-wii-global][data-wii-global] .wii-home-dropdown {box-sizing:border-box!important;left:clamp(16px,2.35vw,32px)!important;right:clamp(16px,2.35vw,32px)!important;width:auto!important;max-width:none!important;position:absolute!important;top:100%!important;border-top:0!important;box-shadow:0 15px 25px -12px #194d4350!important;}
            body > nav.wii-permanent-nav.wii-unified-nav[data-wii-global][data-wii-global] .wii-home-dropdown > :is(a,button) {box-sizing:border-box!important;border:0!important;box-shadow:none!important;text-transform:none!important;letter-spacing:normal!important;white-space:normal!important;min-width:0!important;max-width:none!important;font:700 14px/1.25 system-ui,sans-serif!important;color:#17403c!important;background:transparent!important;padding:8px 9px!important;}
            body > nav.wii-permanent-nav.wii-unified-nav[data-wii-global][data-wii-global] .wii-home-dropdown > * + * {border-left:1px solid #dce8e2!important;}
            body > nav.wii-permanent-nav.wii-unified-nav[data-wii-global][data-wii-global] .wii-home-dropdown > :is(a,button):is(:hover,:focus-visible,[aria-current]) {background:#e2f1eb!important;color:#095a50!important;}
            body > nav.wii-permanent-nav.wii-unified-nav[data-wii-global][data-wii-global] .wii-home-dropdown[hidden] {display:none!important;}
        }
        @media(max-width:760px) {
            body > nav.wii-permanent-nav.wii-unified-nav[data-wii-global][data-wii-global] .wii-home-dropdown > * + * {border-left:0!important;}
            body > nav.wii-permanent-nav.wii-unified-nav[data-wii-global][data-wii-global] .wii-home-dropdown > :is(a,button) {justify-content:flex-start!important;}
        }
        @media(max-width:640px) {
            body > nav.wii-permanent-nav.wii-unified-nav[data-wii-global][data-wii-global] {justify-content:center!important;gap:5px!important;padding:8px 12px!important;}
            body > nav.wii-permanent-nav.wii-unified-nav[data-wii-global][data-wii-global] .wii-permanent-links {margin:0 auto!important;justify-content:center!important;width:100%!important;gap:3px!important;}
            body > nav.wii-permanent-nav.wii-unified-nav[data-wii-global][data-wii-global] > .brand {font-size:15px!important;}
            body > nav.wii-permanent-nav.wii-unified-nav[data-wii-global][data-wii-global] > .brand b {height:35px!important;width:35px!important;font-size:13px!important;}
            body > nav.wii-permanent-nav.wii-unified-nav[data-wii-global][data-wii-global] > .brand small {font-size:7px!important;}
            body > nav.wii-permanent-nav.wii-unified-nav[data-wii-global][data-wii-global] .wii-permanent-links > :is(a,button) {font-size:12px!important;padding:6px 8px!important;}
            body > nav.wii-permanent-nav.wii-unified-nav[data-wii-global][data-wii-global] .wii-permanent-links > .wii-home-account {padding-inline:12px!important;}
        }
    `;
    document.head.appendChild(style);
})();

(function () {
    // Resume only the currently authenticated account. Do not store personal data in browser storage.
    const resumeEligible = !/^\/(?:account|welcome)(?:\.html)?\/?$/.test(location.pathname);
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
    async function isSignedIn() {
        try {
            const response = await fetch('/auth/status', {credentials:'same-origin', cache:'no-store'});
            return response.ok && (await response.json()).signedIn === true;
        } catch { return null; }
    }
    const dedicated = document.querySelectorAll('[data-wii-signout]');
    if (dedicated.length) {
        for (const button of dedicated) button.addEventListener('click', () => signOut(button));
        isSignedIn().then(active => { if (active === true) for (const button of dedicated) button.hidden = false; });
    }
    const nav = document.querySelector('body > nav');
    if (!nav) return;
    const links = nav.querySelector('.row');
    if (!links || nav.classList.contains('wii-permanent-nav')) return;

    nav.classList.add('wii-permanent-nav');
    links.classList.add('wii-permanent-links');
    nav.querySelectorAll('.menu-toggle').forEach(button => button.remove());
    const homePage = document.body.classList.contains('dashboard-home') && nav.classList.contains('home-nav');
    const current = location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/';
    const svg = path => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>';
    const homeIcon = '<path d="m3 10 9-7 9 7v10h-6v-6H9v6H3z"/>';
    const brand = nav.querySelector('.brand');
    if (brand) {
        brand.href = '/';
        brand.setAttribute('aria-label', 'Women in IT — Home');
    }
    links.replaceChildren();
    links.id = 'site-links';
    links.setAttribute('aria-label', 'Main navigation');

    if (homePage) {
        const landing = document.createElement('a');
        landing.href = '/';
        landing.className = 'wii-landing-link';
        landing.textContent = 'Home';
        landing.setAttribute('aria-current', 'page');
        links.appendChild(landing);
    }
    const home = document.createElement('button');
    home.type = 'button';
    home.className = 'wii-home-toggle';
    home.id = 'wii-home-toggle';
    home.innerHTML = svg(homeIcon) + '<span>Home</span>' + svg('<path d="m6 9 6 6 6-6"/>');
    home.setAttribute('aria-expanded', 'false');
    home.setAttribute('aria-controls', 'wii-home-dropdown');
    home.setAttribute('aria-label', 'Home navigation');
    home.title = 'Click to open menu; double-click to return Home';
    if (homePage) {
        home.innerHTML = '<span>Tools</span>' + svg('<path d="m6 9 6 6 6-6"/>');
        home.setAttribute('aria-label', 'Tools navigation');
        home.title = 'Open tools menu';
    }
    links.appendChild(home);

    const search = document.createElement('a');
    search.href = '/reference';
    search.innerHTML = svg('<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>') + '<span class="search-label">Search</span>';
    search.setAttribute('aria-label', 'Search the knowledge base');
    search.title = 'Search the knowledge base';
    if (current === '/reference') search.setAttribute('aria-current', 'page');
    links.appendChild(search);
    if (homePage) {
        if (document.body.dataset.homeAuth === 'signed-in') {
            const action = document.createElement('button');
            action.type = 'button';
            action.className = 'wii-home-account';
            action.textContent = 'Sign out';
            action.addEventListener('click', () => signOut(action));
            links.appendChild(action);
        } else {
            const action = document.createElement('a');
            action.href = '/account';
            action.className = 'wii-home-account';
            action.textContent = 'Sign in';
            links.appendChild(action);
        }
    }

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
    async function refreshAccount() {
        const active = await isSignedIn();
        if (active === null) return;
        if (accountLink) accountLink.querySelector('h4').textContent = active ? 'My account' : 'Login or Sign up';
        if (active) {
            if (!panel.contains(logout)) panel.appendChild(logout);
            panel.classList.add('wii-signed-in');
        } else {
            logout.remove();
            panel.classList.remove('wii-signed-in');
        }
    }

    function setOpen(open, focus = false) {
        panel.hidden = !open;
        home.setAttribute('aria-expanded', String(open));
        if (open) refreshAccount();
        if (focus) home.focus();
    }
    home.addEventListener('click', () => setOpen(panel.hidden));
    if (!homePage) home.addEventListener('dblclick', event => {
        event.preventDefault();
        setOpen(false);
        location.assign('/');
    });
    document.addEventListener('click', event => {
        if (!panel.hidden && !nav.contains(event.target)) setOpen(false);
    });
    nav.addEventListener('keydown', event => {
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
        if (event.relatedTarget && !nav.contains(event.relatedTarget)) setOpen(false);
    });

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
    `;
    document.head.appendChild(style);
})();

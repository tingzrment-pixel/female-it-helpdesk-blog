(function () {
    const nav = document.querySelector('body > nav');
    if (!nav) return;

    const links = nav.querySelector('.row');
    if (!links) return;

    nav.classList.add('wii-permanent-nav');
    links.classList.add('wii-permanent-links');

    nav.querySelectorAll('.menu-toggle').forEach(
        button => button.remove()
    );

    const items = [
        { label: 'Home', href: '/', icon: '<path d="m3 10 9-7 9 7v10h-6v-6H9v6H3z"/>' },
        { label: 'Search', href: '/reference', icon: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>' }
    ];
    const current = location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/';
    links.replaceChildren();
    links.id = 'site-links';
    links.setAttribute('aria-label', 'Main navigation');

    items.forEach(item => {
        const link = document.createElement('a');

        link.href = item.href;

        link.innerHTML =
            '<svg viewBox="0 0 24 24" ' +
            'fill="none" stroke="currentColor" ' +
            'stroke-width="1.8" stroke-linecap="round" ' +
            'stroke-linejoin="round" aria-hidden="true">' +
            item.icon +
            '</svg>';

        const label = document.createElement('span');
        label.textContent = item.label;
        link.appendChild(label);

        if (item.label === 'Search') {
            link.setAttribute('aria-label', 'Search the knowledge base');
            link.setAttribute('title', 'Search the knowledge base');
            label.className = 'search-label';
        }
        const active = (item.label === 'Home' && (current === '/' || current === '/index')) ||
            (item.label === 'Search' && current === '/reference');
        if (active) {
            link.setAttribute('aria-current', 'page');
        }

        links.appendChild(link);
    });

    const style = document.createElement('style');
    style.id = 'wii-icon-navigation-style';

    style.textContent = `
        body > nav.wii-permanent-nav {
            display:flex !important; align-items:center !important; justify-content:space-between !important;
            flex-wrap:wrap !important; gap:10px !important;
        }
        body > nav.wii-permanent-nav .wii-permanent-links {
            display:flex !important; position:static !important; visibility:visible !important;
            opacity:1 !important; transform:none !important; align-items:center !important;
            justify-content:flex-end !important; flex-wrap:nowrap !important; flex:0 0 auto !important;
            width:auto !important; max-width:none !important; height:auto !important; max-height:none !important;
            overflow:visible !important; padding:5px !important; margin:0 0 0 auto !important; gap:4px !important;
            border:1px solid #d9e7e1 !important; border-radius:10px !important;
            box-shadow:0 4px 13px #144b4220 !important; background:#fff !important;
        }
        body > nav.wii-permanent-nav .wii-permanent-links a {
            display:flex !important; flex-direction:row !important; align-items:center !important; justify-content:center !important;
            gap:6px !important; color:#176c62 !important; background:transparent !important; font-size:14px !important;
            font-weight:650 !important; line-height:1.3 !important; text-transform:none !important; letter-spacing:normal !important;
            white-space:nowrap !important; padding:9px 12px !important; border:0 !important; border-radius:6px !important;
            text-decoration:none !important; min-height:36px !important;
        }
        body > nav.wii-permanent-nav .wii-permanent-links a:first-child,
        body > nav.wii-permanent-nav .wii-permanent-links a:is(:hover,:focus-visible,[aria-current]) {
            background:#08766a !important; color:#fff !important;
        }
        body > nav.wii-permanent-nav .wii-permanent-links a svg {display:block !important;width:19px !important;height:19px !important;margin:0 !important;flex-shrink:0 !important;color:inherit !important;}
        body > nav.wii-permanent-nav .wii-permanent-links .search-label {position:absolute !important;width:1px !important;height:1px !important;overflow:hidden !important;clip-path:inset(50%) !important;white-space:nowrap !important;}
        body > nav.wii-permanent-nav .wii-permanent-links a:focus-visible {outline:2px solid #127569;outline-offset:3px;}
        @media(max-width:420px) { body > nav.wii-permanent-nav .wii-permanent-links a {padding:7px 9px !important;font-size:13px !important;} }
    `;
    document.head.appendChild(style);
})();

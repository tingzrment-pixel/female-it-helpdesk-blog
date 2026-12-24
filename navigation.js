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
        {
            label: 'Dashboard',
            href: '/#dashboard',
            icon: '<rect x="3" y="3" width="7" height="7" rx="1.3"/><rect x="14" y="3" width="7" height="7" rx="1.3"/><rect x="3" y="14" width="7" height="7" rx="1.3"/><rect x="14" y="14" width="7" height="7" rx="1.3"/>'
        },
        {
            label: 'Practice',
            href: '/practice',
            icon: '<path d="M3 14v-3a9 9 0 0 1 18 0v3"/><rect x="3" y="11" width="4" height="7" rx="2"/><rect x="17" y="11" width="4" height="7" rx="2"/><path d="M21 17v2a3 3 0 0 1-3 3h-5"/>'
        },
        {
            label: 'Learning Path',
            href: '/learning',
            icon: '<path d="m2 9 10-5 10 5-10 5L2 9Z"/><path d="M6 11v6q6 5 12 0v-6M22 9v7"/>'
        },
        {
            label: 'Mission & Vision',
            href: '/mission-vision',
            icon: '<circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5L16 8Z"/>'
        }
    ];

    const current = location.pathname
        .replace(/\.html$/, '')
        .replace(/\/$/, '') || '/';

    const practicePages = [
        '/practice',
        '/ticketing',
        '/helpdesk',
        '/lab',
        '/client-pc',
        '/reference',
        '/tools',
        '/entra',
        '/network',
        '/powershell',
        '/exam-prep',
        '/active-directory-practice',
        '/helpdesk-ticket-practice',
        '/dns-dhcp-troubleshooting'
    ];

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

        const active =
            (item.label === 'Dashboard' &&
                (current === '/' || current === '/index')) ||
            (item.label === 'Practice' &&
                practicePages.includes(current)) ||
            (item.label === 'Learning Path' &&
                current === '/learning') ||
            (item.label === 'Mission & Vision' &&
                current === '/mission-vision');

        if (active) {
            link.setAttribute('aria-current', 'page');
        }

        links.appendChild(link);
    });

    const style = document.createElement('style');
    style.id = 'wii-icon-navigation-style';

    style.textContent = `
        body > nav.wii-permanent-nav {
            display: flex !important;
            align-items: center !important;
            justify-content: space-between !important;
            flex-wrap: wrap !important;
            gap: 18px !important;
        }

        body > nav.wii-permanent-nav
        .wii-permanent-links {
            display: flex !important;
            position: static !important;
            visibility: visible !important;
            opacity: 1 !important;
            transform: none !important;
            align-items: center !important;
            justify-content: flex-end !important;
            flex-wrap: wrap !important;
            width: auto !important;
            max-width: none !important;
            height: auto !important;
            max-height: none !important;
            overflow: visible !important;
            padding: 0 !important;
            margin: 0 !important;
            gap: 4px !important;
            border: 0 !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            background: transparent !important;
        }

        body > nav.wii-permanent-nav
        .wii-permanent-links a {
            display: flex !important;
            flex-direction: column !important;
            align-items: center !important;
            justify-content: center !important;
            gap: 5px !important;
            color: #127569 !important;
            background: transparent !important;
            font-size: 14px !important;
            font-weight: 500 !important;
            line-height: 1.3 !important;
            text-transform: none !important;
            letter-spacing: normal !important;
            white-space: nowrap !important;
            padding: 9px 12px !important;
            border: 0 !important;
            border-radius: 8px !important;
            text-decoration: none !important;
        }

        body > nav.wii-permanent-nav
        .wii-permanent-links a svg {
            display: block !important;
            width: 21px !important;
            height: 21px !important;
            margin: 0 !important;
            flex-shrink: 0 !important;
            color: inherit !important;
        }

        body > nav.wii-permanent-nav
        .wii-permanent-links a span {
            color: inherit !important;
        }

        body > nav.wii-permanent-nav
        .wii-permanent-links a:hover,
        body > nav.wii-permanent-nav
        .wii-permanent-links a:focus-visible {
            background: #127569 !important;
            color: #ffffff !important;
        }

        body > nav.wii-permanent-nav
        .wii-permanent-links a:focus-visible {
            outline: 2px solid #127569;
            outline-offset: 3px;
        }

        @media(max-width: 760px) {
            body > nav.wii-permanent-nav
            .wii-permanent-links {
                width: 100% !important;
                justify-content: center !important;
                gap: 2px !important;
            }

            body > nav.wii-permanent-nav
            .wii-permanent-links a {
                font-size: 12px !important;
                padding: 8px 9px !important;
            }

            body > nav.wii-permanent-nav
            .wii-permanent-links a svg {
                width: 19px !important;
                height: 19px !important;
            }
        }
    `;

    document.head.appendChild(style);
})();
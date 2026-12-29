(() => {
  const root = document.getElementById('home-carousel');
  if (!root) return;
  const slides = Array.from(root.querySelectorAll('[data-slide]')).sort((a,b) => Number(a.dataset.slide)-Number(b.dataset.slide));
  const peeks = Array.from(root.querySelectorAll('.carousel-peek'));
  const picks = Array.from(root.querySelectorAll('[data-go]'));
  const names = ['IT Operations Dashboard','Practice','Helpdesk Roadmap'];
  const labels = ['IT Operations Dashboard','Practice. Explore. Build.','Helpdesk Roadmap'];
  const dots = '<span class="preview-chrome" aria-hidden="true"><i></i><i></i><i></i></span>';
  const toolIcons = Array.from(root.querySelectorAll('.preview-tool')).map(a => '<span>'+a.querySelector('svg').outerHTML+a.querySelector('strong').textContent+'</span>').join('');
  const roadmapBadges = Array.from(root.querySelectorAll('#helpdesk-roadmap .wii-tile-front')).map(tile =>
    '<span class="peek-medallion"><span class="peek-medallion-face">'+tile.querySelector('.wii-tile-icon-panel svg').outerHTML+'<span class="peek-medallion-label">'+tile.querySelector('.wii-tile-name').innerHTML+'</span></span></span>'
  ).join('');
  const thumbnails = [
    '<span class="peek-bars" aria-hidden="true"><i style="--h:35%"></i><i style="--h:68%"></i><i style="--h:45%"></i><i style="--h:90%"></i><i style="--h:61%"></i></span><small>Live ticket metrics</small>',
    '<span class="peek-mini" aria-hidden="true">'+toolIcons+'</span>',
    '<span class="peek-medallion-grid" aria-hidden="true">'+roadmapBadges+'</span>'
  ];
  let active = 0;
  const modulo = i => (i+slides.length)%slides.length;
  const hashIndex = () => slides.findIndex(s => '#'+s.id === location.hash);
  function show(i, writeHash = false) {
    const next = modulo(i);
    root.dataset.direction = next === modulo(active-1) ? "previous" : next === modulo(active+1) ? "next" : "initial";
    active = next;
    // If a swipe began in the previous slide, move focus out of hidden content.
    if (slides.some((s,n) => n !== active && s.contains(document.activeElement))) {
      picks.find(b => Number(b.dataset.go) === active)?.focus({preventScroll:true});
    }
    slides.forEach((s,n) => {
      s.hidden = n !== active;
      s.inert = n !== active;
    });
    picks.forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.go) === active)));
    peeks.forEach(b => {
      const n = modulo(active+Number(b.dataset.step));
      b.setAttribute('aria-label','Show '+names[n]);
      b.innerHTML = dots+'<span class="peek-content'+(n===2?' peek-roadmap-content':'')+'"><span class="peek-title">'+labels[n]+'</span>'+thumbnails[n]+'</span>';
    });
    root.querySelector('.carousel-announcement').textContent = names[active]+' · screen '+(active+1)+' of '+slides.length;
    if (writeHash) history.replaceState(history.state,'',location.pathname+location.search+'#'+slides[active].id);
  }
  root.querySelectorAll('[data-step]').forEach(b => b.addEventListener('click', () => show(active+Number(b.dataset.step),true)));
  picks.forEach(b => b.addEventListener('click', () => show(Number(b.dataset.go),true)));
  root.addEventListener('keydown', e => {
    if (!e.target.closest('.carousel-controls,.carousel-screen-links,.carousel-peek') || !['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return;
    e.preventDefault();
    show(e.key==='Home'?0:e.key==='End'?slides.length-1:active+(e.key==='ArrowRight'?1:-1),true);
  });
  let touch;
  const stage = root.querySelector('.carousel-stage');
  stage.addEventListener('touchstart',e => {
    if(e.touches.length !== 1 || e.target.closest('a,button,input,select,textarea,summary,table,.scrollops')) {touch=null;return;}
    touch={x:e.touches[0].clientX,y:e.touches[0].clientY};
  },{passive:true});
  stage.addEventListener('touchend',e => {
    if(!touch || !e.changedTouches.length) return;
    const dx=e.changedTouches[0].clientX-touch.x,dy=e.changedTouches[0].clientY-touch.y;
    touch=null;
    if(Math.abs(dx)>65 && Math.abs(dx)>Math.abs(dy)*1.5) show(active+(dx<0?1:-1),true);
  },{passive:true});
  stage.addEventListener('touchcancel',()=>{touch=null;},{passive:true});
  addEventListener('hashchange', () => {
    const i=hashIndex();
    if(i>=0){show(i);slides[i].scrollIntoView({block:'start'});}
    else if (!location.hash || location.hash==='#top') show(0);
  });
  root.setAttribute('data-ready','');
  root.querySelectorAll('.carousel-controls,.carousel-screen-links,.carousel-peek').forEach(el=>el.hidden=false);
  show(Math.max(0,hashIndex()));
  // Initial fragment navigation must remain usable even when the target is initially hidden.
  if(hashIndex()>=0) requestAnimationFrame(()=>slides[active].scrollIntoView({block:'start'}));
})();


(() => {
  'use strict';
  const root = document.documentElement;
  const header = document.querySelector('#sidebar');
  const nav = document.querySelector('#site-nav');
  const menu = document.querySelector('.menu-toggle');
  const motionButton = document.querySelector('.motion-toggle');
  const motionLabel = document.querySelector('.motion-label');
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
  const links = Array.from(document.querySelectorAll('#site-nav a'));
  const sections = Array.from(document.querySelectorAll('#wrapper section[id]'));
  const timeline = document.querySelector('.timeline');
  const numbers = Array.from(document.querySelectorAll('.stat-num[data-value]'));
  const revealItems = Array.from(document.querySelectorAll(
    '#wrapper section:not(#intro) .section-header, .timeline-item, .project-card, .edu-card, .skill-group, .credential-card, .extra-card, .contact-card, .looking-for'
  ));
  let manualMotion = null;
  try {
    const saved = localStorage.getItem('portfolio-motion-preference');
    if (saved === 'on' || saved === 'off') manualMotion = saved === 'on';
  } catch (_) {}
  let motion = false;
  let revealObserver = null;
  let counterObserver = null;
  const counterFrames = new Map();
  const counted = new WeakSet();
  let rafId = 0;
  let activeId = '';

  // Keep the final career figures readable to assistive technology at all times.
  numbers.forEach(el => {
    const original = el.textContent.trim();
    const spoken = document.createElement('span');
    spoken.className = 'sr-only';
    spoken.textContent = original;
    const visual = document.createElement('span');
    visual.className = 'stat-visual';
    visual.setAttribute('aria-hidden', 'true');
    visual.textContent = original;
    el.replaceChildren(spoken, visual);
    el.dataset.finalText = original;
  });

  function count(el) {
    if (counted.has(el)) return;
    counted.add(el);
    const visual = el.querySelector('.stat-visual');
    if (!visual || !motion) return;
    const end = Number(el.dataset.value);
    const suffix = el.dataset.suffix || '';
    const startTime = performance.now();
    const duration = end < 10 ? 650 : 1050;
    function frame(now) {
      if (!motion) { visual.textContent = el.dataset.finalText; counterFrames.delete(el); return; }
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      visual.textContent = Math.round(end * eased).toLocaleString('en-US') + suffix;
      if (t < 1) counterFrames.set(el, requestAnimationFrame(frame));
      else { visual.textContent = el.dataset.finalText; counterFrames.delete(el); }
    }
    counterFrames.set(el, requestAnimationFrame(frame));
  }

  function stopReveal() {
    if (revealObserver) revealObserver.disconnect();
    if (counterObserver) counterObserver.disconnect();
    revealObserver = counterObserver = null;
    revealItems.forEach(el => {
      el.classList.remove('reveal-pending');
      el.style.removeProperty('--reveal-delay');
    });
    numbers.forEach(el => {
      if (counterFrames.has(el)) cancelAnimationFrame(counterFrames.get(el));
      const visual = el.querySelector('.stat-visual');
      if (visual) visual.textContent = el.dataset.finalText;
    });
    counterFrames.clear();
  }

  function setupReveal() {
    if (!('IntersectionObserver' in window)) return;
    revealObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-revealed');
        revealObserver?.unobserve(entry.target);
      });
    }, { threshold: 0.06, rootMargin: '0px 0px 20% 0px' });
    revealItems.forEach(el => {
      const rect = el.getBoundingClientRect();
      if (el.classList.contains('is-revealed') || rect.top < window.innerHeight * .85) {
        el.classList.add('is-revealed');
        return;
      }
      const siblings = Array.from(el.parentElement.children).filter(sibling => revealItems.includes(sibling));
      const index = Math.max(0, siblings.indexOf(el));
      el.style.setProperty('--reveal-delay', (index % 3) * 55 + 'ms');
      el.classList.add('reveal-pending');
      revealObserver.observe(el);
    });
    counterObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          count(entry.target);
          counterObserver?.unobserve(entry.target);
        }
      });
    }, { threshold: .5 });
    numbers.forEach(el => counterObserver.observe(el));
  }

  function applyMotion() {
    const next = manualMotion === null ? !motionQuery.matches : manualMotion;
    motion = next;
    root.classList.toggle('motion-enabled', motion);
    if (motionButton) motionButton.setAttribute('aria-pressed', String(motion));
    if (motionLabel) motionLabel.textContent = motion ? 'Motion on' : 'Motion off';
    stopReveal();
    if (motion) setupReveal();
    else document.querySelectorAll('.project-illustration').forEach(el => {
      el.style.removeProperty('--tilt-x'); el.style.removeProperty('--tilt-y');
    });
    requestUpdate();
  }

  function closeMenu(returnFocus) {
    if (!menu || !nav) return;
    menu.setAttribute('aria-expanded', 'false');
    menu.setAttribute('aria-label', 'Open navigation');
    nav.classList.remove('is-open');
    if (returnFocus) menu.focus();
  }

  menu?.addEventListener('click', () => {
    const open = menu.getAttribute('aria-expanded') !== 'true';
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    nav?.classList.toggle('is-open', open);
  });
  document.querySelectorAll('a[href^="#"]').forEach(link => link.addEventListener('click', () => {
    // Start revealing the destination before a long smooth-scroll jump reaches it.
    const destination = document.getElementById(link.hash.slice(1));
    if (motion && destination) {
      const top = destination.getBoundingClientRect().top;
      revealItems.forEach(el => {
        if (destination.contains(el) && el.getBoundingClientRect().top - top < window.innerHeight * 1.15) {
          el.classList.add('is-revealed');
          revealObserver?.unobserve(el);
        }
      });
    }
    closeMenu(false);
  }));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu?.getAttribute('aria-expanded') === 'true') closeMenu(true);
  });
  document.addEventListener('pointerdown', e => {
    if (menu?.getAttribute('aria-expanded') === 'true' && !header?.contains(e.target)) closeMenu(false);
  });

  motionButton?.addEventListener('click', () => {
    manualMotion = !motion;
    try { localStorage.setItem('portfolio-motion-preference', manualMotion ? 'on' : 'off'); } catch (_) {}
    applyMotion();
  });
  const systemMotionChanged = () => {
    if (manualMotion === null) applyMotion();
  };
  if (motionQuery.addEventListener) motionQuery.addEventListener('change', systemMotionChanged);
  else if (motionQuery.addListener) motionQuery.addListener(systemMotionChanged);

  function updateScroll() {
    rafId = 0;
    const available = Math.max(1, root.scrollHeight - window.innerHeight);
    const progress = Math.max(0, Math.min(1, window.scrollY / available));
    root.style.setProperty('--page-progress', progress.toFixed(4));
    const marker = (header?.getBoundingClientRect().height || 74) + 50;
    let active = sections[0];
    sections.forEach(section => {
      if (section.getBoundingClientRect().top <= marker) active = section;
    });
    if (progress > .995) active = sections[sections.length - 1] || active;
    if (active && active.id !== activeId) {
      activeId = active.id;
      links.forEach(link => {
        const current = link.hash === '#' + active.id;
        link.classList.toggle('active', current);
        if (current) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    }
    if (timeline) {
      const box = timeline.getBoundingClientRect();
      const draw = Math.max(0, Math.min(1, (window.innerHeight * .66 - box.top) / Math.max(1, box.height)));
      timeline.style.setProperty('--timeline-progress', draw.toFixed(4));
    }
  }

  function requestUpdate() {
    if (!rafId) rafId = requestAnimationFrame(updateScroll);
  }

  document.querySelectorAll('.featured .proj-visual').forEach(visual => {
    const art = visual.querySelector('.project-illustration');
    if (!art) return;
    let queued = false;
    let latestX = 0, latestY = 0;
    visual.addEventListener('pointermove', e => {
      if (!motion || !pointerQuery.matches || e.pointerType === 'touch') return;
      const rect = visual.getBoundingClientRect();
      latestX = ((e.clientY - rect.top) / rect.height - .5) * -8;
      latestY = ((e.clientX - rect.left) / rect.width - .5) * 8;
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        if (!motion) return;
        art.style.setProperty('--tilt-x', latestX.toFixed(2) + 'deg');
        art.style.setProperty('--tilt-y', latestY.toFixed(2) + 'deg');
      });
    });
    const reset = () => { latestX = latestY = 0; art.style.setProperty('--tilt-x','0deg'); art.style.setProperty('--tilt-y','0deg'); };
    visual.addEventListener('pointerleave', reset);
    visual.addEventListener('pointercancel', reset);
  });
  window.addEventListener('scroll', requestUpdate, { passive:true });
  window.addEventListener('resize', () => {
    if (window.innerWidth > 820) closeMenu(false);
    requestUpdate();
  });
  window.addEventListener('pageshow', requestUpdate);
  root.classList.add('js');
  applyMotion();
  updateScroll();
})();

/* =========================================================================
   Suryansh Singh — portfolio interactions
   ========================================================================= */
(() => {
'use strict';

const $  = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ------------------------------------------------------------------ */
/* 1. split headlines into animated characters                         */
/* ------------------------------------------------------------------ */
$$('[data-split]').forEach(el => {
  const text = el.textContent.trim();
  el.setAttribute('aria-label', text);
  el.textContent = '';
  [...text].forEach((c, i) => {
    const s = document.createElement('span');
    s.className = 'ch';
    s.textContent = c === ' ' ? ' ' : c;
    s.style.animationDelay = (0.42 + i * 0.055) + 's';
    s.setAttribute('aria-hidden', 'true');
    el.appendChild(s);
  });
});

/* ------------------------------------------------------------------ */
/* 2. reveal on scroll (scan-based)                                    */
/* ------------------------------------------------------------------ */
const revealed = new WeakSet();
let pending = [];
const indexReveals = () => { pending = $$('[data-rv]').filter(el => !revealed.has(el)); };

function show(el) {
  if (revealed.has(el)) return;
  revealed.add(el);
  el.classList.add('rv-in');
  const n = el.matches('[data-count]') ? el : el.querySelector('[data-count]');
  if (n) countUp(n);
}

function scanReveals() {
  if (!pending.length) return;
  const h = innerHeight;
  let dirty = false;
  for (const el of pending) {
    if (revealed.has(el)) { dirty = true; continue; }
    const r = el.getBoundingClientRect();
    if (!r.width && !r.height) continue;             // inside a hidden page
    if (r.top < h - 50 && r.bottom > -240) { show(el); dirty = true; }
  }
  if (dirty) pending = pending.filter(el => !revealed.has(el));
}
function observeReveals() { indexReveals(); scanReveals(); }

function countUp(el) {
  const target = parseFloat(el.dataset.count) || 0;
  const suffix = el.dataset.suffix || '';
  if (reduce) { el.textContent = target + suffix; return; }
  const dur = 1300, t0 = performance.now();
  let done = false;
  const finish = () => { if (!done) { done = true; el.textContent = target + suffix; } };
  const step = now => {
    const p = clamp((now - t0) / dur, 0, 1);
    if (p < 1) { el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3))); requestAnimationFrame(step); }
    else finish();
  };
  requestAnimationFrame(step);
  setTimeout(finish, dur + 400);
}

/* ------------------------------------------------------------------ */
/* 3. router                                                           */
/* ------------------------------------------------------------------ */
const pages = $$('.page');
const navLinks = $$('.nav__link');
const routes = pages.map(p => p.dataset.page);

function goTo(route, { push = true, scroll = true } = {}) {
  if (!routes.includes(route)) route = 'home';
  pages.forEach(p => p.classList.toggle('is-active', p.dataset.page === route));
  navLinks.forEach(a => a.classList.toggle('is-active', a.dataset.route === route));
  if (push && location.hash.slice(1) !== route) history.pushState(null, '', '#' + route);
  if (scroll) window.scrollTo({ top: 0, behavior: 'auto' });
  closeMenu();
  requestAnimationFrame(() => { observeReveals(); sizeStack(); stackScroll(); });
}

document.addEventListener('click', e => {
  const link = e.target.closest('a[data-route]');
  if (link && routes.includes(link.dataset.route)) { e.preventDefault(); goTo(link.dataset.route); return; }

  const sc = e.target.closest('[data-scrollto]');
  if (sc) {
    e.preventDefault();
    const where = sc.dataset.scrollto;
    if (where === 'top') window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    else {
      const t = document.getElementById(where);
      if (t) window.scrollTo({ top: t.offsetTop - 30, behavior: reduce ? 'auto' : 'smooth' });
    }
    closeMenu();
  }
});
addEventListener('popstate', () => goTo(location.hash.slice(1) || 'home', { push: false }));

/* ------------------------------------------------------------------ */
/* 4. mobile menu                                                      */
/* ------------------------------------------------------------------ */
const burger = $('#burger');
const navLinksWrap = $('.nav__links');
function closeMenu() {
  if (!burger) return;
  burger.setAttribute('aria-expanded', 'false');
  navLinksWrap.classList.remove('is-open');
}
burger?.addEventListener('click', () => {
  const open = burger.getAttribute('aria-expanded') === 'true';
  burger.setAttribute('aria-expanded', String(!open));
  navLinksWrap.classList.toggle('is-open', !open);
});

/* ------------------------------------------------------------------ */
/* 5. nav auto-hide                                                    */
/* ------------------------------------------------------------------ */
const nav = $('#nav');
let lastY = 0;
function navScroll() {
  const y = scrollY;
  nav.classList.toggle('is-stuck', y > 8);
  if (y > 320 && y > lastY + 4) nav.classList.add('is-hidden');
  else if (y < lastY - 4 || y < 200) nav.classList.remove('is-hidden');
  lastY = y;
}

/* ------------------------------------------------------------------ */
/* 6. featured-works stack: tabs tile into a row                       */
/* ------------------------------------------------------------------ */
const stack = $('#stack');
const projs = $$('.proj');
let stackOn = false;

function sizeStack() {
  if (!stack) return;
  stackOn = innerWidth > 1024;
  if (!stackOn) { stack.style.removeProperty('--step'); projs.forEach(p => { p.style.removeProperty('filter'); }); return; }
  const n = projs.length || 1;
  const tabW = parseFloat(getComputedStyle(stack).getPropertyValue('--tabW')) || 330;
  const w = stack.getBoundingClientRect().width;
  const step = n > 1 ? Math.max(120, (w - tabW) / (n - 1)) : 0;
  stack.style.setProperty('--step', step.toFixed(2) + 'px');
}

function stackScroll() {
  if (!stackOn) return;
  // the card whose body is currently on top gets full contrast; the rest dim a touch
  let topIdx = 0;
  projs.forEach((p, i) => {
    const r = p.getBoundingClientRect();
    if (r.top <= (nav.offsetHeight + 24)) topIdx = i;
  });
  projs.forEach((p, i) => {
    const tab = p.querySelector('.proj__tab');
    if (tab) tab.style.filter = i < topIdx ? 'brightness(.82)' : 'none';
  });
}

/* ------------------------------------------------------------------ */
/* 7. floating stickers + mouse parallax                               */
/* ------------------------------------------------------------------ */
const floaters = $$('[data-float]').map((el, i) => ({
  el,
  seed: (parseFloat(el.dataset.float) || i + 1) * 1.7,
  amp: 4 + ((i * 3) % 6),
  depth: 6 + ((i * 5) % 14),
  x: 0, y: 0, tx: 0, ty: 0
}));
let mx = 0, my = 0;
if (!reduce) {
  addEventListener('pointermove', e => {
    mx = (e.clientX / innerWidth - 0.5) * 2;
    my = (e.clientY / innerHeight - 0.5) * 2;
  }, { passive: true });
}

/* ------------------------------------------------------------------ */
/* 8. magnetic buttons + card tilt                                     */
/* ------------------------------------------------------------------ */
const fine = matchMedia('(hover:hover)').matches;
if (!reduce && fine) {
  $$('.mag').forEach(el => {
    let raf = null, cx = 0, cy = 0, tx = 0, ty = 0;
    const run = () => {
      cx = lerp(cx, tx, 0.18); cy = lerp(cy, ty, 0.18);
      el.style.translate = `${cx.toFixed(2)}px ${cy.toFixed(2)}px`;
      if (Math.abs(cx - tx) > 0.1 || Math.abs(cy - ty) > 0.1) raf = requestAnimationFrame(run); else raf = null;
    };
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect();
      tx = (e.clientX - r.left - r.width / 2) * 0.26;
      ty = (e.clientY - r.top - r.height / 2) * 0.36;
      if (!raf) raf = requestAnimationFrame(run);
    });
    el.addEventListener('pointerleave', () => { tx = ty = 0; if (!raf) raf = requestAnimationFrame(run); });
  });

  // subtle 3D tilt on grid cards
  $$('.card').forEach(card => {
    card.addEventListener('pointermove', e => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      card.style.rotate = `${(-py * 4).toFixed(2)}deg`;
      card.style.perspective = '800px';
      card.style.setProperty('--tiltx', px.toFixed(3));
    });
    card.addEventListener('pointerleave', () => { card.style.rotate = ''; });
  });
}

/* ------------------------------------------------------------------ */
/* 9. about rail scroll-spy                                            */
/* ------------------------------------------------------------------ */
const spyBtns = $$('.rail__btn');
const spyTargets = spyBtns.map(b => document.getElementById(b.dataset.spy)).filter(Boolean);
function spy() {
  if (!spyTargets.length) return;
  const about = $('.page[data-page="about"]');
  if (!about || !about.classList.contains('is-active')) return;
  let active = 0;
  spyTargets.forEach((el, i) => { if (el.getBoundingClientRect().top < innerHeight * 0.4) active = i; });
  spyBtns.forEach((b, i) => b.classList.toggle('is-on', i === active));
}
spyBtns.forEach(b => b.addEventListener('click', e => {
  e.preventDefault();
  const t = document.getElementById(b.dataset.spy);
  if (t) window.scrollTo({ top: t.getBoundingClientRect().top + scrollY - 110, behavior: reduce ? 'auto' : 'smooth' });
}));

/* ------------------------------------------------------------------ */
/* 10. project modal                                                   */
/* ------------------------------------------------------------------ */
const modal = $('#modal');
const modalBody = $('#modalBody');
let lastFocus = null;

function openModal(id) {
  const tpl = $(`.card[data-id="${id}"] .card__detail`);
  if (!tpl) return;
  lastFocus = document.activeElement;
  modalBody.innerHTML = '';
  modalBody.appendChild(tpl.content.cloneNode(true));
  modal.classList.add('is-open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('is-locked');
  $('.modal__sheet').scrollTop = 0;
  setTimeout(() => $('.modal__x')?.focus(), 80);
}
function closeModal() {
  modal.classList.remove('is-open');
  modal.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('is-locked');
  lastFocus?.focus?.();
}

document.addEventListener('click', e => {
  const opener = e.target.closest('[data-open]');
  if (opener) { e.preventDefault(); const id = opener.dataset.open; goTo('work'); setTimeout(() => openModal(id), 260); return; }
  const card = e.target.closest('.card');
  if (card?.dataset.id) { openModal(card.dataset.id); return; }
  if (e.target.closest('[data-close]')) closeModal();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && modal.classList.contains('is-open')) { closeModal(); return; }
  if ((e.key === 'Enter' || e.key === ' ') && document.activeElement?.classList.contains('card')) {
    e.preventDefault(); openModal(document.activeElement.dataset.id);
  }
});

/* ------------------------------------------------------------------ */
/* 11. playground drag                                                 */
/* ------------------------------------------------------------------ */
let topZ = 20;
$$('.pcard').forEach(card => {
  let dragging = false, sx = 0, sy = 0, ox = 0, oy = 0;
  card.addEventListener('pointerdown', e => {
    if (innerWidth <= 880) return;
    dragging = true;
    card.classList.add('is-drag');
    card.style.zIndex = ++topZ;
    sx = e.clientX; sy = e.clientY;
    const cur = (card.style.translate || '0px 0px').split(' ');
    ox = parseFloat(cur[0]) || 0; oy = parseFloat(cur[1]) || 0;
    card.setPointerCapture(e.pointerId);
  });
  card.addEventListener('pointermove', e => {
    if (!dragging) return;
    card.style.translate = `${ox + e.clientX - sx}px ${oy + e.clientY - sy}px`;
  });
  const end = e => {
    if (!dragging) return;
    dragging = false; card.classList.remove('is-drag');
    try { card.releasePointerCapture(e.pointerId); } catch (_) {}
  };
  card.addEventListener('pointerup', end);
  card.addEventListener('pointercancel', end);
});

/* ------------------------------------------------------------------ */
/* 12. contact form → FormSubmit                                       */
/* ------------------------------------------------------------------ */
const form = $('#cform');
const note = $('#cformNote');

if (form && note) {
  // return the visitor to this page after a non-JS / fallback POST
  const nextFld = $('#cformNext');
  if (nextFld) nextFld.value = location.href.split('#')[0] + '#contact';

  form.addEventListener('submit', async e => {
    if (form.dataset.plain === '1') return;         // let the browser post normally
    e.preventDefault();

    if (form._honey && form._honey.value) return;   // bot
    note.className = 'cform__note';
    note.textContent = 'Sending…';
    form.classList.add('is-sending');

    const data = new FormData(form);
    const endpoint = form.action.replace('formsubmit.co/', 'formsubmit.co/ajax/');

    try {
      const res = await fetch(endpoint, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error('bad status ' + res.status);
      note.className = 'cform__note is-ok';
      note.textContent = "Sent — thanks. I'll get back to you shortly.";
      form.reset();
    } catch (_) {
      // Blocked (preview sandbox / offline) — fall back to a normal POST, then to mailto.
      try {
        form.dataset.plain = '1';
        form.submit();
        note.className = 'cform__note';
        note.textContent = 'Opening the secure form…';
      } catch (__) {
        note.className = 'cform__note is-err';
        note.innerHTML = 'Could not send from here — please email <a href="https://mail.google.com/mail/?view=cm&fs=1&to=suruswork395@gmail.com" target="_blank" rel="noopener">suruswork395@gmail.com</a> directly.';
      }
    } finally {
      form.classList.remove('is-sending');
    }
  });
}

/* ------------------------------------------------------------------ */
/* 13. loop                                                            */
/* ------------------------------------------------------------------ */
let ticking = false, lastScan = 0;
const onScroll = () => {
  const now = performance.now();
  if (now - lastScan > 120) { lastScan = now; scanReveals(); }
  if (!ticking) {
    ticking = true;
    requestAnimationFrame(() => { navScroll(); stackScroll(); spy(); scanReveals(); ticking = false; });
  }
};
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', () => { sizeStack(); stackScroll(); scanReveals(); }, { passive: true });

let t = 0;
function frame() {
  t += 0.016;
  if (!reduce) {
    for (const f of floaters) {
      f.tx = Math.sin(t * 0.6 + f.seed) * f.amp + mx * f.depth;
      f.ty = Math.cos(t * 0.45 + f.seed * 1.3) * f.amp + my * f.depth;
      f.x = lerp(f.x, f.tx, 0.06); f.y = lerp(f.y, f.ty, 0.06);
      f.el.style.translate = `${f.x.toFixed(2)}px ${f.y.toFixed(2)}px`;
    }
  }
  requestAnimationFrame(frame);
}


/* ------------------------------------------------------------------ */
/* 13b. endless marquees — exit left, re-enter from the right         */
/* ------------------------------------------------------------------ */
function makeMarquee(box, track, speed) {
  if (!box || !track) return;
  const kids = [...track.children];
  const units = kids.slice(0, kids.length / 2).map(n => n.cloneNode(true));
  track.style.animation = 'none';
  let unit = 0, x = 0, paused = false, last = performance.now();

  function build() {
    const vw = box.clientWidth;
    if (!vw) return;
    track.replaceChildren(...units.map(n => n.cloneNode(true)));
    const first = track.children[0];
    const copy = units.map(n => n.cloneNode(true));
    copy.forEach(n => track.appendChild(n));
    unit = track.children[units.length].offsetLeft - first.offsetLeft;   // one full set incl. gap
    let guard = 0;
    while (track.scrollWidth < vw + unit * 2 && guard++ < 10) units.forEach(n => track.appendChild(n.cloneNode(true)));
    x = x % (unit || 1);
  }
  box.addEventListener('mouseenter', () => { paused = true; });
  box.addEventListener('mouseleave', () => { paused = false; });
  addEventListener('resize', build, { passive: true });
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => { if (!unit) build(); }).observe(box);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(build);
  build();

  (function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (unit && !paused) {
      x += speed * dt;
      if (x >= unit) x -= unit;
      track.style.transform = `translate3d(${(-x).toFixed(2)}px,0,0)`;
    }
    requestAnimationFrame(tick);
  })(last);
}
makeMarquee($('.marq'), $('.marq__track'), 55);
makeMarquee($('.foot__strip'), $('.foot__strip-track'), 55);

/* ------------------------------------------------------------------ */
/* 14. boot                                                           */
/* ------------------------------------------------------------------ */
goTo(location.hash.slice(1) || 'home', { push: false, scroll: false });
sizeStack();
observeReveals();
navScroll();
stackScroll();
requestAnimationFrame(frame);

addEventListener('load', () => { sizeStack(); observeReveals(); stackScroll(); });
setTimeout(() => { sizeStack(); observeReveals(); }, 350);
setTimeout(() => { sizeStack(); observeReveals(); }, 1200);
})();

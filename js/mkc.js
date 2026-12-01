/* MKC shared behaviors: nav, reveals, comparators, review marquee, service
   cards, fanned gallery, engine sound toggle, quote form, photo lightbox,
   legal-page disclosures */

// Mobile nav
const nav = document.querySelector('.nav');
const burger = document.querySelector('.nav__burger');
if (burger) {
  burger.addEventListener('click', () => {
    const open = nav.classList.toggle('is-open');
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
}

// Services submenu toggle — CSS scopes the collapsed state to <=960px,
// so on desktop this only sets aria state and hover still governs.
document.querySelectorAll('.nav__toggle').forEach((tog) => {
  const li = tog.closest('li');
  tog.addEventListener('click', () => {
    const open = li.classList.toggle('is-open');
    tog.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
});

// Scroll reveals (respects reduced motion via CSS)
const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  });
}, { threshold: 0.12 });
document.querySelectorAll('.reveal').forEach((el) => io.observe(el));

// Hero film loop. The poster is the real content; the loop is an enhancement.
// It starts only after load, only when motion is welcome, and only becomes
// visible once frames are actually playing, so a missing or blocked file
// leaves the poster in place rather than a black box.
const heroVideo = document.querySelector('[data-hero-video]');
if (heroVideo) {
  const heroPause = document.querySelector('[data-hero-pause]');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const saveData = !!(navigator.connection && navigator.connection.saveData);
  let userPaused = false;

  const setPauseLabel = () => {
    if (!heroPause) return;
    heroPause.textContent = userPaused ? 'Play video' : 'Pause video';
    heroPause.setAttribute('aria-pressed', userPaused ? 'true' : 'false');
  };
  const play = () => {
    const attempt = heroVideo.play();
    if (attempt && attempt.catch) attempt.catch(() => {});
  };

  heroVideo.addEventListener('playing', () => {
    heroVideo.classList.add('is-playing');
    if (heroPause) heroPause.hidden = false;
  });

  if (heroPause) {
    heroPause.addEventListener('click', () => {
      userPaused = !userPaused;
      if (userPaused) heroVideo.pause(); else play();
      setPauseLabel();
    });
  }

  // Do not decode a loop nobody can see.
  const heroIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (userPaused || !heroVideo.classList.contains('is-playing')) return;
      if (e.isIntersecting) play(); else heroVideo.pause();
    });
  }, { threshold: 0.05 });
  heroIO.observe(heroVideo);

  const start = () => {
    if (reduceMotion.matches || saveData) return;
    heroVideo.preload = 'auto';
    play();
  };
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });

  reduceMotion.addEventListener('change', () => {
    if (reduceMotion.matches) {
      heroVideo.pause();
      heroVideo.classList.remove('is-playing');
      if (heroPause) heroPause.hidden = true;
    } else if (!userPaused) start();
  });
}

// Before / After comparators
// Flags: tap Before/After to reveal the full photo; active side highlights green.
document.querySelectorAll('[data-compare]').forEach((unit) => {
  const range = unit.querySelector('input[type="range"]');
  const afterPane = unit.querySelector('.compare__after');
  const handle = unit.querySelector('.compare__handle');
  const beforeFlag = unit.querySelector('.compare__flag--before');
  const afterFlag = unit.querySelector('.compare__flag--after');

  const set = (v) => {
    afterPane.style.clipPath = `inset(0 0 0 ${v}%)`;
    handle.style.left = `${v}%`;
    if (beforeFlag && afterFlag) {
      beforeFlag.classList.toggle('is-major', v >= 50);
      afterFlag.classList.toggle('is-major', v < 50);
    }
  };

  const updateFromX = (clientX) => {
    const rect = unit.getBoundingClientRect();
    const usable = Math.max(rect.width, 1);
    const x = Math.max(0, Math.min(clientX - rect.left, usable));
    const v = (x / usable) * 100;
    range.value = v;
    set(v);
  };

  const onInput = () => set(parseFloat(range.value));
  range.addEventListener('input', onInput);
  range.addEventListener('change', onInput);
  set(parseFloat(range.value));

  let anim;
  const slideTo = (target) => {
    cancelAnimationFrame(anim);
    const start = parseFloat(range.value);
    const t0 = performance.now();
    const dur = 500;
    const step = (now) => {
      const p = Math.min((now - t0) / dur, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      const v = start + (target - start) * eased;
      range.value = v;
      set(v);
      if (p < 1) anim = requestAnimationFrame(step);
    };
    anim = requestAnimationFrame(step);
  };

  if (beforeFlag) {
    beforeFlag.addEventListener('click', (e) => { e.stopPropagation(); slideTo(100); });
  }
  if (afterFlag) {
    afterFlag.addEventListener('click', (e) => { e.stopPropagation(); slideTo(0); });
  }

  // Touch gestures stay ambiguous until they move: a vertical swipe belongs to
  // the page, a horizontal one to the slider. Mouse keeps click-to-jump.
  let dragging = false;
  let pending = null;
  const SLOP = 6;

  unit.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.compare__flag, .compare__zoom')) return;
    if (e.pointerType === 'mouse') {
      dragging = true;
      unit.setPointerCapture(e.pointerId);
      updateFromX(e.clientX);
    } else {
      pending = { id: e.pointerId, x: e.clientX, y: e.clientY };
    }
  });

  unit.addEventListener('pointermove', (e) => {
    if (pending && e.pointerId === pending.id) {
      const dx = Math.abs(e.clientX - pending.x);
      const dy = Math.abs(e.clientY - pending.y);
      if (dx < SLOP && dy < SLOP) return;
      pending = null;
      if (dy >= dx) return;            // vertical: let the page scroll
      dragging = true;
      unit.setPointerCapture(e.pointerId);
    }
    if (!dragging) return;
    updateFromX(e.clientX);
  });

  const endDrag = () => { dragging = false; pending = null; };
  unit.addEventListener('pointerup', endDrag);
  unit.addEventListener('pointercancel', endDrag);
});

// Review marquee. The cards are static HTML; this only clones the group so the
// loop has no seam, and skips the roll entirely under reduced motion, where the
// row stays a plain strip the visitor scrolls.
(() => {
  const box = document.querySelector('[data-voices]');
  if (!box) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const track = box.querySelector('.voices__track');
  const group = track.querySelector('.voices__group');
  const twin = group.cloneNode(true);
  twin.setAttribute('aria-hidden', 'true');
  twin.inert = true;
  track.appendChild(twin);
  box.classList.add('is-rolling');
})();

// Service cards: on touch screens the first tap enlarges the before photo and
// the second opens it in the lightbox. Pointer devices enlarge on hover in CSS.
// Capture phase, so it runs ahead of the lightbox's own click handler.
(() => {
  const cards = document.querySelectorAll('[data-offer-before]');
  if (!cards.length) return;
  const touch = window.matchMedia('(hover: none)');
  cards.forEach((card) => {
    card.addEventListener('click', (e) => {
      if (!touch.matches || card.classList.contains('is-open')) return;
      e.stopPropagation();
      e.preventDefault();
      cards.forEach((c) => c.classList.remove('is-open'));
      card.classList.add('is-open');
    }, true);
  });
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-offer-before]')) return;
    cards.forEach((c) => c.classList.remove('is-open'));
  });
})();

// Before/after gallery wheel. Without this block (no JS, or reduced motion)
// the markup is a scrollable row. With it, the cards sit on one large circle
// that turns under a drag and settles on the nearest card. A click opens the
// side-by-side viewer.
(() => {
  const fan = document.querySelector('[data-fan]');
  if (!fan) return;
  const items = Array.from(fan.querySelectorAll('[data-fan-item]'));
  const n = items.length;
  if (!n) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- side-by-side viewer, built on the lightbox shell
  const pb = document.createElement('div');
  pb.className = 'lightbox pairbox';
  pb.setAttribute('role', 'dialog');
  pb.setAttribute('aria-modal', 'true');
  pb.setAttribute('aria-label', 'Before and after photos');
  pb.hidden = true;
  pb.innerHTML = [
    '<div class="lightbox__bar">',
    '  <p class="data lightbox__caption"></p>',
    '  <button type="button" class="lightbox__close" aria-label="Close before and after photos">Close ✕</button>',
    '</div>',
    '<div class="lightbox__stage pairbox__stage">',
    '  <figure class="pairbox__fig"><span class="offer__tag data">Before</span><picture data-slot="before"></picture></figure>',
    '  <figure class="pairbox__fig pairbox__fig--after"><span class="offer__tag data">After</span><picture data-slot="after"></picture></figure>',
    '</div>',
    '<div class="lightbox__bar lightbox__bar--foot">',
    '  <button type="button" class="lightbox__arrow" data-dir="-1" aria-label="Previous vehicle">← Prev</button>',
    '  <p class="data lightbox__hint">Esc to close</p>',
    '  <button type="button" class="lightbox__arrow" data-dir="1" aria-label="Next vehicle">Next →</button>',
    '</div>'
  ].join('\n');
  document.body.appendChild(pb);
  const pbCaption = pb.querySelector('.lightbox__caption');
  const pbClose = pb.querySelector('.lightbox__close');
  let pbIdx = 0;
  let pbFocus = null;
  let pbY = 0;

  const fill = (slot, src) => {
    const target = pb.querySelector('[data-slot="' + slot + '"]');
    target.innerHTML = src.innerHTML;
    const im = target.querySelector('img');
    if (im) { im.removeAttribute('loading'); }
  };
  const pbShow = (i) => {
    pbIdx = (i + n) % n;
    const card = items[pbIdx].querySelector('.fan__card');
    fill('before', card.querySelector('.fan__before picture'));
    fill('after', card.querySelector('.fan__after picture'));
    pbCaption.textContent = (pbIdx + 1) + ' / ' + n + ' · ' + card.dataset.pairName;
  };
  const pbOpen = (i) => {
    pbFocus = document.activeElement;
    pbY = window.scrollY;
    pb.hidden = false;
    document.body.style.position = 'fixed';
    document.body.style.top = '-' + pbY + 'px';
    document.body.style.left = '0';
    document.body.style.right = '0';
    document.body.style.overflow = 'hidden';
    pbShow(i);
    pbClose.focus();
  };
  const pbShut = () => {
    pb.hidden = true;
    document.body.style.position = '';
    document.body.style.top = '';
    document.body.style.left = '';
    document.body.style.right = '';
    document.body.style.overflow = '';
    const behavior = document.documentElement.style.scrollBehavior;
    document.documentElement.style.scrollBehavior = 'auto';
    window.scrollTo(0, pbY);
    document.documentElement.style.scrollBehavior = behavior;
    if (pbFocus) pbFocus.focus();
  };
  pbClose.addEventListener('click', pbShut);
  pb.querySelector('.pairbox__stage').addEventListener('click', (e) => {
    if (e.target.classList.contains('pairbox__stage')) pbShut();
  });
  pb.querySelectorAll('.lightbox__arrow').forEach((btn) => {
    btn.addEventListener('click', () => pbShow(pbIdx + parseInt(btn.dataset.dir, 10)));
  });
  document.addEventListener('keydown', (e) => {
    if (pb.hidden) return;
    if (e.key === 'Escape') { pbShut(); return; }
    if (e.key === 'ArrowLeft') { pbShow(pbIdx - 1); return; }
    if (e.key === 'ArrowRight') { pbShow(pbIdx + 1); return; }
    if (e.key === 'Tab') {
      const stops = pb.querySelectorAll('button');
      const first = stops[0];
      const last = stops[stops.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      else if (!pb.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    }
  });

  // ---- the wheel
  let dragged = false;
  items.forEach((item, i) => {
    item.querySelector('.fan__card').addEventListener('click', (e) => {
      if (dragged) { e.preventDefault(); return; }
      pbOpen(i);
    });
  });
  if (reduced) return;   // static row: clicks still open the viewer

  const track = fan.querySelector('.fan__track');
  const STEP = 15.5;                       // degrees between neighbouring cards
  // Five pairs do not fill the visible arc, so the set is repeated until the
  // wheel has at least ten slots. Copies are inert: one of each card is enough
  // for keyboard and screen reader users.
  const slots = items.slice();
  while (slots.length < 10) {
    items.forEach((item, i) => {
      const twin = item.cloneNode(true);
      twin.setAttribute('aria-hidden', 'true');
      twin.inert = true;
      twin.querySelector('.fan__card').addEventListener('click', (e) => {
        if (dragged) { e.preventDefault(); return; }
        pbOpen(i);
      });
      track.appendChild(twin);
      slots.push(twin);
    });
  }
  const total = slots.length;
  const span = total * STEP;
  fan.classList.add('is-fan');

  let angle = 0;                           // wheel rotation in degrees
  const last = new Array(total).fill(null);
  const paint = () => {
    slots.forEach((item, i) => {
      let a = (i * STEP + angle) % span;
      if (a > span / 2) a -= span;
      if (a < -span / 2) a += span;
      // a card that wraps from one end of the wheel to the other must jump,
      // not sweep back across the visible arc
      const jump = last[i] !== null && Math.abs(a - last[i]) > span / 2;
      if (jump) item.style.transition = 'none';
      item.style.setProperty('--a', a.toFixed(3));
      item.style.zIndex = String(12 - Math.min(11, Math.round(Math.abs(a) / STEP)));
      if (jump) { void item.offsetWidth; item.style.transition = ''; }
      last[i] = a;
    });
  };
  const settle = (extra) => {
    angle = Math.round((angle + (extra || 0)) / STEP) * STEP;
    paint();
  };
  const turn = (d) => { angle -= d * STEP; paint(); };

  // drag: the wheel follows the pointer, then settles with a little carry
  const perPx = () => STEP / (items[0].offsetWidth * 1.21);
  let down = null;
  track.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    down = { x: e.clientX, y: e.clientY, a: angle, t: performance.now(), lx: e.clientX, lt: performance.now(), v: 0, live: false, id: e.pointerId };
    dragged = false;
  });
  track.addEventListener('pointermove', (e) => {
    if (!down || e.pointerId !== down.id) return;
    const dx = e.clientX - down.x;
    const dy = e.clientY - down.y;
    if (!down.live) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (Math.abs(dy) > Math.abs(dx)) { down = null; return; }   // vertical: the page scrolls
      down.live = true;
      dragged = true;
      fan.classList.add('is-dragging');
      track.setPointerCapture(e.pointerId);
    }
    const now = performance.now();
    if (now > down.lt) down.v = (e.clientX - down.lx) / (now - down.lt);
    down.lx = e.clientX; down.lt = now;
    angle = down.a + dx * perPx();
    paint();
  });
  const release = () => {
    if (!down) return;
    const carry = down.live ? Math.max(-2, Math.min(2, down.v * 180 * perPx() / STEP)) * STEP : 0;
    const wasLive = down.live;
    down = null;
    if (!wasLive) return;
    fan.classList.remove('is-dragging');
    settle(carry);
    setTimeout(() => { dragged = false; }, 60);
  };
  track.addEventListener('pointerup', release);
  track.addEventListener('pointercancel', release);
  track.addEventListener('dragstart', (e) => e.preventDefault());

  // keyboard: arrows turn the wheel, and tabbing to a card brings it to centre
  fan.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); turn(-1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); turn(1); }
  });
  items.forEach((item, i) => {
    item.querySelector('.fan__card').addEventListener('focus', (e) => {
      if (!e.target.matches(':focus-visible')) return;
      let a = (i * STEP + angle) % span;
      if (a > span / 2) a -= span;
      if (a < -span / 2) a += span;
      angle -= a;
      paint();
    });
  });

  paint();
})();

// Engine sound toggle. Never autoplays: the audio element is preload="none"
// and only a click starts it. Keyed on data attributes so the button and the
// <audio> can move to another section without touching this block.
(() => {
  const btn = document.querySelector('[data-sound]');
  const audio = document.querySelector('[data-sound-audio]');
  if (!btn || !audio) return;
  const set = (on) => {
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.setAttribute('aria-label', on ? 'Stop engine sound' : 'Play engine sound');
  };
  btn.addEventListener('click', () => {
    if (audio.paused) {
      audio.currentTime = 0;
      audio.play().then(() => set(true)).catch(() => set(false));
    } else {
      audio.pause();
      set(false);
    }
  });
  audio.addEventListener('ended', () => set(false));
  audio.addEventListener('pause', () => set(false));
})();

// Quote form (Web3Forms). Binds to #intake-form on whichever page carries it:
// contact.html and the homepage closing block share the markup.
// Web3Forms intake submission
(function () {
  var form = document.getElementById('intake-form');
  if (!form) return;
  var status = document.getElementById('form-status');

  function show(msg, ok) {
    status.textContent = msg;
    status.classList.toggle('is-ok', ok);
    status.classList.toggle('is-err', !ok);
  }

  function measure() { return (window.MKC && window.MKC.form) || null; }

  // Required fields are enforced by the browser, so a failed validation never
  // reaches the submit handler. Without this, a form that quietly stopped
  // being completable would look identical to a month of weak demand.
  var reportedInvalid = false;
  form.addEventListener('invalid', function (e) {
    if (reportedInvalid) return;      // one event per attempt, not one per field
    reportedInvalid = true;
    var m = measure();
    if (m) m.error('validation:' + (e.target.name || 'unknown'));
    setTimeout(function () { reportedInvalid = false; }, 0);
  }, true);

  form.addEventListener('submit', function (e) {
    e.preventDefault();

    var btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    show('Sending…', true);

    fetch(form.action, { method: 'POST', body: new FormData(form) })
      .then(function (res) { return res.json().then(function (json) { return { ok: res.ok, json: json }; }); })
      .then(function (r) {
        var m = measure();
        if (r.ok) {
          if (m) m.lead();
          form.reset();
          // reset() empties the hidden attribution fields too, so put them
          // back for anyone who submits a second vehicle.
          if (m) m.stamp();
          show('Received. Next, email your photos (VIN, four corners, damage) to mikeknightcustoms@hotmail.com.', true);
        } else {
          if (m) m.error('endpoint');
          show((r.json && r.json.message) || 'Something went wrong. Please call (530) 214-9949.', false);
        }
      })
      .catch(function () {
        var m = measure();
        if (m) m.error('network');
        show('Network error. Please try again or call (530) 214-9949.', false);
      })
      .then(function () { btn.disabled = false; });
  });
})();

// Photo lightbox — click any case or gallery photo to inspect it up close.
// Click the enlarged photo to zoom in further and pan by scrolling.
(() => {
  const photos = Array.from(document.querySelectorAll('.case__photo img, img[data-zoom], .compare img'));
  if (!photos.length) return;

  const lb = document.createElement('div');
  lb.className = 'lightbox';
  lb.setAttribute('role', 'dialog');
  lb.setAttribute('aria-modal', 'true');
  lb.setAttribute('aria-label', 'Photo viewer');
  lb.hidden = true;
  lb.innerHTML = [
    '<div class="lightbox__bar">',
    '  <p class="data lightbox__caption"></p>',
    '  <button type="button" class="lightbox__close" aria-label="Close photo viewer">Close ✕</button>',
    '</div>',
    '<div class="lightbox__stage">',
    '  <picture class="lightbox__pic"><img class="lightbox__img" alt="" /></picture>',
    '</div>',
    '<div class="lightbox__bar lightbox__bar--foot">',
    '  <button type="button" class="lightbox__arrow" data-dir="-1" aria-label="Previous photo">← Prev</button>',
    '  <p class="data lightbox__hint">Click photo to zoom · Esc to close</p>',
    '  <button type="button" class="lightbox__arrow" data-dir="1" aria-label="Next photo">Next →</button>',
    '</div>'
  ].join('\n');
  document.body.appendChild(lb);

  const stage = lb.querySelector('.lightbox__stage');
  const lbPicture = lb.querySelector('.lightbox__pic');
  const img = lb.querySelector('.lightbox__img');
  const caption = lb.querySelector('.lightbox__caption');
  const closeBtn = lb.querySelector('.lightbox__close');
  let idx = 0;
  let lastFocus = null;

  // A thumbnail inside <picture> only reports currentSrc once it has loaded, so
  // a photo opened before its lazy load would fall back to the JPEG. Copy the
  // thumbnail's own <source> list onto the viewer instead and let the browser
  // negotiate the format, exactly as it does for the thumbnail.
  const stageSources = (el) => {
    lbPicture.querySelectorAll('source').forEach((s) => s.remove());
    const pic = el.closest('picture');
    if (!pic) return;
    pic.querySelectorAll('source').forEach((s) => {
      lbPicture.insertBefore(s.cloneNode(false), img);
    });
  };

  const show = (i) => {
    idx = (i + photos.length) % photos.length;
    lb.classList.remove('is-zoomed');
    stageSources(photos[idx]);
    img.src = photos[idx].getAttribute('src');
    img.alt = photos[idx].alt;
    caption.textContent = `${idx + 1} / ${photos.length} · ${photos[idx].alt}`;
  };

  let lockedY = 0;

  const open = (i) => {
    lastFocus = document.activeElement;
    lockedY = window.scrollY;
    lb.hidden = false;
    // iOS Safari ignores overflow:hidden on body, so pin it instead
    document.body.style.position = 'fixed';
    document.body.style.top = `-${lockedY}px`;
    document.body.style.left = '0';
    document.body.style.right = '0';
    document.body.style.overflow = 'hidden';
    show(i);
    closeBtn.focus();
  };

  const close = () => {
    lb.hidden = true;
    lb.classList.remove('is-zoomed');
    document.body.style.position = '';
    document.body.style.top = '';
    document.body.style.left = '';
    document.body.style.right = '';
    document.body.style.overflow = '';
    const behavior = document.documentElement.style.scrollBehavior;
    document.documentElement.style.scrollBehavior = 'auto';
    window.scrollTo(0, lockedY);
    document.documentElement.style.scrollBehavior = behavior;
    if (lastFocus) lastFocus.focus();
  };

  closeBtn.addEventListener('click', close);
  stage.addEventListener('click', (e) => { if (e.target === stage) close(); });
  lb.querySelectorAll('.lightbox__arrow').forEach((btn) => {
    btn.addEventListener('click', () => show(idx + parseInt(btn.dataset.dir, 10)));
  });

  let swipeX = 0, swipeY = 0, swipeLive = false, swiped = false;
  stage.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1 || lb.classList.contains('is-zoomed')) { swipeLive = false; return; }
    swipeX = e.touches[0].clientX;
    swipeY = e.touches[0].clientY;
    swipeLive = true;
    swiped = false;
  }, { passive: true });
  stage.addEventListener('touchend', (e) => {
    if (!swipeLive) return;
    swipeLive = false;
    const t = e.changedTouches[0];
    const dx = t.clientX - swipeX;
    const dy = t.clientY - swipeY;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      swiped = true;
      show(idx + (dx < 0 ? 1 : -1));
    }
  }, { passive: true });

  img.addEventListener('click', (e) => {
    if (swiped) { swiped = false; return; }   // a swipe is not a zoom tap
    const rect = img.getBoundingClientRect();
    const fx = (e.clientX - rect.left) / rect.width;
    const fy = (e.clientY - rect.top) / rect.height;
    const zoomed = lb.classList.toggle('is-zoomed');
    if (zoomed) {
      // keep the clicked detail centered in the zoomed view
      stage.scrollLeft = fx * img.clientWidth - stage.clientWidth / 2;
      stage.scrollTop = fy * img.clientHeight - stage.clientHeight / 2;
    }
  });

  document.addEventListener('keydown', (e) => {
    if (lb.hidden) return;
    if (e.key === 'Escape') { close(); return; }
    if (e.key === 'ArrowLeft') { show(idx - 1); return; }
    if (e.key === 'ArrowRight') { show(idx + 1); return; }
    // aria-modal promises focus stays inside the dialog, so Tab has to wrap
    // instead of walking off into the page behind it.
    if (e.key === 'Tab') {
      const stops = lb.querySelectorAll('button');
      const first = stops[0];
      const last = stops[stops.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      else if (!lb.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    }
  });

  photos.forEach((el, i) => {
    // Comparator photos sit under the drag surface and take pointer-events:none,
    // so they get the dedicated button below instead of being clickable themselves.
    if (el.closest('.compare')) return;
    el.classList.add('is-zoomable');
    el.setAttribute('tabindex', '0');
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', `View larger photo: ${el.alt}`);
    el.addEventListener('click', () => open(i));
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(i); }
    });
  });

  // One "Full Photo" control per comparator. It opens whichever side the slider
  // is currently favouring, so a visitor inspecting the damage lands on the
  // before shot rather than the finished one.
  document.querySelectorAll('.compare').forEach((unit) => {
    const imgs = Array.from(unit.querySelectorAll('img'));
    if (imgs.length < 2) return;
    const before = imgs.find((im) => !im.classList.contains('compare__after'));
    const after = unit.querySelector('.compare__after');
    const range = unit.querySelector('input[type="range"]');

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'compare__zoom';
    btn.innerHTML = '<span aria-hidden="true">\u2922</span> Full Photo';
    btn.setAttribute('aria-label', 'Open the full uncropped photo and zoom in');
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      // clip-path is inset from the left, so a high value means before is on top.
      const showingBefore = !range || parseFloat(range.value) >= 50;
      const target = (showingBefore ? before : after) || imgs[0];
      const i = photos.indexOf(target);
      if (i > -1) open(i);
    });
    unit.appendChild(btn);
  });
})();

// Legal-page disclosures. Each section shows a one-line answer with the wordy
// version inside a <details>, so anything that jumps to a section has to open
// it first: a table-of-contents link, a pasted #fragment, or find-in-page in a
// browser that does not expand a <details> on its own.
const disclosures = Array.from(document.querySelectorAll('.disclose'));
if (disclosures.length) {
  const toggleAll = document.querySelector('[data-disclose-all]');
  if (toggleAll) {
    const relabel = () => {
      const allOpen = disclosures.every((d) => d.open);
      toggleAll.textContent = allOpen ? 'Collapse all' : 'Expand all';
      return allOpen;
    };
    toggleAll.addEventListener('click', () => {
      const opening = !relabel();
      disclosures.forEach((d) => { d.open = opening; });
      relabel();
    });
    disclosures.forEach((d) => d.addEventListener('toggle', relabel));
    relabel();
  }

  // Printing a privacy policy should put the whole policy on paper, so every
  // panel opens for the print and goes back to how the reader left it after.
  let closedForPrint = [];
  window.addEventListener('beforeprint', () => {
    closedForPrint = disclosures.filter((d) => !d.open);
    closedForPrint.forEach((d) => { d.open = true; });
  });
  window.addEventListener('afterprint', () => {
    closedForPrint.forEach((d) => { d.open = false; });
    closedForPrint = [];
  });

  const openFragment = () => {
    if (!location.hash) return;
    const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (!target) return;
    target.querySelectorAll('.disclose').forEach((d) => { d.open = true; });
  };
  window.addEventListener('hashchange', openFragment);
  openFragment();
}

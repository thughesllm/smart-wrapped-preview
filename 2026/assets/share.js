// Brand Wrapped — the story page: share buttons, moving between cards (swipe,
// tap, keys), motion as each card arrives, and the opt-in music. No dependencies.
(function () {
  var I18N = {}; try { I18N = JSON.parse(document.body.getAttribute('data-i18n') || '{}'); } catch (e) {}
  var toast = document.createElement('div'); toast.className = 'toast'; document.body.appendChild(toast);
  var say = function (t) { toast.textContent = t; toast.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(function () { toast.classList.remove('on'); }, 1800); };
  var copy = function (t) { return navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(t) : Promise.reject(); };
  document.querySelectorAll('[data-share-card]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var id = btn.getAttribute('data-share-card'), caption = btn.getAttribute('data-caption') || document.title;
      var url = btn.getAttribute('data-share-src') || 'cards/' + id + '-1080x1920.png';   // a photo card is a JPEG
      fetch(url).then(function (r) { if (!r.ok) throw new Error('no image'); return r.blob(); }).then(function (blob) {
        var jpg = /\.jpe?g$/i.test(url);
        var file = new File([blob], I18N.filePrefix + id + (jpg ? '.jpg' : '.png'), { type: jpg ? 'image/jpeg' : 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          return navigator.share({ files: [file], text: caption }).catch(function () {});
        }
        var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
        copy(caption).then(function () { say(I18N.savedCaption); }, function () { say(I18N.saved); });
      }).catch(function () { say(I18N.imageFailed); });
    });
  });
  document.querySelectorAll('[data-copy-link]').forEach(function (btn) {
    btn.addEventListener('click', function () { copy(location.href.split('#')[0]).then(function () { say(I18N.linkCopied); }, function () { say(location.href); }); });
  });
  document.querySelectorAll('[data-copy-caption]').forEach(function (btn) {
    btn.addEventListener('click', function () { copy(btn.getAttribute('data-copy-caption')).then(function () { say(I18N.captionCopied); }); });
  });
  var stage = document.querySelector('.stage');
  if (!stage) return;
  var cards = [].slice.call(stage.querySelectorAll('.card:not(.hero)'));
  var still = /[?&]capture/.test(location.search) || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var smooth = still ? 'auto' : 'smooth';

  // ---- moving between cards, across like a story: swipe (the scroll snaps), tap right/left, keys, wheel
  var current = function () { return Math.round(stage.scrollLeft / (stage.clientWidth || 1)); };
  var go = function (i) { i = Math.max(0, Math.min(cards.length - 1, i)); stage.scrollTo({ left: i * stage.clientWidth, behavior: smooth }); };
  // a mouse wheel or an up/down trackpad swipe turns one card per gesture (a sideways swipe scrolls natively)
  var quietUntil = 0;
  stage.addEventListener('wheel', function (e) {
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    e.preventDefault();
    var now = Date.now(), fresh = now > quietUntil; quietUntil = now + 300;
    if (fresh && Math.abs(e.deltaY) >= 4) go(current() + (e.deltaY > 0 ? 1 : -1));
  }, { passive: false });
  stage.addEventListener('click', function (e) {
    if (e.target.closest('a,button,input,select,textarea,label')) return;   // the card's own buttons do their own job
    if (window.getSelection && String(window.getSelection())) return;
    var r = stage.getBoundingClientRect();
    go(current() + (e.clientX - r.left < r.width / 3 ? -1 : 1));           // left third back, the rest forward
  });
  document.addEventListener('keydown', function (e) {
    var next = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, ' ': 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1 }[e.key];
    if (!next || e.target.closest('button,a,input,textarea')) return;
    e.preventDefault(); go(current() + next);
  });

  // ---- motion: each card builds as it arrives, and again if you come back -------------
  var NUM = /^(\$?)(\d[\d,]*(?:\.\d+)?)([MKk%]?)$/;
  var countUp = function (el) {
    if (!/^en/i.test(I18N.intl || '')) return;   // other number formats: no count-up, the final text stays
    if (el.children.length) return;
    var final = el.getAttribute('data-final') || el.textContent.trim();
    el.setAttribute('data-final', final);
    var m = final.match(NUM); if (!m || /^(19|20)\d\d$/.test(final)) return;   // a year does not count up
    var target = parseFloat(m[2].replace(/,/g, '')), dp = (m[2].split('.')[1] || '').length, commas = m[2].indexOf(',') > -1;
    var fmt = function (v) { return m[1] + (commas ? v.toLocaleString('en-AU', { minimumFractionDigits: dp, maximumFractionDigits: dp }) : v.toFixed(dp)) + m[3]; };
    var t0 = null, dur = 1100 + Math.min(700, target > 99 ? 500 : 0);
    var step = function (t) {
      if (document.body.classList.contains('capture')) { el.textContent = final; return; }
      t0 = t0 || t; var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = k < 1 ? fmt(target * e) : final;
      if (k < 1) requestAnimationFrame(step);
    };
    el.textContent = fmt(0); requestAnimationFrame(step);
  };
  if (!still && 'IntersectionObserver' in window) {
    document.documentElement.classList.add('anim');
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        var c = en.target;
        if (en.intersectionRatio >= 0.55 && !c.classList.contains('in')) {
          c.classList.add('in');
          [].forEach.call(c.querySelectorAll('.big'), function (el, i) { setTimeout(function () { countUp(el); }, 120 + i * 140); });
        } else if (en.intersectionRatio < 0.05) c.classList.remove('in');
      });
    }, { root: stage, threshold: [0, 0.05, 0.55] });
    cards.forEach(function (c) { io.observe(c); });
  } else cards.forEach(function (c) { c.classList.add('in'); });

  // ---- music: only on a tap (phones block sound until then), always mutable ----------
  var bed = document.getElementById('bed'), toggle = document.querySelector('.sound');
  var fadeTo = function (v, ms) {
    clearInterval(fadeTo.t); var from = bed.volume, t0 = Date.now();
    fadeTo.t = setInterval(function () { var k = Math.min(1, (Date.now() - t0) / ms); bed.volume = from + (v - from) * k; if (k === 1) clearInterval(fadeTo.t); }, 40);
  };
  var setMuted = function (m) { bed.muted = m; toggle.setAttribute('aria-pressed', m ? 'true' : 'false'); toggle.setAttribute('aria-label', m ? (I18N.unmute || 'Unmute') : (I18N.mute || 'Mute')); };
  // play() can still be refused (a browser or site setting that blocks sound): say so,
  // and let the speaker button start it, since that is a second, direct tap
  var start = function () {
    bed.volume = 0; setMuted(false);
    var p = bed.play();
    var ok = function () { fadeTo(0.8, 1500); };
    var refused = function () { setMuted(true); say(I18N.soundBlocked); };
    if (p && p.then) p.then(ok, refused); else ok();
    document.documentElement.classList.add('playing');
  };
  if (bed) bed.addEventListener('error', function () { if (document.documentElement.classList.contains('playing')) say(I18N.musicFailed); });
  document.querySelectorAll('[data-play]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (bed) start();
      setTimeout(function () { go(1); }, 250);
    });
  });
  if (toggle && bed) toggle.addEventListener('click', function () {
    if (bed.paused) { start(); return; }
    setMuted(!bed.muted);
  });
  document.addEventListener('visibilitychange', function () {
    if (!bed || !document.documentElement.classList.contains('playing')) return;
    if (document.hidden) bed.pause(); else { var p = bed.play(); if (p && p.catch) p.catch(function () {}); }
  });
})();

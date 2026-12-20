/* v3d — طبقة عرض 3D للصور: هيرو كبير + أقسام، مع ميل وبارالاكس */
(function () {
  'use strict';
  var CFG = window.V3D || {};
  if (!CFG.hero) return;
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  var css = document.createElement('style');
  css.textContent = [
    '.v3d-stage{position:relative;margin:0;display:grid;place-items:center;perspective:1200px;isolation:isolate}',
    '.v3d-stage img{display:block;width:100%;height:auto;max-height:78vh;object-fit:contain;border-radius:28px;',
    '  box-shadow:0 40px 70px -30px rgba(0,0,0,.45);',
    '  transform:rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg)) translateZ(0);transition:transform .25s ease-out;will-change:transform}',
    '.v3d-stage::after{content:"";position:absolute;inset:auto 12% -18px;height:36px;border-radius:50%;',
    '  background:radial-gradient(50% 50% at 50% 50%,rgba(0,0,0,.28),rgba(0,0,0,0) 70%);filter:blur(6px);z-index:-1}',
    '.v3d-art{margin:0 0 28px;display:block;perspective:1000px}',
    '.v3d-art img{display:block;width:100%;height:auto;border-radius:24px;box-shadow:0 30px 55px -28px rgba(0,0,0,.42);',
    '  transform:rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg));transition:transform .3s ease-out}',
    '.v3d-art figcaption{margin-top:10px;font-size:13px;opacity:.7;text-align:center}',
    '.v3d-fade{opacity:1}',
    '.v3d-in{opacity:1;transform:none}',
    '.v3d-hero-wrap{display:block;width:100%}',
    '.v3d-hero-bd{position:absolute;inset:0;z-index:0;overflow:hidden}',
    '.v3d-hero-bd img{width:100%;height:100%;object-fit:cover;object-position:center;display:block}',
    '.v3d-hero-card{margin:18px 16px 6px;padding:0;border-radius:26px;overflow:hidden;background:#fff;box-shadow:0 26px 60px -30px rgba(60,30,20,.55);position:relative;z-index:5}',
    '.v3d-hero-card img{display:block;width:100%;height:auto;aspect-ratio:1/1;object-fit:cover}',
    '.v3d-hero-sh{position:absolute;inset:0;z-index:1;pointer-events:none;background:linear-gradient(to top,rgba(0,0,0,.90) 0%,rgba(0,0,0,.62) 45%,rgba(0,0,0,.30) 100%)}',
    '.v3d-hero-ov{position:absolute;left:0;right:0;bottom:0;height:56%;z-index:2;pointer-events:none;display:grid;place-items:end center;padding:0 4% 3%}',
    '.v3d-hero-ov .v3d-stage{height:100%;width:100%;display:grid;place-items:end center}',
    '.v3d-hero-ov img{max-height:100%;width:auto;max-width:100%;object-fit:contain;border-radius:0;box-shadow:none;filter:drop-shadow(0 30px 40px rgba(0,0,0,.45))}',
    '.v3d-bg{position:absolute!important;inset:0;width:100%!important;height:100%!important;z-index:0}',
    '.v3d-bg .v3d-stage,.v3d-bg img{width:100%;height:100%;max-height:none;border-radius:0;box-shadow:none}',
    '.v3d-bg img{object-fit:cover;object-position:center}',
    '.v3d-bg .v3d-stage::after{display:none}',
    '@media(max-width:900px){.v3d-stage img{max-height:none;border-radius:22px}}'
  ].join('\n');
  document.head.appendChild(css);

  function tilt(el, img, max) {
    if (reduced) return;
    el.addEventListener('pointermove', function (e) {
      var r = el.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width - 0.5;
      var y = (e.clientY - r.top) / r.height - 0.5;
      img.style.setProperty('--ry', (x * max).toFixed(2) + 'deg');
      img.style.setProperty('--rx', (-y * max * 0.8).toFixed(2) + 'deg');
    });
    el.addEventListener('pointerleave', function () {
      img.style.setProperty('--ry', '0deg'); img.style.setProperty('--rx', '0deg');
    });
  }

  function heroEl() {
    var sels = ['#hero', '.hero', 'section.hero', '[data-stage="hero"]', '.stage--hero', '.panel--hero', '[class*="hero"]'];
    for (var i = 0; i < sels.length; i++) {
      var list = [].slice.call(document.querySelectorAll(sels[i]));
      for (var j = 0; j < list.length; j++) {
        var n = list[j];
        if (n.querySelector('h1') || (n.getBoundingClientRect().height > 240 && n.querySelector('h2,p'))) return n;
      }
    }
    var f = [].slice.call(document.querySelectorAll('section,header')).filter(function (n) { return n.querySelector('h1'); })[0];
    return f || null;
  }

  function buildStage(src) {
    var fig = document.createElement('figure');
    fig.className = 'v3d-stage v3d-fade';
    var img = document.createElement('img');
    img.src = src; img.alt = ''; img.loading = 'eager'; img.decoding = 'async';
    fig.appendChild(img);
    tilt(fig, img, 10);
    return fig;
  }

  var hero = (CFG && CFG.heroSel) ? document.querySelector(CFG.heroSel) : heroEl();

  function doHero() {
    if (!hero) return;
    hero.querySelectorAll('canvas').forEach(function (c) { c.style.display = 'none'; });
    var host = hero.querySelector('[class*="hero3d"],[data-hero3d],.hero-visual,.hero-art,.hero__visual,.hero__art,.hero-media,.hero__media');
    if (!host) { var cv = hero.querySelector('canvas'); if (cv) host = cv.parentElement; }
    var hcs0 = getComputedStyle(hero);
    var hasBgImg = hcs0.backgroundImage && hcs0.backgroundImage !== 'none' && /url\(/.test(hcs0.backgroundImage);
    var hrr0 = hero.getBoundingClientRect();
    var full = hrr0.height > (window.innerHeight || 800) * 0.72;
    if (CFG.heroCard) {
      var hc = document.createElement('figure');
      hc.className = 'v3d-hero-card';
      var him = document.createElement('img');
      him.src = CFG.hero; him.alt = ''; him.decoding = 'async';
      hc.appendChild(him);
      var copy = hero.querySelector('.hero__copy,h1');
      var anchor = copy ? (copy.closest('.hero__copy') || copy.parentElement) : null;
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(hc, anchor.nextSibling);
      else hero.appendChild(hc);
      [].slice.call(hero.querySelectorAll('*')).forEach(function (c) {
        var cs2 = getComputedStyle(c);
        if (cs2.position === 'fixed' || cs2.position === 'sticky') c.style.position = 'relative';
      });
      if (CFG.hideSel) { try { [].slice.call(document.querySelectorAll(CFG.hideSel)).forEach(function (e5) { e5.style.setProperty('display','none','important'); }); } catch (e6) {} }
      hero.classList.add('v3d-has-hero');
      document.body.classList.add('has-hero-3d');
      return;
    }
    if (full) {
      var hA0 = hero.getBoundingClientRect();
      hero.style.setProperty('background-image', 'url("' + CFG.hero + '")', 'important');
      hero.style.setProperty('background-size', 'cover', 'important');
      hero.style.setProperty('background-position', 'center', 'important');
      hero.style.setProperty('background-repeat', 'no-repeat', 'important');
      hero.style.setProperty('background-color', 'transparent', 'important');
      hero.style.setProperty('background-attachment', 'scroll', 'important');
      [].slice.call(hero.children).forEach(function (c) { if (c === shade) return; c.style.setProperty('background-image', 'none', 'important'); c.style.setProperty('background-color', 'transparent', 'important'); });
      if (CFG.hideSel) {
        try { [].slice.call(document.querySelectorAll(CFG.hideSel)).forEach(function (e2) { e2.style.setProperty('display', 'none', 'important'); }); } catch (e3) {}
      }
      [].slice.call(hero.querySelectorAll('img,picture,video,canvas,div,section,span')).forEach(function (c) {
        var r = c.getBoundingClientRect();
        if (!r.height || !r.width) return;
        if ((r.width * r.height) < (hA0.width * hA0.height) * 0.45) return;
        if ((c.textContent || '').trim().length > 2) return;
        c.style.setProperty('opacity', '0', 'important');
      });
      var shade = document.createElement('div');
      shade.className = 'v3d-hero-sh';
      shade.style.zIndex = '1';
      if (CFG.shade) shade.style.background = CFG.shade;
      hero.insertBefore(shade, hero.firstChild);
      if (CFG.panelSel) {
        try {
          [].slice.call(document.querySelectorAll(CFG.panelSel)).forEach(function (pn) {
            pn.style.setProperty('background', 'rgba(12,9,7,.62)', 'important');
            pn.style.setProperty('backdrop-filter', 'blur(6px)', 'important');
            pn.style.setProperty('border-radius', '18px', 'important');
            pn.style.setProperty('padding', '18px 16px', 'important');
            pn.style.setProperty('margin', '0 14px', 'important');
            pn.style.setProperty('position', 'relative', 'important');
            pn.style.setProperty('z-index', '3', 'important');
          });
        } catch (e4) {}
      }
      [].slice.call(hero.querySelectorAll('h1,h2,p,a,button,span,strong')).forEach(function (t) {
        t.style.setProperty('text-shadow', '0 2px 16px rgba(0,0,0,.9), 0 1px 3px rgba(0,0,0,.7)', 'important');
        if (CFG.panelSel) {
          t.style.setProperty('color', '#F7F0E7', 'important');
          t.style.setProperty('-webkit-text-fill-color', '#F7F0E7', 'important');
          t.style.setProperty('background', 'none', 'important');
        }
      });
      hero.classList.add('v3d-has-hero');
      document.body.classList.add('has-hero-3d');
      return;
    }
    var stage = buildStage(CFG.hero);
    if (host) {
      var hcs = getComputedStyle(host), hr = host.getBoundingClientRect(), hrr = hero.getBoundingClientRect();
      var isBg = (hcs.position === 'absolute' || hcs.position === 'fixed') || (hr.height > hrr.height * 0.8 && hr.width > hrr.width * 0.8);
      host.innerHTML = '';
      host.appendChild(stage);
      if (isBg) host.classList.add('v3d-bg');
      host.style.minHeight = '0';
      if (!isBg) host.style.width = '100%';
    } else {
      if (hasBgImg) {
        hero.style.backgroundImage = 'none';
        hero.style.backgroundColor = CFG.bg || '#111';
      }
      [].slice.call(hero.querySelectorAll('img,picture,video')).forEach(function (m) {
        var r = m.getBoundingClientRect();
        if (r.width > 180 && r.height > 110) m.style.display = 'none';
      });
      var wrap = document.createElement('div');
      wrap.className = 'v3d-hero-wrap';
      wrap.appendChild(stage);
      hero.appendChild(wrap);
    }
    hero.classList.add('v3d-has-hero');
    document.body.classList.add('has-hero-3d');
  }

  function doSections() {
    var secs = CFG.secs || [];
    if (!secs.length) return;
    var vh = window.innerHeight || 640;
    var picked = [].slice.call(document.querySelectorAll('section')).filter(function (s) {
      if (hero && (s === hero || s.contains(hero))) return false;
      if (/hero/i.test(s.className || '') || /hero/i.test(s.id || '')) return false;
      if (s.querySelector('canvas')) return false;
      var r = s.getBoundingClientRect();
      return r.height >= vh * 0.35 && r.width > 220;
    }).slice(0, secs.length);
    picked.forEach(function (s, i) {
      var spec = secs[i];
      var fig = document.createElement('figure');
      fig.className = 'v3d-art v3d-fade';
      var img = document.createElement('img');
      img.src = spec.img; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
      fig.appendChild(img);
      if (spec.cap) { var c = document.createElement('figcaption'); c.textContent = spec.cap; fig.appendChild(c); }
      tilt(fig, img, 7);
      s.insertBefore(fig, s.firstChild);
      for (var k = 0; k < s.children.length; k++) {
        var el = s.children[k];
        if (el === fig) continue;
        var cs = getComputedStyle(el);
        if (cs.position === 'static') el.style.position = 'relative';
        if (cs.zIndex === 'auto') el.style.zIndex = '1';
      }
    });
  }

  doHero();
  doSections();

  var faders = [].slice.call(document.querySelectorAll('.v3d-fade'));
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('v3d-in'); io.unobserve(e.target); } });
    }, { threshold: 0.12 });
    faders.forEach(function (f) { io.observe(f); });
  } else { faders.forEach(function (f) { f.classList.add('v3d-in'); }); }

  if (!reduced) {
    var ticking = false;
    window.addEventListener('scroll', function () {
      if (ticking) return; ticking = true;
      requestAnimationFrame(function () {
        ticking = false;
        faders.forEach(function (f) {
          var img = f.querySelector('img');
          if (!img) return;
          var r = f.getBoundingClientRect();
          var off = (r.top + r.height / 2 - window.innerHeight / 2) / window.innerHeight;
          if (Math.abs(off) < 1.2) img.style.transform = 'translate3d(0,' + (off * -14).toFixed(1) + 'px,0) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg))';
        });
      });
    }, { passive: true });
  }
  document.body.classList.add('v3d-ready');
})();

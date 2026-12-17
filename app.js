/* سُفرة — scroll position maps to the reference video's timeline (0 → 9.87s) */
(function () {
  'use strict';

  var TOTAL = 9.87;                 // seconds in the reference video
  var track = document.getElementById('track');
  var nav = document.getElementById('nav');
  var thread = document.querySelector('.thread');
  var threadBar = thread.querySelector('i');
  var index = document.getElementById('index');
  var loader = document.getElementById('loader');

  var stages = [].slice.call(document.querySelectorAll('.stage')).map(function (el) {
    var img = el.querySelector('.stage__img');
    var amb = el.querySelector('.stage__amb');
    if (img && amb) img.addEventListener('load', function () { setAmb(amb, img); });
    if (img && amb && img.getAttribute('src')) setAmb(amb, img);
    return {
      el: el,
      a: parseFloat(el.dataset.a),
      b: parseFloat(el.dataset.b),
      img: img,
      len: parseFloat(el.dataset.b) - parseFloat(el.dataset.a),
      last: 0,
      loaded: false
    };
  });

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var narrow = window.matchMedia('(max-width: 760px)');
  var vh = 0, range = 0, ticking = false;

  function measure() {
    vh = window.innerHeight;
    range = Math.max(1, track.offsetHeight - vh);
  }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function setAmb(amb, img) {
    var u = img.currentSrc || img.src;
    if (u) amb.style.backgroundImage = 'url("' + u + '")';
  }

  // images below the first screen are fetched only as the timeline approaches them
  function loadStage(s) {
    if (s.loaded) return;
    s.loaded = true;
    var imgs = s.el.querySelectorAll('img[data-src],img[data-srcset]');
    for (var k = 0; k < imgs.length; k++) {
      var im = imgs[k];
      if (im.dataset.srcset) { im.sizes = im.dataset.sizes || '100vw'; im.srcset = im.dataset.srcset; }
      if (im.dataset.src) im.src = im.dataset.src;
      im.removeAttribute('data-src'); im.removeAttribute('data-srcset'); im.removeAttribute('data-sizes');
    }
    var amb = s.el.querySelector('.stage__amb');
    if (s.img && amb) setAmb(amb, s.img);
  }

  // the visit block loads when it comes into view
  var visit = document.getElementById('visit');
  function loadVisit() {
    var imgs = visit.querySelectorAll('img[data-src],img[data-srcset]');
    for (var k = 0; k < imgs.length; k++) {
      var im = imgs[k];
      if (im.dataset.srcset) { im.sizes = im.dataset.sizes || '100vw'; im.srcset = im.dataset.srcset; }
      if (im.dataset.src) im.src = im.dataset.src;
      im.removeAttribute('data-src'); im.removeAttribute('data-srcset'); im.removeAttribute('data-sizes');
    }
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      for (var k = 0; k < es.length; k++) if (es[k].isIntersecting) { loadVisit(); break; }
    }, { rootMargin: '600px' }).observe(visit);
  } else { loadVisit(); }
  function ease(t) { return t * t * (3 - 2 * t); }

  function paint() {
    ticking = false;
    var y = window.scrollY || window.pageYOffset;
    var p = clamp(y / range, 0, 1);
    var t = p * TOTAL;

    // crossfade width: 18% of each stage on desktop, 10% on phones
    var cf = narrow.matches ? 0.10 : 0.18;

    var darkOp = 0;

    for (var i = 0; i < stages.length; i++) {
      var s = stages[i];
      var op;
      if (i === 0) {
        op = 1;
      } else {
        var w = cf * s.len;
        op = clamp((t - (s.a - w)) / w, 0, 1);
        // once a stage is fully covered, drop it so it stops compositing
        if (t > s.b) op = 0;
      }
      if (op !== s.last) {
        s.el.style.opacity = op.toFixed(3);
        s.last = op;
        if (op > 0.35) { s.el.classList.add('is-live'); } else { s.el.classList.remove('is-live'); }
      }

      if (t > s.a - 1.7) loadStage(s);

      // local parallax: slow zoom-out + drift, only while the stage is on screen
      if (s.img && !reduce && op > 0.001) {
        var lp = clamp((t - s.a) / s.len, 0, 1);
        s.img.style.setProperty('--zoom', (1.07 - 0.07 * lp).toFixed(4));
        s.img.style.setProperty('--shift', ((1.2 - 2.4 * lp) * vh / 100).toFixed(2) + 'px');
      }

      if (s.el.classList.contains('stage--dark') || s.el.classList.contains('stage--warm')) darkOp = Math.max(darkOp, op);
    }

    // nav + index invert on the dark stage
    var dark = darkOp > 0.45;
    if (nav.dataset.dark !== String(dark)) {
      nav.dataset.dark = String(dark);
      var ink = dark ? '#f6f0e4' : '#1a1310';
      document.documentElement.style.setProperty('--nav-ink', ink);
      document.documentElement.style.setProperty('--nav-bg', dark ? 'rgba(255,255,255,.14)' : 'rgba(255,255,255,.42)');
      document.documentElement.style.setProperty('--nav-line', dark ? 'rgba(246,240,228,.22)' : 'rgba(26,19,16,.10)');
    }

    // the thread: one line, growing with the pour
    var tp = clamp((t - 3.2) / 3.6, 0, 1);
    threadBar.style.setProperty('--thread', tp.toFixed(4));
    var top = clamp((t - 3.1) / 0.35, 0, 1);
    var out = clamp((7.35 - t) / 0.5, 0, 1);
    thread.style.opacity = (Math.min(top, out) * 0.9).toFixed(3);

    // section index
    var active = t < 1.4 ? 0 : t < 3.5 ? 1 : t < 5.95 ? 2 : t < 7.3 ? 3 : 4;
    if (index.dataset.on !== String(active)) {
      index.dataset.on = String(active);
      [].forEach.call(index.children, function (li, n) {
        li.classList.toggle('is-on', n + 1 === active);
      });
    }

    // the three numbers build up across the pour
    var dp = clamp((t - 3.5) / 2.45, 0, 1);
    var e = ease(dp);
    setNum('temp', Math.round(4 + 4 * e) + '');
    setNum('gram', Math.round(180 + 140 * e) + '');
    var secs = Math.round(20 + (90 - 20) * e);
    setNum('time', Math.floor(secs / 60) + ':' + ('0' + (secs % 60)).slice(-2));
  }

  var nums = {};
  function setNum(key, val) {
    if (nums[key] === val) return;
    nums[key] = val;
    var el = document.querySelector('[data-count="' + key + '"]');
    if (el) el.textContent = val;
  }

  function onScroll() {
    if (!ticking) { ticking = true; requestAnimationFrame(paint); }
  }

  function goTo(time) {
    window.scrollTo({ top: (time / TOTAL) * range, behavior: 'smooth' });
  }

  // nav shortcuts jump the timeline
  [].forEach.call(document.querySelectorAll('[data-time]'), function (b) {
    b.addEventListener('click', function () { goTo(parseFloat(b.dataset.time)); });
  });

  /* ---------- طلب في خطوة واحدة ---------- */
  var order = document.getElementById('order');
  var orderForm = document.getElementById('orderForm');
  var orderPick = document.getElementById('orderPick');
  var orderMeta = document.getElementById('orderMeta');
  var orderNote = document.getElementById('orderNote');
  var count = 0, basket = document.getElementById('basket'), badge = document.getElementById('basketCount');

  function priceOf(name) {
    var btn = document.querySelector('.add[data-name="' + name + '"]');
    if (!btn) return '';
    var row = btn.parentNode;
    var b = row ? row.querySelector('[data-price]') : null;
    return b ? b.textContent.trim() : '';
  }
  var WA_NUMBER = '201225754188';
  function num(v) {
    var map = '٠١٢٣٤٥٦٧٨٩';
    var s2 = String(v || '').replace(/[٠-٩]/g, function (d) { return map.indexOf(d); }).replace(/[^0-9]/g, '');
    return parseInt(s2, 10) || 0;
  }
  function money(n) { return n + ' ج.م'; }
  function qty() {
    var q = orderForm && orderForm.qty ? parseInt(orderForm.qty.value, 10) : 1;
    return (q > 0 && q <= 20) ? q : 1;
  }
  function setMeta(name) {
    if (!orderMeta) return;
    var total = num(priceOf(name)) * qty();
    orderMeta.textContent = 'كوب ٣٥٠ مل' + (qty() > 1 && total ? ' · الإجمالي ' + money(total) : '');
  }
  function openOrder(name) {
    if (!order) return;
    name = name || (orderPick && orderPick.value) || 'برتقال';
    if (orderPick && orderPick.value !== name) orderPick.value = name;
    setMeta(name);
    order.hidden = false;
    requestAnimationFrame(function () { order.classList.add('in'); });
    var f = orderForm.querySelector('input[name=name]');
    if (f) setTimeout(function () { f.focus({ preventScroll: true }); }, 280);
  }
  function closeOrder() {
    if (!order) return;
    order.classList.remove('in');
    setTimeout(function () { order.hidden = true; }, 210);
  }
  if (order) {
    order.addEventListener('click', function (e) {
      if (e.target.hasAttribute('data-close')) closeOrder();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !order.hidden) closeOrder();
    });
  }
  if (orderForm) {
    orderForm.addEventListener('input', function () {
      if (orderNote && orderNote.className === 'order__note') orderNote.textContent = '';
    });
    orderForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var nm = orderForm.name.value.trim();
      var ph = orderForm.phone.value.trim();
      if (nm.length < 2) { orderNote.className = 'order__note'; orderNote.textContent = 'اكتب اسمك الأول.'; return; }
      if (!/^[0-9+\s()-]{8,}$/.test(ph)) { orderNote.className = 'order__note'; orderNote.textContent = 'الرقم ناقص — اكتبه كامل.'; return; }
      var picked = orderPick ? orderPick.value : 'برتقال';
      var q = qty();
      var unit = num(priceOf(picked));
      var addr = orderForm.addr ? orderForm.addr.value.trim() : '';
      var lines = ['طلب من موقع عصارة', 'النوع: ' + picked + (q > 1 ? ' × ' + q : '')];
      if (unit) lines.push('السعر: ' + money(unit));
      if (unit) lines.push('الإجمالي: ' + money(unit * q));
      lines.push('الاسم: ' + nm, 'الموبايل: ' + ph);
      if (addr) lines.push('العنوان: ' + addr);
      var url = 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(lines.join('\n'));
      orderNote.className = 'order__note ok';
      orderNote.textContent = 'بنفتح واتساب بالطلب…';
      var win = window.open(url, '_blank');
      if (!win) window.location.href = url;
      orderForm.reset();
      setMeta(picked);
      setTimeout(closeOrder, 1600);
    });
  }

  // قايمة الأنواع في الشيت — نفس أصناف المنيو بأسعارها
  var addBtns = [].slice.call(document.querySelectorAll('.add'));
  if (orderPick) {
    addBtns.forEach(function (b) {
      var nm = b.getAttribute('data-name');
      var o = document.createElement('option');
      o.value = nm;
      var pr = priceOf(nm);
      o.textContent = pr ? nm + ' — ' + pr : nm;
      orderPick.appendChild(o);
    });
    orderPick.addEventListener('change', function () { setMeta(orderPick.value); });
    if (orderPick.options.length) setMeta(orderPick.value);
  }
  if (orderForm && orderForm.qty) {
    orderForm.qty.addEventListener('input', function () { setMeta(orderPick ? orderPick.value : ''); });
    orderForm.qty.addEventListener('change', function () { setMeta(orderPick ? orderPick.value : ''); });
  }

  // كل زر "اطلب" بيفتح الشيت بالنوع بتاعه
  var lastItem = '';
  addBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      count++;
      lastItem = b.getAttribute('data-name');
      if (badge) badge.textContent = count;
      if (basket) { basket.classList.add('is-bump'); setTimeout(function () { basket.classList.remove('is-bump'); }, 260); }
      openOrder(lastItem);
    });
  });

  // زر "اطلب دلوقتي" في الغلاف + السلّة
  var heroCta = document.querySelector('.hero__foot .btn');
  if (heroCta) heroCta.addEventListener('click', function (e) { e.preventDefault(); openOrder(lastItem || 'برتقال'); });
  if (basket) basket.addEventListener('click', function (e) { e.preventDefault(); openOrder(lastItem || 'برتقال'); });

  // booking form
  var form = document.getElementById('book'), ok = document.getElementById('bookOk');
  if (form) {
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var bad = null;
      [].forEach.call(form.querySelectorAll('[required]'), function (f) {
        if (!f.value.trim()) bad = bad || f;
      });
      if (bad) { bad.focus(); ok.textContent = 'محتاجين نعرف البيانات دي الأول.'; ok.classList.add('is-on'); return; }
      var plan = form.plan.value || 'أسبوعي';
      var cups = form.cups.value || '5';
      ok.textContent = 'وصلنا اشتراكك ' + plan + '. عدد الأكواب: ' + cups + '. هنكلمك نأكد قبل أول كوب.';
      ok.classList.add('is-on');
      form.reset();
      form.cups.value = '5';
    });
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { measure(); paint(); });
  if (narrow.addEventListener) narrow.addEventListener('change', function () { paint(); });

  measure();
  paint();
  /* الستارة متقعدش قدام أول شاشة — تختفي على طول */
  loader.style.transition = 'opacity .25s ease';
  loader.classList.add('is-off');
  // deep link to a beat: index.html?t=3.5
  var qs = new URLSearchParams(location.search).get('t');
  if (qs !== null && !isNaN(parseFloat(qs))) {
    window.scrollTo(0, (clamp(parseFloat(qs), 0, TOTAL) / TOTAL) * range);
    paint();
  }

  window.addEventListener('load', function () {
    loader.classList.add('is-off');
    measure();
    paint();
  });
  loadStage(stages[0]);
  setTimeout(function () { loader.classList.add('is-off'); }, 2200);
})();

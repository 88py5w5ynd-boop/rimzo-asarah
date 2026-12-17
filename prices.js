/* prices.js — نسخة العرض: الأسعار بتتقرا من menu.json المدمج مع الموقع */
(function () {
  'use strict';
  var AR = ['\u0660','\u0661','\u0662','\u0663','\u0664','\u0665','\u0666','\u0667','\u0668','\u0669'];
  function ar(s) { return String(s).replace(/[0-9]/g, function (d) { return AR[+d]; }); }
  function fmt(v, mode) {
    var s = String(v);
    if (mode === 'ar') return ar(s);
    if (mode === 'lat-unit') return s + ' \u062c.\u0645';
    if (mode === 'ar-unit') return ar(s) + ' \u062c.\u0645';
    return s;
  }
  function apply(items) {
    var map = {};
    (items || []).forEach(function (it) { map[it.id] = it; });
    var nodes = document.querySelectorAll('[data-price]');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var it = map[el.getAttribute('data-price')];
      if (!it || it.price === null || it.price === undefined || it.price === '') continue;
      el.textContent = fmt(it.price, el.getAttribute('data-fmt'));
      el.setAttribute('data-price-live', '1');
    }
    if (typeof window.__setMenuPrices === 'function') {
      var byName = {};
      (items || []).forEach(function (it) { if (it.name) byName[it.name] = it.price; });
      window.__setMenuPrices(byName);
    }
    document.documentElement.setAttribute('data-prices', 'live');
  }
  function load() {
    fetch('menu.json', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (d) {
        window.MENU_DATA = d;
        document.documentElement.setAttribute('data-prices-source', 'menu.json');
        apply(d.items);
      })
      .catch(function () { document.documentElement.setAttribute('data-prices', 'default'); });
  }
  window.addEventListener('message', function (e) {
    var d = e.data;
    if (!d || d.type !== 'menu-preview' || !d.items) return;
    apply(d.items);
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', load);
  else load();
})();

/* طبقة السحابة — بيانات الموقع بتتحفظ في Supabase وبتظهر لكل الزوار، مش على جهاز واحد */
(function () {
  'use strict';
  var SITE = 'asarah';
  var KEY = 'asarah.data.v1';
  var SUPA = 'https://synmqwwtpxarffkrhpkz.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN5bm1xd3d0cHhhcmZma3JocGt6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc1OTgzNzgsImV4cCI6MjExMzE3NDM3OH0.g0cvCsb8FfA7zJPsgdCg65FKiLKEyB9eb1SM6FUKVHQ';
  var model = null;
  var rowUrl = SUPA + '/rest/v1/site_data?site_id=eq.' + encodeURIComponent(SITE) + '&key=eq.' + encodeURIComponent(KEY) + '&select=value';

  /* بنجيب بيانات المحل قبل ما الصفحة ترسم */
  try {
    var x = new XMLHttpRequest();
    x.open('GET', rowUrl, false);
    x.setRequestHeader('apikey', ANON);
    x.setRequestHeader('Authorization', 'Bearer ' + ANON);
    x.send();
    if (x.status === 200) {
      var rows = JSON.parse(x.responseText || '[]');
      if (rows.length && rows[0].value) model = rows[0].value;
    }
  } catch (e) {}

  try { window.__RIMZO_WA = String((model.settings && model.settings.whatsapp) || '').replace(/\D/g, '') || '201000000000'; } catch (e) {}
  window.RimzoCloud = { site: SITE, key: KEY, model: model, supa: SUPA, anon: ANON };
  if (!model) return;

  var AR = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  function ar(s) { return String(s).replace(/[0-9]/g, function (d) { return AR[+d]; }); }
  function money(v, fmt) {
    if (v === '' || v === null || v === undefined) return null;
    if (fmt === 'firstNode') return ar(v);
    if (fmt === 'ar-unit') return ar(v) + ' ج.م';
    if (fmt === 'unit') return v + ' ج.م';
    if (fmt === 'ar') return ar(v);
    return String(v);
  }

  /* قائمة المنيو للصفحات اللي بترسم بالجافاسكريبت */
  try {
    window.__CLOUD_MENU = (model.products || []).filter(function (p) { return !p.hidden; }).map(function (p) {
      return { id: p.id, n: p.name, c: p.category || '', s: '', p: (p.price === '' || p.price == null) ? '' : p.price + ' ج.م' };
    });
  } catch (e) {}

  /* المنيو والأسعار: أي طلب لـmenu.json بيرجع نسخة السحابة */
  if (model.products && model.products.length) {
    var of = window.fetch;
    window.fetch = function (input) {
      var u = typeof input === 'string' ? input : (input && input.url) || '';
      if (/menu\.json|jsonstorage\.com/.test(u)) {
        var items = model.products.filter(function (p) { return !p.hidden; }).map(function (p) {
          return { id: p.id, name: p.name, section: p.category || '', price: p.price === '' || p.price == null ? null : +p.price };
        });
        var body = {
          site: SITE,
          currency: (model.settings && model.settings.currency) || 'ج.م',
          items: items,
          updated: new Date().toISOString().slice(0, 10)
        };
        return Promise.resolve(new Response(JSON.stringify(body), {
          status: 200, headers: { 'Content-Type': 'application/json' }
        }));
      }
      return of.apply(window, arguments);
    };
  }

  function setText(el, val) {
    if (el && el.textContent.trim() !== String(val)) el.textContent = val;
  }
  function setFirstNumber(el, v) {
    var tn = firstTextNode(el);
    if (!tn) { setText(el, String(v)); return; }
    var nv = tn.nodeValue.replace(/^[\s]*[\d\u0660-\u0669]+/, ar(v));
    if (nv !== tn.nodeValue) tn.nodeValue = nv;
  }
  function firstTextNode(el) {
    for (var i = 0; i < el.childNodes.length; i++) {
      var n = el.childNodes[i];
      if (n.nodeType === 3 && n.nodeValue.trim()) return n;
    }
    return null;
  }

  function applyTexts() {
    (model.texts || []).forEach(function (t) {
      if (!t || !t.sel) return;
      try { var el = document.querySelector(t.sel); if (el) setText(el, t.text); } catch (e) {}
    });
  }

  function applyImages() {
    (model.images || []).forEach(function (im) {
      if (!im || !im.sel || !im.src) return;
      try {
        var el = document.querySelector(im.sel);
        if (!el) return;
        if (el.tagName === 'IMG' || el.tagName === 'SOURCE') {
          if (el.getAttribute('src') !== im.src) el.setAttribute('src', im.src);
          el.removeAttribute('srcset');
        } else if (el.style) {
          el.style.backgroundImage = 'url("' + im.src + '")';
        }
      } catch (e) {}
    });
  }

  function applyProducts() {
    (model.products || []).forEach(function (p) {
      try {
        if (p.hidden) return;
        if (p.nameSel) { var n = document.querySelector(p.nameSel); if (n) setText(n, p.name); }
        var val = money(p.price, p.priceFmt);
        if (p.dataSel && p.price !== '' && p.price != null) {
          var ds = document.querySelectorAll(p.dataSel);
          for (var k = 0; k < ds.length; k++) ds[k].setAttribute('data-price', p.price);
        }
        if (p.priceSel && val !== null) {
          var el = document.querySelector(p.priceSel);
          if (el) {
            if (p.priceFmt === 'firstNode') setFirstNumber(el, p.price);
            else setText(el, val);
          }
        }
      } catch (e) {}
    });
  }

  function applyContact() {
    var s = model.settings || {};
    var wa = String(s.whatsapp || '').replace(/\D/g, '');
    var ph = String(s.phone || '');
    var phDigits = ph.replace(/\D/g, '');
    var waOrig = String(s.whatsappOrig || '').replace(/\D/g, '');
    var links = document.querySelectorAll('a[href]');
    for (var i = 0; i < links.length; i++) {
      var a = links[i], h = a.getAttribute('href') || '';
      if (wa && /wa\.me\//.test(h) && waOrig) a.setAttribute('href', h.replace(/wa\.me\/\d+/, 'wa.me/' + wa));
      else if (wa && /wa\.me\//.test(h) && !waOrig) a.setAttribute('href', h.replace(/wa\.me\/\d+/, 'wa.me/' + wa));
      if (phDigits && /^tel:/.test(h)) a.setAttribute('href', 'tel:+' + phDigits);
    }
    var pairs = [];
    if (s.phoneOrig && ph) pairs.push([s.phoneOrig, ph]);
    if (s.phoneOrig && ph) pairs.push([String(s.phoneOrig).replace(/\D/g, ''), phDigits]);
    if (s.whatsappOrig && wa) pairs.push([String(s.whatsappOrig), wa]);
    if (!pairs.length) return;
    var tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
    var node;
    while ((node = tw.nextNode())) {
      var v = node.nodeValue, nv = v;
      for (var k = 0; k < pairs.length; k++) {
        if (pairs[k][0] && pairs[k][0] !== pairs[k][1]) nv = nv.split(pairs[k][0]).join(pairs[k][1]);
      }
      if (nv !== v) node.nodeValue = nv;
    }
  }


  /* أسعار بطاقات بترسم بالجافاسكريبت: بنلاقي الكارت بالاسم ونغيّر أول رقم في السعر */
  function cardPricePatch() {
    (model.products || []).forEach(function (p) {
      if (p.priceSel || !p.name || p.price === '' || p.price == null) return;
      try {
        var cands = document.querySelectorAll('article,li,div,section');
        var card = null;
        for (var i = 0; i < cands.length; i++) {
          var el = cands[i];
          if (el.children.length > 6) continue;
          var hit = null;
          for (var j = 0; j < el.children.length; j++) {
            var c = el.children[j];
            if (c.children.length === 0 && c.textContent.trim() === p.name) { hit = c; break; }
          }
          if (hit) { card = el; break; }
        }
        if (!card) return;
        var pr = card.querySelector('[class*="price"], [data-price]');
        if (!pr) return;
        var tn = firstTextNode(pr);
        if (!tn) return;
        var v = tn.nodeValue;
        if (!/^[\s]*[\d\u0660-\u0669]/.test(v)) return;
        var nv = v.replace(/^[\s]*[\d\u0660-\u0669]+/, ar(p.price));
        if (nv !== v) tn.nodeValue = nv;
      } catch (e) {}
    });
  }


  /* قائمة المنتجات بتترسم من البيانات — إضافة أو مسح منتج من اللوحة بيظهر هنا */
  var LIST = {"container": "#cards", "item": "li.card", "name": "h3", "price": "b[data-price]", "priceFmt": "ar-unit", "desc": "p.card__notes", "img": "img", "attrs": [{"sel": "b[data-price]", "attr": "data-price", "from": "id"}, {"sel": "button.add", "attr": "data-name", "from": "name"}]};
  function matchItem(node, name) {
    var nm = node.querySelector(LIST.name);
    if (!nm) return false;
    var t = nm.textContent.trim();
    return t === name || t.indexOf(name + ' ') === 0 || t.indexOf(name + ' ·') === 0;
  }
  function groupFor(box, cat) {
    if (!LIST.group || !cat) return box;
    var gs = box.querySelectorAll(LIST.group.sel);
    for (var i = 0; i < gs.length; i++) {
      var h = gs[i].querySelector(LIST.group.head);
      if (h && h.textContent.trim().indexOf(cat) === 0) return gs[i];
    }
    return gs.length ? gs[gs.length - 1] : box;
  }
  function fillItem(node, p) {
    var nm = node.querySelector(LIST.name);
    if (nm) setText(nm, p.name);
    var pr = node.querySelector(LIST.price);
    if (pr) {
      var val = money(p.price, LIST.priceFmt || 'firstNode');
      if (val !== null) {
        if ((LIST.priceFmt || 'firstNode') === 'firstNode') setFirstNumber(pr, p.price);
        else setText(pr, val);
      }
    }
    if (LIST.desc && p.desc) { var d = node.querySelector(LIST.desc); if (d) setText(d, p.desc); }
    if (LIST.img && p.img) { var im = node.querySelector(LIST.img); if (im) { im.setAttribute('src', p.img); im.removeAttribute('srcset'); } }
    (LIST.attrs || []).forEach(function (a) {
      var el = node.querySelector(a.sel);
      if (!el) return;
      var v = a.from === 'id' ? p.id : a.from === 'price' ? p.price : a.from === 'name' ? p.name : '';
      if (v !== '' && v != null) el.setAttribute(a.attr, v);
    });
    if (LIST.linkSel) {
      var a = node.querySelector(LIST.linkSel);
      if (a && !/^https?:/.test(a.getAttribute('href') || '') || (a && /wa\.me/.test(a.getAttribute('href') || ''))) {
        var wa = String((model.settings && model.settings.whatsapp) || '').replace(/\D/g, '');
        if (wa) a.setAttribute('href', 'https://wa.me/' + wa + '?text=' + encodeURIComponent('سلام، عايز أطلب ' + p.name + ' من ' + ((model.settings && model.settings.name) || '') + '.'));
      }
    }
  }
  function renderList() {
    if (!LIST) return;
    var box = document.querySelector(LIST.container);
    if (!box) return;
    var items = Array.prototype.slice.call(box.querySelectorAll(LIST.item));
    if (!items.length) return;
    var tmpl = items[0].cloneNode(true);
    var prods = (model.products || []).filter(function (p) { return !p.hidden; });
    var used = [];
    prods.forEach(function (p) {
      if (p.deleted) return;
      var node = null;
      for (var i = 0; i < items.length; i++) {
        if (used[i]) continue;
        if (matchItem(items[i], p.name)) { node = items[i]; used[i] = 1; break; }
      }
      var isNew = false;
      if (!node) {
        if (!p.added) return;
        node = tmpl.cloneNode(true);
        isNew = true;
      }
      fillItem(node, p);
      if (isNew) groupFor(box, p.category).appendChild(node);
    });
    prods.forEach(function (p) {
      if (!p.deleted) return;
      for (var i = 0; i < items.length; i++) {
        if (used[i]) continue;
        if (matchItem(items[i], p.name)) { used[i] = 1; if (items[i].parentNode) items[i].parentNode.removeChild(items[i]); }
      }
    });
  }
  window.__RimzoList = renderList;

  function applyAll() {
    try { applyTexts(); applyContact(); applyImages(); applyProducts(); cardPricePatch(); } catch (e) {}
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', applyAll);
  else applyAll();
  setTimeout(applyAll, 400);
  setTimeout(applyAll, 1400);
  setTimeout(applyAll, 3000);

  /* المحتوى اللي بيرسم بالجافاسكريبت بعد التحميل */
  try {
    var pending = false;
    var mo = new MutationObserver(function () {
      if (pending) return;
      pending = true;
      setTimeout(function () { pending = false; applyAll(); }, 250);
    });
    var start = Date.now();
    document.addEventListener('DOMContentLoaded', function () {
      mo.observe(document.body, { childList: true, subtree: true });
      setTimeout(function () { mo.disconnect(); }, 12000);
    });
  } catch (e) {}
})();

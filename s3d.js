/* s3d — مجسمات WebGL حقيقية لكل قسم في الصفحة.
   محرك واحد (renderer واحد) والـcanvas بيتنقل بين الأقسام حسب اللي في الشاشة.
   بيتوقف تماماً لما مفيش قسم ظاهر. لو WebGL مش متاح: body.no-3d وطبقة الـCSS الاحتياطية تشتغل. */
import * as THREE from './three.min.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;

function glOK() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) { return false; }
}

if (!glOK()) { document.body.classList.add('no-3d'); }
else { try { boot(); } catch (e) { document.body.classList.add('no-3d'); } }

function boot() {
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

  const canvas = document.createElement('canvas');
  canvas.id = 's3d';
  canvas.setAttribute('aria-hidden', 'true');

  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: !coarse, alpha: true, powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 1.9));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  if (!coarse) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  /* بيئة انعكاس من HDRI الموجود في الريبو (نفس الهيرو) */
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  function fallbackEnv() {
    const s = new THREE.Scene();
    s.background = new THREE.Color(0x1b1510);
    const mk = (w, h, col, k, x, y, z, ry) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
      m.material.color.multiplyScalar(k); m.position.set(x, y, z); m.rotation.y = ry || 0; s.add(m);
    };
    mk(6, 6, 0xffe6c0, 3.0, -3, 2.4, 1.4, Math.PI / 2);
    mk(5, 5, 0x8fa8e0, 1.5, 3.2, 2.0, -1.2, -Math.PI / 2);
    mk(9, 9, 0xfff4e4, 1.8, 0, 5.2, 0, 0);
    return pmrem.fromScene(s, 0.04).texture;
  }
  const envTex = fallbackEnv();

  /* ---------- مواد مشتركة (بتتغيّر حسب ثيم الموقع) ---------- */
  function bgLum() {
    let el = document.body || document.documentElement, c = 'rgba(0,0,0,0)', guard = 0;
    while (el && guard++ < 8) {
      c = getComputedStyle(el).backgroundColor;
      if (c && c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent') break;
      el = el.parentElement;
    }
    const m = /rgba?\(([^)]+)\)/.exec(c || '');
    if (!m) return 0;
    const p = m[1].split(',').map(Number);
    return (0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]) / 255;
  }
  /* ثيم المواد: بنحدده لكل موقع وقت البناء (auto = من خلفية الصفحة) */
  const LIGHT = true;
  const ACC = (function () {
    const cs = getComputedStyle(document.documentElement);
    for (const n of ['--accent', '--lime', '--gold', '--brand', '--primary', '--c1', '--c-accent']) {
      const v = cs.getPropertyValue(n).trim();
      if (/^#[0-9a-f]{3,8}$/i.test(v)) { try { return new THREE.Color(v); } catch (e) {} }
    }
    return null;
  })();
  const gold = new THREE.MeshStandardMaterial(LIGHT
    ? { color: 0x9c8a68, metalness: 0.85, roughness: 0.34, envMapIntensity: 1.0 }
    : { color: 0xD8B87C, metalness: 0.9, roughness: 0.26, envMapIntensity: 1.5, emissive: 0x2a1e0c, emissiveIntensity: 0.9 });
  const glassDark = new THREE.MeshStandardMaterial(LIGHT
    ? { color: 0xfbf7ef, metalness: 0.12, roughness: 0.34, envMapIntensity: 0.85 }
    : { color: 0x2a2118, metalness: 0.55, roughness: 0.16, envMapIntensity: 1.35 });
  const inkDark = new THREE.MeshStandardMaterial(LIGHT
    ? { color: 0x45443e, metalness: 0.2, roughness: 0.6 }
    : { color: 0x14100c, metalness: 0.35, roughness: 0.42 });
  const cream = new THREE.MeshStandardMaterial({ color: LIGHT ? 0xF6EFE2 : 0xEADFC8, metalness: 0.05, roughness: 0.55 });
  const copper = new THREE.MeshStandardMaterial(LIGHT
    ? { color: ACC ? ACC.getHex() : 0x9BBF3A, metalness: 0.5, roughness: 0.38 }
    : { color: 0xB4763C, metalness: 0.9, roughness: 0.32 });

  function lights(scene, { key = 0xfff0d8, k = 2.6, rim = 0xffcf9a, r = 1.4, amb = 0xffe9d0 } = {}) {
    scene.add(new THREE.HemisphereLight(amb, LIGHT ? 0xd2cabb : 0x120c08, LIGHT ? 1.8 : 2.1));
    const L1 = new THREE.DirectionalLight(key, k);
    L1.position.set(2.6, 4.4, 3.6);
    if (!coarse) {
      L1.castShadow = true;
      L1.shadow.mapSize.set(512, 512);
      L1.shadow.camera.near = 0.5; L1.shadow.camera.far = 16;
      L1.shadow.camera.left = -4; L1.shadow.camera.right = 4;
      L1.shadow.camera.top = 4; L1.shadow.camera.bottom = -4;
      L1.shadow.bias = -0.0012;
    }
    scene.add(L1);
    const L2 = new THREE.DirectionalLight(rim, r);
    L2.position.set(-3.2, 1.8, -3.4);
    scene.add(L2);
    return { L1, L2 };
  }

  function softShadow(size, op) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    if (LIGHT) op = op * 0.45;
    const rg = g.createRadialGradient(64, 64, 2, 64, 64, 62);
    rg.addColorStop(0, 'rgba(0,0,0,' + op + ')');
    rg.addColorStop(0.55, 'rgba(0,0,0,' + (op * 0.35) + ')');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    return m;
  }

  /* قنينة عطر بسيطة: جسم + كتف + غطاء ذهبي */
  function bottle(scale, bodyMat) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 1.15, 22, 1, false), bodyMat || glassDark);
    body.position.y = 0.58;
    const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.42, 0.3, 22), bodyMat || glassDark);
    shoulder.position.y = 1.28;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.16, 18), gold);
    neck.position.y = 1.5;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.3, 20), gold);
    cap.position.y = 1.72;
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.44, 0.62, 22), copper);
    liquid.position.y = 0.38;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.022, 8, 22), gold);
    collar.rotation.x = Math.PI / 2; collar.position.y = 1.42;
    g.add(body, shoulder, neck, cap, liquid, collar);
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    g.scale.setScalar(scale || 1);
    return g;
  }

  /* ---------- الأقسام والمجسمات ---------- */
  const worlds = {};

  const plan = [
    {
      name: 'numbers',
      build() {
        const scene = new THREE.Scene();
        scene.environment = envTex;
        lights(scene, { k: 2.2, r: 1.2 });
        const cam = new THREE.PerspectiveCamera(38, 1, 0.1, 40);
        cam.position.set(0, 0.9, 6.4); cam.lookAt(0, 0.35, 0);
        const root = new THREE.Group(); scene.add(root);
        const sh = softShadow(4.4, 0.55); sh.position.y = -0.35; scene.add(sh);
        const shards = [];
        for (let i = 0; i < 3; i++) {
          const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 0), i === 1 ? gold : cream);
          m.castShadow = true;
          root.add(m); shards.push(m);
        }
        return { scene, cam, root, update(p, t) {
          for (let i = 0; i < 3; i++) {
            const m = shards[i];
            const e = smooth((p - 0.06 * i) / 0.45);
            m.position.set(-1.5 + i * 1.5, 0.15 + e * 0.35 + (reduced ? 0 : Math.sin(t * 0.9 + i) * 0.06), 0);
            m.scale.setScalar(0.25 + e * 0.9);
            m.rotation.set(t * 0.4 + i, t * 0.55 + i * 2, 0);
          }
          root.rotation.y = (p - 0.5) * 0.35;
        } };
      }
    },
    {
      name: 'notes',
      build() {
        const scene = new THREE.Scene();
        scene.environment = envTex;
        lights(scene, { k: 2.5, r: 1.4 });
        const cam = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
        cam.position.set(0, 1.15, 7.2); cam.lookAt(0, 0.55, 0);
        const root = new THREE.Group(); scene.add(root);
        const sh = softShadow(6.2, 0.5); sh.position.y = -0.02; scene.add(sh);
        const vials = [];
        const mats = [cream, gold, copper, glassDark];
        for (let i = 0; i < 4; i++) {
          const v = new THREE.Group();
          const flask = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.95, 18), mats[i]);
          flask.position.y = 0.48; flask.castShadow = true; flask.receiveShadow = true;
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.03, 8, 20), gold);
          ring.rotation.x = Math.PI / 2; ring.position.y = 0.96;
          const stop = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.22, 14), inkDark);
          stop.position.y = 1.12;
          v.add(flask, ring, stop);
          const a = (i / 4) * Math.PI * 2;
          v.position.set(Math.sin(a) * 1.55, 0, Math.cos(a) * 1.55);
          root.add(v); vials.push({ v, a });
        }
        const table = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.06, 44), inkDark);
        table.position.y = -0.02; table.receiveShadow = true; root.add(table);
        return { scene, cam, root, update(p, t) {
          root.rotation.y = -0.5 + p * 1.9 + (reduced ? 0 : t * 0.06);
          for (let i = 0; i < vials.length; i++) {
            const { v } = vials[i];
            const e = smooth((p - 0.05 * i) / 0.5);
            v.position.y = (1 - e) * 1.5;
            v.scale.setScalar(0.55 + e * 0.5);
            v.rotation.y = -root.rotation.y * 0.6;
          }
          cam.position.y = 1.15 + p * 0.25;
          cam.lookAt(0, 0.55, 0);
        } };
      }
    },
    {
      name: 'layers',
      build() {
        const scene = new THREE.Scene();
        scene.environment = envTex;
        lights(scene, { k: 2.3, r: 1.5 });
        const cam = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
        cam.position.set(0, 1.35, 7.6); cam.lookAt(0, 0.55, 0);
        const root = new THREE.Group(); scene.add(root);
        const sh = softShadow(5.6, 0.5); sh.position.y = -0.6; scene.add(sh);
        const discs = [];
        const mats = [cream, copper, gold];
        for (let i = 0; i < 3; i++) {
          const d = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.16, 40), mats[i]);
          d.castShadow = true; d.receiveShadow = true;
          const lip = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.03, 8, 44), gold);
          lip.rotation.x = Math.PI / 2;
          d.add(lip);
          root.add(d); discs.push(d);
        }
        return { scene, cam, root, update(p, t) {
          const spread = smooth(p / 0.75) * 1.35;
          for (let i = 0; i < 3; i++) {
            const d = discs[i];
            d.position.y = -0.5 + i * (0.28 + spread * 0.55);
            d.rotation.y = (reduced ? 0 : t * 0.25) + i * 0.5 + p * 0.9;
            d.scale.setScalar(0.7 + smooth((p - 0.1 * i) / 0.6) * 0.35);
          }
          root.rotation.y = (p - 0.5) * 0.5;
          cam.position.y = 1.35 - p * 0.2;
          cam.lookAt(0, 0.55, 0);
        } };
      }
    },
    {
      name: 'shelf',
      build() {
        const scene = new THREE.Scene();
        scene.environment = envTex;
        lights(scene, { k: 2.6, r: 1.5 });
        const cam = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
        cam.position.set(0, 1.15, 7.8); cam.lookAt(0, 0.55, 0);
        const root = new THREE.Group(); scene.add(root);
        const sh = softShadow(7, 0.5); sh.position.y = -0.55; scene.add(sh);
        const slab = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.14, 1.5), inkDark);
        slab.position.y = -0.5; slab.receiveShadow = true; slab.castShadow = true;
        root.add(slab);
        const bottles = [];
        const scales = [1.0, 0.86, 0.78];
        for (let i = 0; i < 3; i++) {
          const b = bottle(scales[i], i === 1 ? gold : glassDark);
          b.position.set(-1.6 + i * 1.6, -0.43, 0);
          root.add(b); bottles.push(b);
        }
        return { scene, cam, root, update(p, t) {
          root.rotation.y = -0.35 + p * 0.75;
          for (let i = 0; i < 3; i++) {
            const e = smooth((p - 0.08 * i) / 0.55);
            const b = bottles[i];
            b.position.y = -0.43 + (1 - e) * 1.1;
            b.rotation.y = (1 - e) * 0.9 + (reduced ? 0 : Math.sin(t * 0.7 + i) * 0.05);
            b.scale.setScalar(scales[i] * (0.75 + e * 0.25));
          }
          cam.position.x = Math.sin((p - 0.5) * 1.6) * 0.55;
          cam.lookAt(0, 0.75, 0);
        } };
      }
    },
    {
      name: 'order',
      build() {
        const scene = new THREE.Scene();
        scene.environment = envTex;
        lights(scene, { k: 2.4, r: 1.3 });
        const cam = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
        cam.position.set(0, 1.1, 7.0); cam.lookAt(0, 0.55, 0);
        const root = new THREE.Group(); scene.add(root);
        const sh = softShadow(5.4, 0.5); sh.position.y = -0.45; scene.add(sh);
        const b = bottle(1.0, glassDark);
        b.position.y = -0.42; root.add(b);
        const cap = b.children[3];
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.05, 10, 60), gold);
        ring.rotation.x = Math.PI / 2.35; ring.position.y = 0.7;
        root.add(ring);
        const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.03, 8, 64), copper);
        ring2.rotation.x = Math.PI / 1.9; ring2.position.y = 0.7;
        root.add(ring2);
        return { scene, cam, root, update(p, t) {
          root.rotation.y = -0.4 + p * 0.9 + (reduced ? 0 : t * 0.08);
          cap.position.y = 1.72 + smooth((p - 0.15) / 0.6) * 0.55;
          cap.rotation.y = (reduced ? 0 : t * 0.5);
          ring.rotation.z = reduced ? 0 : t * 0.3;
          ring2.rotation.z = reduced ? 0 : -t * 0.22;
          cam.position.y = 1.1 + (p - 0.5) * 0.25;
          cam.lookAt(0, 0.55, 0);
        } };
      }
    }
  ];

  /* ---------- تركيب الأقسام ---------- */
  const hosts = [];
  const handled = new Set();
  function scan() {
    const vh0 = window.innerHeight || 640;
    const secs = [...document.querySelectorAll('section')].filter((sec) => {
      if (handled.has(sec) || sec.closest('.s3d-host')) return false;
      if (sec.querySelector('canvas')) return false;
      if (/hero/i.test(sec.className || '') || /hero/i.test(sec.id || '')) return false;
      if (String(sec.className || '').indexOf('stage') >= 0) return false;
      if (/stage/.test(sec.className || '')) return false;
      if (sec === document.querySelector('section') && sec.querySelector('h1')) return false;
      const r = sec.getBoundingClientRect();
      for (const el of sec.children) {
        const cs = getComputedStyle(el);
        if (cs.position === 'sticky' || cs.position === 'fixed') return false;
        for (const kid of el.children) {
          const kcs = getComputedStyle(kid);
          if (kcs.position === 'sticky' || kcs.position === 'fixed') return false;
        }
      }
      return r.height >= vh0 * 0.3 && r.width > 200;
    }).slice(0, 9);
    for (let i = 0; i < secs.length; i++) {
      const sec = secs[i];
      handled.add(sec);
      const compact = (window.innerWidth || 390) <= 900;
      const pal = compact ? ['numbers', 'layers', 'order'] : null;
      const item = pal
        ? (plan.find((q) => q.name === pal[i % pal.length]) || plan[0])
        : plan[(i + 4) % plan.length];
      const host = document.createElement('div');
      host.className = 's3d-host';
      host.setAttribute('aria-hidden', 'true');
      host.dataset.light = LIGHT ? '1' : '0';
      sec.insertBefore(host, sec.firstChild);
      for (const el of [...sec.children]) {
        if (el === host) continue;
        const cs = getComputedStyle(el);
        if (cs.position === 'static') el.style.position = 'relative';
        if (cs.zIndex === 'auto') el.style.zIndex = '1';
      }
      const w = item.build();
      w.host = host; w.sec = sec; w.name = item.name + hosts.length;
      worlds[w.name] = w;
      hosts.push(w);
      if (window.__s3dIO) window.__s3dIO.observe(sec);
    }
  }
  scan();
  window.addEventListener('load', () => { scan(); setTimeout(scan, 600); }, { once: true });
  setTimeout(scan, 1800);
  if (!hosts.length) return;

  /* ---------- الحجم والإطار ---------- */
  let active = null;

  function ppuOf(w) {
    const chh = w._h || 1;
    const dist = Math.abs((w.cam.position.z || 7) - (w.root ? w.root.position.z : 0)) || 7;
    return chh / (2 * Math.tan((w.cam.fov || 36) * Math.PI / 360) * dist);
  }

  /* مقاس المجسم: بنسقط صندوقه على الشاشة ونظبط المقياس على نسبة محسوبة من الشريط */
  function computeFit(w) {
    if (!w.root) return;
    try { w.update(0.5, 0); } catch (e) {}
    const prev = w.root.scale.x;
    w.root.scale.setScalar(1);
    w.root.position.x = 0;
    w.root.updateMatrixWorld(true);
    w.cam.updateMatrixWorld(true);
    const bb = new THREE.Box3();
    w.root.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      if (o.geometry.type === 'PlaneGeometry') return;
      o.geometry.computeBoundingBox();
      if (!o.geometry.boundingBox) return;
      bb.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
    });
    w.root.scale.setScalar(prev);
    if (bb.isEmpty()) { w.scaleF = w.scaleF || 1; return; }
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (let i = 0; i < 8; i++) {
      const v = new THREE.Vector3(
        (i & 1) ? bb.max.x : bb.min.x,
        (i & 2) ? bb.max.y : bb.min.y,
        (i & 4) ? bb.max.z : bb.min.z
      ).project(w.cam);
      minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x);
      minY = Math.min(minY, v.y); maxY = Math.max(maxY, v.y);
    }
    const wpx = Math.max(1, (maxX - minX) * 0.5 * (w._w || 1));
    const hpx = Math.max(1, (maxY - minY) * 0.5 * (w._h || 1));
    const targetW = (w._w || 1) * (w._wide ? 0.84 : 1.0);
    const targetH = (w._h || 1) * (w._wide ? 0.7 : 0.79);
    const sFit = Math.min(targetW / wpx, targetH / hpx);
    w.scaleF = Math.max(0.4, Math.min(sFit, 4.5));
    const distY = Math.abs((w.cam.position.z || 7) - (w.root.position.z || 0)) || 7;
    const halfH = Math.tan((w.cam.fov || 36) * Math.PI / 360) * distY;
    w._yOff = -((minY + maxY) / 2) * halfH;
  }

  function sizeHost(w) {
    const hr = w.host.getBoundingClientRect();
    const cw = Math.max(1, Math.round(hr.width));
    const ch = Math.max(1, Math.round(hr.height));
    const wide = (window.innerWidth || 390) > 900;
    let bbox = null;
    for (const el of w.sec.children) {
      if (el === w.host) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 40 || r.height < 24) continue;
      if (!bbox) bbox = { left: r.left, right: r.right };
      else { bbox.left = Math.min(bbox.left, r.left); bbox.right = Math.max(bbox.right, r.right); }
    }
    w._op = 1;
    w.freeWidthPx = cw; w.freeCenterPx = 0; w.scaleF = 1.0; w._wide = true;
    w._w = cw; w._h = ch;
    w.cam.aspect = cw / ch;
    w.cam.updateProjectionMatrix();
    computeFit(w);
    return { width: cw, height: ch };
  }

  function attach(w) {
    if (active === w) return;
    canvas.style.opacity = '0';
    if (active) { active.host.removeChild(canvas); }
    w.host.appendChild(canvas);
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    const { width, height } = sizeHost(w);
    renderer.setSize(width, height, false);
    active = w;
    draw(performance.now());
    requestAnimationFrame(() => { canvas.style.opacity = String(w._op == null ? 1 : w._op); });
  }

  function progressOf(w) {
    const r = w.sec.getBoundingClientRect();
    const vh = window.innerHeight || 1;
    return clamp((vh - r.top) / (vh + r.height), 0, 1);
  }

  let lastNow = performance.now();
  function draw(now) {
    if (!active) return;
    const t = (now - lastNow) / 1000;
    const p = progressOf(active);
    active.update(p, reduced ? 0.4 : now / 1000);
    if (active.root) {
      active.root.scale.setScalar(active.scaleF || 1);
      active.root.position.x = (active.freeCenterPx || 0) / ppuOf(active);
      active.root.position.y = active._yOff || 0;
    }
    renderer.render(active.scene, active.cam);
  }

  let running = false, raf = 0;
  function loop(now) {
    raf = 0;
    if (!running) return;
    draw(now);
    if (!reduced) raf = requestAnimationFrame(loop);
  }
  function kick() { if (!raf && running) raf = requestAnimationFrame(loop); }

  /* القسم الظاهر أكتر = اللي بيترسم */
  function pick() {
    let best = null, bestRatio = 0, nearest = null, nearestDist = Infinity;
    const vh = window.innerHeight || 1;
    for (const w of hosts) {
      const r = w.sec.getBoundingClientRect();
      const vis = Math.min(r.bottom, vh) - Math.max(r.top, 0);
      const ratio = vis / vh;
      if (ratio > bestRatio) { bestRatio = ratio; best = w; }
      const d = Math.abs(r.top + r.height / 2 - vh / 2);
      if (d < nearestDist) { nearestDist = d; nearest = w; }
    }
    attach(bestRatio > 0.05 ? best : nearest);
    if (bestRatio > 0.05) {
      running = true;
      kick();
    } else {
      running = false;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      draw(performance.now());
    }
  }

  const io = new IntersectionObserver(() => { pick(); }, { threshold: [0, 0.15, 0.4, 0.7, 1] });
  window.__s3dIO = io;
  for (const w of hosts) io.observe(w.sec);

  let resizeTimer = 0;
  function onResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (!active) return;
      const { width, height } = sizeHost(active);
      renderer.setSize(width, height, false);
      canvas.style.opacity = String(active._op == null ? 1 : active._op);
      draw(performance.now());
    }, 160);
  }
  window.addEventListener('resize', onResize, { passive: true });
  window.addEventListener('orientationchange', onResize, { passive: true });
  let pickTick = 0;
  window.addEventListener('scroll', () => {
    if (!pickTick) pickTick = setTimeout(() => { pickTick = 0; pick(); }, 90);
  }, { passive: true });
  document.addEventListener('visibilitychange', () => {
    running = !document.hidden;
    if (running) kick();
  });

  document.body.classList.add('s3d-ready');
  pick();
  draw(performance.now());
}

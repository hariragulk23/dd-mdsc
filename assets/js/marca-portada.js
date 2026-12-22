/* =========================================================
   Portada: sección «Tu propia marca de café».
   Al bajar, una bolsa en blanco recibe su etiqueta, cambia de
   color y crece en tres tamaños. El 3D se carga solo cuando la
   sección está cerca; sin WebGL queda la foto fija.
   ========================================================= */
(function () {
  'use strict';
  var root = document.querySelector('[data-mp]'); if (!root) return;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, input = root.querySelector('input'), form = root.querySelector('form'), caps = [].slice.call(root.querySelectorAll('[data-mp-cap]')), stage = root.querySelector('.mp-stage'), canvas = root.querySelector('canvas');
  var BASE = 'assets/', st = null, beat = -1, busy = false, name = '', L;
  form.addEventListener('submit', function (e) { e.preventDefault(); var v = input.value.trim(); location.href = form.getAttribute('action') + (v ? '?marca=' + encodeURIComponent(v) : ''); });
  var small = navigator.connection && navigator.connection.saveData;
  function js(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  if (reduce || small || !('IntersectionObserver' in window)) { root.classList.add('is-static'); return; }
  var io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { io.disconnect(); load(); } }, { rootMargin: '120% 0px 60% 0px' }); io.observe(root);

  function load() {
    Promise.all([js(BASE + 'js/configurador-etiqueta.js?v=1'), js(BASE + 'js/configurador-3d.js?v=1'), document.fonts ? Promise.all(["700 20px 'Ibarra Real Nova'", "700 20px 'Overpass'", "600 20px 'Overpass'"].map(function (f) { return document.fonts.load(f); })) : 0]).then(function () {
      if (!MSCStudio.supported()) throw 0; L = MSCEtiqueta; var s = new MSCStudio(canvas, { base: BASE + '3d/', three: BASE + 'js/vendor/three.min.js', onLost: function () { root.classList.add('is-static'); } }); if (window.MSC_TEST) s.manual = true;
      return s.init().then(function () { L.setFibre(s.kraft.image); st = window.MSC_PORTADA = s; s.resize(); s.setEscena('estudio'); return s.set(spec(0), 'cut'); }).then(function () {
        s.shot('intro', { ms: 0 }); root.classList.add('is-ready'); new IntersectionObserver(function (e) { s.visible(e[0].isIntersecting); }).observe(stage); new ResizeObserver(function () { s.resize(); }).observe(stage);
        addEventListener('scroll', tick, { passive: true }); tick();
      });
    }).catch(function () { root.classList.add('is-static'); });
  }

  /* ---------- Diseños de cada momento ---------- */
  function lab(o, alto) {
    var n = name || 'Tu marca', d = Object.assign({ w: 100, h: 60, shape: 'rect', papel: 'blanco', bg: '#FBFAF7', ink: '#231915', bolsa: '#BB9A7A', nombre: n, lema: 'Café de especialidad', marca: 'monograma', fuente: "'Ibarra Real Nova', Georgia, serif", plantilla: 'minimal', origen: 'Colombia', peso: '250 g', tueste: 'medio', notas: ['Chocolate', 'Avellana', 'Caña de azúcar'], perfil: { acidez: 3, dulzor: 4, cuerpo: 3 }, denominacion: 'Café de tueste natural en grano', legal: ['100 % arábica. Origen: Colombia.', 'Conservar en lugar fresco y seco.'] }, o);
    return { w: d.w, h: d.h, y: 0.42 * alto, canvas: L.frente(d, 11), shape: d.shape, papel: d.papel };
  }
  function spec(b, alto, peso) {
    var a = alto || 220, base = { tipo: 'doypack', alto: a, zip: true, valvula: true };
    if (b < 2) return Object.assign(base, { color: '#BB9A7A', textura: 'kraft', label: b === 0 ? null : lab({ peso: peso || '250 g', ink: '#A3132B' }, a) });
    return Object.assign(base, { color: '#2B2725', textura: 'mate', label: lab({ plantilla: 'bold', marca: 'nombre', fuente: "'Overpass', Arial, sans-serif", ink: '#A3132B', peso: peso || '250 g' }, a) });
  }
  function show(b) {
    if (b === beat) return; var from = beat; beat = b; caps.forEach(function (c, i) { c.classList.toggle('is-on', i === b); });
    if (b < 3 && st.gm && st.gm.length) st.gama(null);
    st.set(spec(Math.min(b, 2)), from >= 0 && (from < 2) !== (b < 2) ? 'wipe' : 'soft').then(function () {
      if (b === 1 && from === 0) st.stick(60); if (b === 3) { st.gama([{ alto: 220, p: '250 g', main: 1 }, { alto: 260, p: '500 g' }, { alto: 320, p: '1 kg' }].map(function (q) { return Object.assign(spec(2, q.alto, q.p), { main: q.main }); })); }
      st.shot(b === 3 ? 'gama' : b === 1 ? 'marca' : 'intro', { ms: from < 0 ? 0 : 1300 });
    });
  }
  function tick() {
    var r = root.getBoundingClientRect(), len = r.height - innerHeight, p = Math.max(0, Math.min(1, -r.top / Math.max(1, len))); if (r.bottom < -200 || r.top > innerHeight * 1.3) return;
    root.style.setProperty('--p', p.toFixed(3)); st.par.tx = (p - 0.5) * 2.6; show(p < 0.16 ? 0 : p < 0.44 ? 1 : p < 0.72 ? 2 : 3); st.start();
  }
  var t; input.addEventListener('input', function () { name = input.value.trim(); clearTimeout(t); t = setTimeout(function () { if (!st) return; if (beat === 0) { show(1); return; } var b = beat; beat = -9; if (b === 3) { beat = 3; st.set(spec(2), 'soft'); st.gama([{ alto: 220, p: '250 g', main: 1 }, { alto: 260, p: '500 g' }, { alto: 320, p: '1 kg' }].map(function (q) { return Object.assign(spec(2, q.alto, q.p), { main: q.main }); })); } else { beat = b; st.set(spec(b), 'soft'); } }, 130); });
})();

/* =========================================================
   Configurador «Crea tu marca» — Madrid Specialty Coffee
   Une las opciones (configurador-config.js), el dibujo de la
   etiqueta (configurador-etiqueta.js) y el estudio 3D
   (configurador-3d.js). Envía la solicitud con Netlify Forms.
   ========================================================= */
(function () {
  'use strict';
  var C = window.MSC_CONFIG, L = window.MSCEtiqueta, Studio = window.MSCStudio, root = document.getElementById('configurador');
  if (!C || !L || !root) return;
  var BASE = (function () { var s = document.currentScript && document.currentScript.src; return s ? s.replace(/js\/configurador\.js(\?.*)?$/, '') : 'assets/'; })();
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Utilidades ---------- */
  function $(id) { return document.getElementById(id); }
  function all(q, r) { return [].slice.call((r || document).querySelectorAll(q)); }
  function has(list, id) { return list.some(function (x) { return x.id === id; }); }
  function find(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return list[0]; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmtKg(kg) { return (Math.round(kg * 10) / 10).toLocaleString('es-ES') + ' kg'; }
  function isHex(v) { return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v); }
  function rgb(h) { var n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function hex(c) { return '#' + c.map(function (v) { v = clamp(Math.round(v), 0, 255); return (v < 16 ? '0' : '') + v.toString(16); }).join('').toUpperCase(); }
  function mix(a, b, k) { var x = rgb(a), y = rgb(b); return hex(x.map(function (v, i) { return v + (y[i] - v) * k; })); }
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function later(fn, ms) { var t; return function () { clearTimeout(t); t = setTimeout(fn, ms); }; }
  function track(name, p) { try { if (typeof window.gtag === 'function') window.gtag('event', name, p || {}); if (window.dataLayer && window.dataLayer.push) window.dataLayer.push(Object.assign({ event: name }, p || {})); } catch (e) {} }

  /* =========================================================
     ESTADO
     ========================================================= */
  var DEF = {
    tipo: C.tipos[0].id, valvula: true, zip: true, lengueta: true, formato: C.formatos[0].id, color: C.colores[0].id,
    forma: 'rect', medida: '100x60', ancho: 100, alto: 60, papel: 'blanco', acabado: 'mate', pos: 0,
    nombre: 'Tu marca', lema: 'Café de especialidad', marca: 'monograma', conNombre: false, plantilla: 'minimal', fuente: 'serif', fondo: 'papel', texto: 'tinta', logoEscala: 100, sinFondo: false,
    cafe: C.cafes[0].id, tueste: 'medio', molienda: 'grano', cant: {}, frecuencia: 'mensual', escena: 'estudio'
  };
  C.formatos.forEach(function (f, i) { DEF.cant[f.id] = i === 0 ? C.pedidoMinimo[f.id] * 2 : 0; });
  var S = JSON.parse(JSON.stringify(DEF)), logo = { file: null }, step = 0, vista = 'frente', touched = false, shared = false, finder = { uso: '', sabor: '', decaf: false, eco: false };
  var DESIGN = ['tipo', 'color', 'papel', 'plantilla', 'fuente', 'fondo', 'texto', 'forma', 'medida', 'marca'];

  function valid() {
    [['tipo', C.tipos], ['formato', C.formatos], ['color', C.colores], ['cafe', C.cafes], ['tueste', C.tuestes], ['molienda', C.moliendas], ['frecuencia', C.frecuencias], ['plantilla', C.plantillas], ['fuente', C.fuentes], ['papel', C.etiquetas.papeles], ['acabado', C.acabados], ['forma', C.etiquetas.formas], ['marca', C.estilosMarca], ['escena', C.escenas]].forEach(function (q) { if (!has(q[1], S[q[0]])) S[q[0]] = DEF[q[0]]; });
    if (!isHex(S.fondo) && !has(C.coloresFondo, S.fondo)) S.fondo = DEF.fondo; if (!isHex(S.texto) && !has(C.coloresTexto, S.texto)) S.texto = DEF.texto;
    var q = C.etiquetas.personalizada; S.ancho = clamp(S.ancho || 100, q.min, q.max); S.alto = clamp(S.alto || 60, q.min, q.max); S.pos = clamp(S.pos || 0, -100, 100);
  }
  (function restore() { // diseño compartido (#d=...) o nombre que llega desde otra página (?marca=...)
    var m = location.hash.match(/[#&]d=([A-Za-z0-9_-]+)/);
    if (m) try {
      var d = JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')))));
      Object.keys(DEF).forEach(function (k) { if (!(k in d)) return; if (k === 'cant') C.formatos.forEach(function (f) { var v = parseInt(d.cant && d.cant[f.id], 10); if (!isNaN(v)) S.cant[f.id] = clamp(v, 0, 100000); }); else if (typeof d[k] === typeof DEF[k]) S[k] = typeof d[k] === 'string' ? d[k].slice(0, 60) : d[k]; });
      valid(); touched = shared = true;
    } catch (e) {}
    try { var n = new URLSearchParams(location.search).get('marca'); if (n && !shared) { S.nombre = n.trim().slice(0, 28) || S.nombre; shared = 'nombre'; } } catch (e) {}
  })();
  function shareUrl() { return location.href.split(/[?#]/)[0] + '#d=' + btoa(unescape(encodeURIComponent(JSON.stringify(S)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }

  function tipo(s) { return find(C.tipos, (s || S).tipo); }
  function cval(list, v) { return isHex(v) ? v : find(list, v).valor; }
  function cname(list, v) { return isHex(v) ? 'Color de tu marca (' + v + ')' : find(list, v).nombre; }
  function brandName(s) { return ((s || S).nombre || '').trim() || 'Tu marca'; }
  function totals() {
    var n = 0, kg = 0, ok = true, any = false, low = [];
    C.formatos.forEach(function (f) { var q = S.cant[f.id] || 0; if (q > 0) { any = true; n += q; kg += q * f.kg; if (q < C.pedidoMinimo[f.id]) { ok = false; low.push(f); } } });
    var fr = find(C.frecuencias, S.frecuencia); return { bolsas: n, kg: kg, mes: kg * fr.factorMes, ok: ok && any, any: any, low: low, frec: fr };
  }

  /* =========================================================
     DEL ESTADO AL DISEÑO
     ========================================================= */
  function medidas(s) { return tipo(s).medidas[s.formato]; }
  function labelY(s, h) { // altura del centro de la etiqueta, en mm desde el suelo
    var m = medidas(s), k = m.alto / tipo(s).medidas[C.formatos[0].id].alto, doy = s.tipo === 'doypack', lo = (doy ? 34 : 14) * k, top = s.valvula ? (doy ? 74 : 60) : (doy ? 46 : 34), hi = m.alto - (top + (s.tipo === 'fuelle' ? 26 : 0)) * k, a = lo + h / 2, b = hi - h / 2; if (b < a) return clamp((lo + hi) / 2, h / 2 + 8, m.alto - h / 2 - 14); return (a + b) / 2 - s.pos / 100 * (b - a) / 2;
  }
  function mono(on) { // el logo en un solo color, para fondos donde no se vería
    if (!logo.clean) return null; logo.mono = logo.mono || {}; if (logo.mono[on]) return logo.mono[on]; var c = document.createElement('canvas'); c.width = logo.clean.width; c.height = logo.clean.height; var x = c.getContext('2d'); x.drawImage(logo.clean, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = on; x.fillRect(0, 0, c.width, c.height); return (logo.mono[on] = c);
  }
  function labelData(s) {
    var p = find(C.etiquetas.papeles, s.papel), bolsa = find(C.colores, s.color).base, fondo = s.papel === 'transparente' ? null : cval(C.coloresFondo, s.fondo), bg = fondo || p.base || bolsa, cf = find(C.cafes, s.cafe), mo = find(C.moliendas, s.molienda), tu = find(C.tuestes, s.tueste), ink = cval(C.coloresTexto, s.texto), f = find(C.formatos, s.formato), g = null;
    if (logo.clean) { g = s.sinFondo || logo.alpha ? logo.clean : logo.plain; if ((s.sinFondo || logo.alpha) && L.contrast(logo.main, s.papel === 'transparente' ? bolsa : bg) < 1.7) g = mono(L.onto(bg, ink, 2.4)); }
    var emp = val('f-empresa') || brandName(s), ciu = val('f-ciudad') || 'Madrid';
    return { w: s.ancho, h: s.forma === 'round' ? s.ancho : s.alto, shape: s.forma, papel: s.papel, bg: bg, ink: ink, bolsa: bolsa, nombre: brandName(s), lema: (s.lema || '').trim(), marca: s.marca, conNombre: s.conNombre, logo: g, logoEscala: s.logoEscala, logoMono: g ? function (on) { return L.contrast(logo.main, on === '#FFFFFF' ? ink : on) > 0 ? mono(on) : g; } : null,
      fuente: find(C.fuentes, s.fuente).css, plantilla: s.plantilla, acento: ink === '#231915' && s.plantilla === 'linea' ? brandColors()[0] : ink, origen: cf.origen, peso: f.nombre, tueste: tu.nombre.toLowerCase(), notas: cf.notas, perfil: cf.perfil, molido: mo.id !== 'grano',
      denominacion: cf.descafeinado ? (mo.id === 'grano' ? 'Café descafeinado de tueste natural en grano' : 'Café descafeinado molido de tueste natural') : mo.denominacion,
      legal: (cf.asesoria ? ['Origen y notas: según el café que elijas.'] : [(cf.composicion ? cf.composicion + '. ' : '') + 'Origen: ' + cf.origen + '.', 'Tueste ' + tu.nombre.toLowerCase() + '. Notas: ' + cf.notas.join(', ').toLowerCase() + '.']).concat(['Conservar en lugar fresco y seco. Cerrar bien después de abrir.', 'Envasado para: ' + emp + ', ' + ciu + '.']) };
  }
  function spec(s, px) {
    var m = medidas(s), c = find(C.colores, s.color), d = labelData(s), bw = s.tipo === 'doypack' ? 92 : 74, bh = s.tipo === 'doypack' ? 68 : 62, ex = tipo(s).extras;
    return { tipo: s.tipo, alto: m.alto, color: c.base, textura: c.textura, zip: s.zip && ex.indexOf('zip') > -1, valvula: s.valvula && ex.indexOf('valvula') > -1, lengueta: s.lengueta && ex.indexOf('lengueta') > -1,
      label: { w: d.w, h: d.h, y: labelY(s, d.h), canvas: L.frente(d, px), shape: d.shape, papel: d.papel, brillo: s.acabado === 'brillo' },
      back: { w: bw, h: bh, y: labelY(Object.assign({}, s, { pos: 0 }), bh), canvas: L.dorso(d, bw, bh, px ? px * 0.8 : 0), papel: d.papel } };
  }
  function val(id) { return $(id) ? $(id).value.trim() : ''; }

  /* =========================================================
     LOGO Y COLORES DE MARCA
     ========================================================= */
  function processLogo(img) {
    var r = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.max(1, Math.round(img.naturalWidth * r)), h = Math.max(1, Math.round(img.naturalHeight * r));
    var a = document.createElement('canvas'); a.width = w; a.height = h; var ax = a.getContext('2d'); ax.drawImage(img, 0, 0, w, h); var D = ax.getImageData(0, 0, w, h), p = D.data, i, clear = 0;
    for (i = 3; i < p.length; i += 40) if (p[i] < 20) clear++; logo.alpha = clear > p.length / 40 * 0.04;
    if (logo.alpha) { logo.plain = logo.clean = trim(a, D, true); }
    else {
      var b = document.createElement('canvas'); b.width = w; b.height = h; var bx = b.getContext('2d'), B = bx.createImageData(w, h), q = B.data;
      for (i = 0; i < p.length; i += 4) { var m = Math.min(p[i], p[i + 1], p[i + 2]), al = m > 243 ? 0 : m > 200 ? (243 - m) / 43 : 1; for (var c = 0; c < 3; c++) q[i + c] = al > 0.02 ? clamp((p[i + c] - 255 * (1 - al)) / al, 0, 255) : p[i + c]; q[i + 3] = al * 255; }
      bx.putImageData(B, 0, 0); logo.plain = trim(a, D, false); logo.clean = trim(b, B, true);
    }
    logo.palette = palette(logo.clean); logo.main = logo.palette[0]; logo.mono = null;
  }
  function trim(c, data, alphaOnly) {
    var w = c.width, h = c.height, d = data.data, x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) { var i = (y * w + x) * 4; if (d[i + 3] > 16 && (alphaOnly || Math.min(d[i], d[i + 1], d[i + 2]) < 245)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    if (x1 < 0) return c; var o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height); return o;
  }
  function palette(src) {
    var n = 72, c = document.createElement('canvas'); c.width = c.height = n; var x = c.getContext('2d'); x.drawImage(src, 0, 0, n, n); var d = x.getImageData(0, 0, n, n).data, bins = {}, tot = 0;
    for (var i = 0; i < d.length; i += 4) { if (d[i + 3] < 170) continue; tot++; var k = (d[i] >> 4) + '-' + (d[i + 1] >> 4) + '-' + (d[i + 2] >> 4), e = bins[k] || (bins[k] = { n: 0, r: 0, g: 0, b: 0 }); e.n++; e.r += d[i]; e.g += d[i + 1]; e.b += d[i + 2]; }
    var out = []; Object.keys(bins).map(function (k) { var e = bins[k]; return { n: e.n, c: [e.r / e.n, e.g / e.n, e.b / e.n] }; }).sort(function (a, b) { return b.n - a.n; }).forEach(function (it) {
      if (out.length < 3 && it.n > tot * 0.012 && out.every(function (o) { return Math.hypot(o.c[0] - it.c[0], o.c[1] - it.c[1], o.c[2] - it.c[2]) > 72; })) out.push(it); });
    return out.length ? out.map(function (o) { return hex(o.c); }) : ['#231915'];
  }
  function brandColors() {
    if (logo.palette) return logo.palette.map(function (c) { return L.lum(c) > 0.7 ? '#231915' : c; }).filter(function (c, i, a) { return a.indexOf(c) === i; });
    var h = hash(brandName().toLowerCase()), p = C.paletasSinLogo, a = p[h % p.length], b = p[(h >>> 5) % p.length]; return a === b ? [a, p[(h % p.length + 2) % p.length]] : [a, b];
  }
  function loadLogo(file) {
    var err = $('o-logo-error'); err.hidden = true; if (!file) return;
    function bad(t) { err.textContent = t; err.hidden = false; if (step === 0) { toast(t); } }
    if (C.logo.tiposPermitidos.indexOf(file.type) < 0) return bad('Ese formato no sirve. Sube un PNG, JPG o WebP.');
    if (file.size > C.logo.maxMB * 1048576) return bad('El archivo pesa más de ' + C.logo.maxMB + ' MB. Prueba con uno más ligero.');
    var url = URL.createObjectURL(file), img = new Image();
    img.onload = function () {
      try {
        processLogo(img); logo.file = file; logo.img = img; S.sinFondo = !logo.alpha; S.conNombre = false; S.logoEscala = 100;
        $('o-logo-nombre').textContent = file.name; var t = $('o-logo-thumb'), im = new Image(); im.src = logo.clean.toDataURL(); im.alt = ''; t.innerHTML = ''; t.appendChild(im); t.classList.toggle('is-light', L.lum(logo.main) > 0.7);
        $('o-paleta').innerHTML = logo.palette.map(function (h) { return '<i style="background:' + h + '" title="' + h + '"></i>'; }).join('');
        logoUI(); track('configurador_logo', { tipo: file.type }); stopReel(); touched = false;
        if (step === 0) enter(true); else { swatches(); propose(false); apply(0, true); } syncUI();
      } catch (e) { bad('No hemos podido leer la imagen. Prueba con otro archivo.'); }
      URL.revokeObjectURL(url);
    };
    img.onerror = function () { bad('No hemos podido leer la imagen. Prueba con otro archivo.'); URL.revokeObjectURL(url); }; img.src = url;
  }
  function logoUI() { var on = !!logo.file; $('o-logo-ok').hidden = !on; $('o-drop').hidden = on; $('o-estilo-wrap').hidden = on; $('o-connombre-wrap').hidden = !on; $('o-logo-ajustes').hidden = !on; $('o-fondo-blanco').parentNode.hidden = !!logo.alpha; }

  /* =========================================================
     DISEÑOS AUTOMÁTICOS
     ========================================================= */
  var props = [], applied = -1, seed = Date.now() % 9973;
  function norm(list, v) { if (!isHex(v)) return v; var f = list.filter(function (c) { return c.valor && c.valor.toUpperCase() === v.toUpperCase(); })[0]; return f ? f.id : v.toUpperCase(); }
  function okColor(t, c) { return find(C.colores, c).tipos.indexOf(t) > -1; }
  function finish(p) {
    if (!okColor(p.tipo, p.color)) p.color = 'kraft';
    var bg = (p.papel !== 'transparente' && cval(C.coloresFondo, p.fondo)) || find(C.etiquetas.papeles, p.papel).base || find(C.colores, p.color).base;
    if (!p.texto) { p.texto = (p.ink || []).filter(function (c) { return L.contrast(c, bg) >= 3; })[0] || (L.lum(bg) < 0.35 ? '#FFFFFF' : '#231915'); } delete p.ink;
    p.fondo = norm(C.coloresFondo, p.fondo); p.texto = norm(C.coloresTexto, p.texto);
    var m = find(C.tipos, p.tipo).medidas[S.formato], md = p.medida.split('x').map(Number), max = m.ancho - (p.tipo === 'doypack' ? 14 : 6);
    if (md[0] > max) { var o = find(C.etiquetas.formas, p.forma).medidas.filter(function (q) { return q[0] <= max; }).sort(function (a, b) { return b[0] * b[1] - a[0] * a[1]; })[0]; if (o) md = o; }
    p.medida = md.join('x'); p.ancho = md[0]; p.alto = md[1]; p.pos = 0; return p;
  }
  function baseProps() {
    var c = brandColors(), a = c[0], b = c[1] || mix(a, '#231915', 0.4);
    return [
      { tipo: 'doypack', color: 'kraft', papel: 'blanco', fondo: 'papel', plantilla: 'minimal', fuente: 'serif', forma: 'rect', medida: '100x60', marca: 'monograma', ink: [a, b] },
      { tipo: 'fondo-plano', color: 'negro', papel: 'blanco', fondo: 'crema', plantilla: 'clasica', fuente: 'elegante', forma: 'square', medida: '80x80', marca: 'sello', ink: [a, b] },
      { tipo: 'doypack', color: 'blanco', papel: 'blanco', fondo: 'papel', plantilla: 'bold', fuente: 'sans', forma: 'rect', medida: '100x60', marca: 'nombre', ink: [a, b] },
      { tipo: 'fuelle', color: 'kraft-blanco', papel: 'kraft', fondo: 'papel', plantilla: 'clasica', fuente: 'serif', forma: 'round', medida: '70x70', marca: 'sello', ink: ['#231915'] },
      { tipo: 'doypack', color: 'negro', papel: 'blanco', fondo: 'papel', plantilla: 'ficha', fuente: 'elegante', forma: 'rect', medida: '120x40', marca: 'nombre', ink: [a, b] },
      { tipo: 'fondo-plano', color: 'plata', papel: 'blanco', fondo: 'papel', plantilla: 'linea', fuente: 'elegante', forma: 'rect', medida: '80x50', marca: 'nombre', ink: ['#231915'] }
    ].map(finish);
  }
  function randomProps() {
    var r = rng(++seed * 7919), c = brandColors(), pk = function (l) { return l[Math.floor(r() * l.length)]; };
    return [0, 1, 2, 3, 4, 5].map(function () { var t = pk(C.tipos).id, f = pk(C.etiquetas.formas), md = pk(f.medidas); return finish({ tipo: t, color: pk(C.colores.filter(function (q) { return q.tipos.indexOf(t) > -1; })).id, papel: pk(['blanco', 'blanco', 'blanco', 'kraft', 'plata']), fondo: pk(['papel', 'papel', 'crema'].concat(logo.file ? [] : [c[0]])), plantilla: pk(C.plantillas).id, fuente: pk(C.fuentes).id, forma: f.id, marca: pk(C.estilosMarca).id, medida: md.join('x'), ink: r() < 0.7 ? c : c.slice().reverse() }); });
  }
  var propTok = 0;
  function propose(random) {
    props = random ? randomProps() : baseProps(); applied = -1; var box = $('o-propuestas'); box.innerHTML = props.map(function (p, i) { return '<button type="button" class="cfg-prop" data-prop="' + i + '" aria-pressed="false" aria-label="Diseño ' + (i + 1) + ': ' + esc(find(C.tipos, p.tipo).nombre + ', ' + find(C.colores, p.color).nombre) + '"></button>'; }).join(''); paintProps();
  }
  function paintProps() {
    var tok = ++propTok; all('.cfg-prop').reduce(function (q, b, i) { return q.then(function () { if (tok !== propTok || !props[i]) return; return thumb(Object.assign({}, S, props[i], { formato: S.formato })).then(function (c) { if (tok !== propTok || !c) return; b.innerHTML = ''; c.setAttribute('aria-hidden', 'true'); b.appendChild(c); }); }); }, Promise.resolve());
  }
  function thumb(s) { if (!st) return Promise.resolve(flatThumb(s)); return st.photo(spec(s, 5), 240, 300, { angles: [-0.36], fit: 1.16 }).then(function (r) { return new Promise(function (ok) { setTimeout(function () { ok(r[0]); }, 16); }); }); }
  function flatThumb(s) { var c = document.createElement('canvas'), l = L.frente(labelData(s), 4), x = c.getContext('2d'); c.width = 240; c.height = 300; x.fillStyle = find(C.colores, s.color).base; x.fillRect(0, 0, 240, 300); var k = Math.min(200 / l.width, 220 / l.height); x.drawImage(l, 120 - l.width * k / 2, 150 - l.height * k / 2, l.width * k, l.height * k); return c; }
  function mark(i) { applied = i; all('.cfg-prop').forEach(function (b) { b.setAttribute('aria-pressed', +b.dataset.prop === i ? 'true' : 'false'); }); }
  function apply(i, quiet) { var p = props[i]; if (!p) return; Object.assign(S, p); touched = false; mark(i); syncUI(); draw('spin'); tint(); if (!quiet) track('configurador_propuesta', { propuesta: i + 1 }); }

  /* =========================================================
     PINTAR
     ========================================================= */
  var st = null, drawSoon = later(function () { draw('soft'); }, 90), propsSoon = later(function () { if (step === 1) { var a = applied; props = applied > -1 || !props.length ? baseProps() : props; paintProps(); mark(a); } }, 550), tplSoon = later(templates, 160);
  function draw(mode) { if (st) st.set(spec(S), mode || 'soft'); else flat(); info(); if (vista === 'gama' || step === 5) lineup(); if (step === 3) tplSoon(); }
  function flat() { var f = $('st-flat'); if (f.hidden) return; f.innerHTML = '<p>Esta es tu etiqueta. Tu navegador no puede mostrar la bolsa en 3D.</p>'; f.insertBefore(L.frente(labelData(S)), f.firstChild); f.style.color = ''; }
  function tint() { var a = brandColors()[0], k = L.lum(a) < 0.02 ? 0.03 : 0.10; root.style.setProperty('--tint', mix('#F1EDE5', a, k * 0.55)); root.style.setProperty('--tint2', mix('#D0CABF', a, k * 1.5)); }
  function lineup() {
    if (!st) return; var list = C.formatos.filter(function (f) { return vista === 'gama' && step !== 5 ? true : S.cant[f.id] > 0; }); if (list.length === 1 && list[0].id !== S.formato) { S.formato = list[0].id; radioSet('formato', S.formato); st.set(spec(S), 'soft'); }
    if (list.length < 2) { st.gama(null); return; } if (!list.some(function (f) { return f.id === S.formato; })) { S.formato = list[0].id; radioSet('formato', S.formato); st.set(spec(S), 'soft'); }
    st.gama(list.map(function (f) { var s = Object.assign({}, S, { formato: f.id }), q = spec(s, 9); q.main = f.id === S.formato; return q; }));
  }
  var gamaSoon = later(function () { if (step === 5 && vista !== 'dorso') { lineup(); if (st) st.shot(st.gamaBox ? 'gama' : 'marca', { ms: 900 }); } }, 260);

  var SHOT = { 0: 'intro', 1: 'marca', 2: 'bolsa', 3: 'etiqueta', 4: 'cafe' };
  function look(ms) {
    if (!st) return; if (vista === 'dorso') { if (st.gm && st.gm.length) st.gama(null); return st.shot('dorso', { ms: ms }); }
    if (vista === 'gama' || step === 5) { lineup(); return st.shot(st.gamaBox ? 'gama' : 'marca', { ms: ms }); } if (st.gm && st.gm.length) st.gama(null); st.shot(SHOT[step], { ms: ms });
  }
  function setVista(v) { vista = v; all('.st-views button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.vista === v ? 'true' : 'false'); }); look(1100); }
  function setEscena(e) { S.escena = e; root.dataset.escena = e; document.body.classList.toggle('escena-oscura', e !== 'estudio'); all('#st-escenas button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.escena === e ? 'true' : 'false'); }); if (st) st.setEscena(e); }
  function area() { var w = root.clientWidth, h = $('st-stage').clientHeight, mob = innerWidth <= 980; if (mob) return step ? { t: 84 + 44, b: 58, l: 0, r: 0 } : { t: 90, b: 14, l: 0, r: 0 }; var p = $('st-panel').offsetWidth + 24; return step ? { t: 84 + 62, b: 84, l: 0, r: p } : { t: 96, b: 40, l: Math.min(w * 0.44, 640), r: 0 }; }

  /* ---------- Portada: marcas de ejemplo ---------- */
  var reel = 0, reelT;
  function startReel() { if (!C.ejemplos || !C.ejemplos.length || reduce || !st) return; reelT = setTimeout(function next() { if (step !== 0 || !st) return; if (document.hidden || st.vis === false || st.drag.on) { reelT = setTimeout(next, 1500); return; } var e = C.ejemplos[reel++ % C.ejemplos.length], s = finish(Object.assign({}, e)); $('st-example').hidden = false; st.set(spec(Object.assign({}, S, s)), 'spin'); reelT = setTimeout(next, 4200); }, 2600); }
  function stopReel() { clearTimeout(reelT); reelT = 0; reel = -1; $('st-example').hidden = true; }
  /* De la portada al estudio */
  function enter(fromLogo) {
    if (step) return; stopReel(); swatches(); propose(false); if (!touched && !shared || fromLogo || shared === 'nombre') Object.assign(S, props[0]); root.classList.remove('is-intro'); document.body.classList.remove('en-portada'); document.body.classList.add('en-estudio'); syncUI(); tint(); step = 1; if (st) { st.areaTo = area(); st.setArea(st.areaTo, 1300); } draw('spin'); step = 0; go(1); mark(0); track('configurador_empezar', { con: fromLogo ? 'logo' : 'nombre' });
  }

  /* =========================================================
     PASOS
     ========================================================= */
  var STEPS = ['Marca', 'Bolsa', 'Etiqueta', 'Café', 'Pedido'], seen = {};
  function go(n, o) {
    n = clamp(n, 1, 5); var back = n < step, first = step === 0; $('st-panel').classList.toggle('is-backward', back); step = n; seen[n] = 1;
    all('.st-step').forEach(function (s) { var on = +s.dataset.step === n; s.hidden = !on; if (on) [].forEach.call(s.children, function (c, i) { c.style.setProperty('--i', Math.min(i, 9)); }); });
    all('#st-steps button').forEach(function (b, i) { if (i + 1 === n) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); b.classList.toggle('is-done', i + 1 < n); });
    $('st-prev').style.visibility = n === 1 ? 'hidden' : ''; $('st-next').hidden = n === 5; $('st-next').firstChild.textContent = ['Elegir bolsa', 'Diseñar etiqueta', 'Elegir café', 'Hacer el pedido'][n - 1] || ''; $('st-body').scrollTop = 0;
    vista = 'frente'; all('.st-views button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.vista === 'frente' ? 'true' : 'false'); });
    if (st) { st.beans(n === 4, S.tueste); look(first ? 1500 : 1250); if (n === 3 && !back) st.stick(500); } if (n === 2) typeThumbs(); if (n === 3) templates(); if (n === 4) cafes(); if (n === 5) recap(); info();
    if (!first && innerWidth <= 980) { var y = root.getBoundingClientRect().top + pageYOffset; if (Math.abs(pageYOffset - y) > 20) window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' }); }
    if (o && o.focus) $('t' + n).focus({ preventScroll: true }); track('configurador_paso', { paso: n });
  }
  var tt; function toast(m) { var t = $('st-toast'); t.textContent = m; t.classList.add('is-on'); clearTimeout(tt); tt = setTimeout(function () { t.classList.remove('is-on'); }, 3600); }
  function aLaVista(el) { // en móvil el escenario queda fijo arriba: baja hasta dejar el elemento justo debajo
    if (innerWidth > 980) return; window.scrollTo({ top: el.getBoundingClientRect().top + pageYOffset - $('st-stage').offsetHeight - 24, behavior: reduce ? 'auto' : 'smooth' });
  }
  function low() { var T = totals(); toast(T.any ? 'Te faltan bolsas para el pedido mínimo de ' + T.low.map(function (f) { return f.nombre; }).join(' y ') + '.' : 'Elige cuántas bolsas quieres.'); var b = $('o-cantidades'); $('st-body').scrollTo({ top: 0, behavior: 'smooth' }); aLaVista(b); if (b.animate && !reduce) b.animate([{ transform: 'none' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(6px)' }, { transform: 'none' }], 320); }

  /* =========================================================
     CONTROLES
     ========================================================= */
  function radio(n, v, on, off) { return '<input type="radio" name="' + n + '" value="' + esc(v) + '"' + (on ? ' checked' : '') + (off ? ' disabled' : '') + '>'; }
  function legend(id) { return $(id).querySelector('legend').outerHTML; }
  function fill(id, h) { $(id).innerHTML = legend(id) + h; }
  function pills(id, name, list, cur) { fill(id, list.map(function (o) { return '<label class="cfg-pill">' + radio(name, o.id, cur === o.id) + '<span' + (o.css ? ' style="font-family:' + esc(o.css) + ';font-weight:700;font-size:18px"' : '') + '>' + esc(o.nombre) + '</span></label>'; }).join('')); }
  function radioSet(n, v) { all('input[name="' + n + '"]').forEach(function (i) { i.checked = String(i.value).toUpperCase() === String(v).toUpperCase(); }); }
  function build() {
    $('st-steps').innerHTML = STEPS.map(function (n, i) { return '<li><button type="button" data-go="' + (i + 1) + '">' + n + '</button></li>'; }).join('');
    $('st-escenas').innerHTML = C.escenas.map(function (e) { return '<button type="button" data-escena="' + e.id + '" aria-pressed="' + (S.escena === e.id) + '">' + esc(e.nombre) + '</button>'; }).join('');
    fill('o-tipo', C.tipos.map(function (t) { return '<label class="cfg-card" title="' + esc(t.descripcion) + '">' + radio('tipo', t.id, S.tipo === t.id) + '<canvas width="240" height="300" data-tipo="' + t.id + '" aria-hidden="true"></canvas><strong>' + esc(t.nombre) + '</strong></label>'; }).join(''));
    pills('o-formato', 'formato', C.formatos, S.formato); pills('o-forma', 'forma', C.etiquetas.formas, S.forma); pills('o-papel', 'papel', C.etiquetas.papeles, S.papel); pills('o-acabado', 'acabado', C.acabados, S.acabado); pills('o-estilo', 'marca', C.estilosMarca, S.marca); pills('o-fuente', 'fuente', C.fuentes, S.fuente);
    pills('o-uso', 'uso', C.usos, ''); pills('o-sabor', 'sabor', C.sabores, ''); pills('o-tueste', 'tueste', C.tuestes, S.tueste); pills('o-molienda', 'molienda', C.moliendas, S.molienda); pills('o-frecuencia', 'frecuencia', C.frecuencias, S.frecuencia);
    fill('o-color', C.colores.map(function (c) { var b = c.base, bg = c.textura === 'metal' ? 'linear-gradient(135deg,' + mix(b, '#231915', 0.35) + ',' + mix(b, '#FFFFFF', 0.6) + ' 45%,' + b + ' 60%,' + mix(b, '#231915', 0.25) + ')' : b; return '<label class="cfg-swatch">' + radio('color', c.id, S.color === c.id) + '<i style="background:' + bg + '"></i>' + esc(c.nombre) + '</label>'; }).join(''));
    fill('o-plantilla', C.plantillas.map(function (p) { return '<label class="cfg-tpl">' + radio('plantilla', p.id, S.plantilla === p.id) + '<span data-tpl="' + p.id + '" aria-hidden="true"></span>' + esc(p.nombre) + '</label>'; }).join(''));
    $('o-cantidades').innerHTML = C.formatos.map(function (f) { return '<div class="cfg-qty-row" data-f="' + f.id + '"><div><strong>' + esc(f.nombre) + '</strong><small></small></div><div class="cfg-stepper"><button type="button" data-q="-" aria-label="Menos bolsas de ' + esc(f.nombre) + '">−</button><input type="number" min="0" step="10" inputmode="numeric" value="' + (S.cant[f.id] || 0) + '" aria-label="Bolsas de ' + esc(f.nombre) + '"><button type="button" data-q="+" aria-label="Más bolsas de ' + esc(f.nombre) + '">+</button></div></div>'; }).join('');
    C.tiposNegocio.forEach(function (t) { $('f-tipo').add(new Option(t, t)); }); C.plazos.forEach(function (t) { $('f-plazo').add(new Option(t, t)); });
    var tb = document.querySelector('#tabla-minimos tbody'); if (tb) tb.innerHTML = C.formatos.map(function (f) { var n = C.pedidoMinimo[f.id]; return '<tr><th>' + esc(f.nombre) + '</th><td>' + n + ' bolsas</td><td>' + fmtKg(n * f.kg) + ' de café</td></tr>'; }).join('');
    $('st-min').textContent = Math.min.apply(0, C.formatos.map(function (f) { return C.pedidoMinimo[f.id]; })); lemas(C.lemas); swatches(); syncUI();
  }
  function lemas(l) { $('o-lemas').innerHTML = l.map(function (t) { return '<button type="button" class="cfg-chip" data-lema="' + esc(t) + '">' + esc(t) + '</button>'; }).join('') + (C.ia && C.ia.activo ? '<button type="button" class="cfg-chip" id="o-ia">Más ideas con IA</button>' : ''); }
  function askAI() {
    var b = $('o-ia'); b.disabled = true; b.textContent = 'Pensando…'; var cf = find(C.cafes, S.cafe);
    fetch(C.ia.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nombre: brandName(), negocio: val('f-tipo'), cafe: cf.nombre + ' (' + cf.notas.join(', ') + ')' }) }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) { var l = (j.lemas || []).filter(function (x) { return typeof x === 'string' && x.length <= 36; }).slice(0, 6); if (!l.length) throw 0; lemas(l); track('configurador_ia'); }).catch(function () { toast('Las ideas con IA no están disponibles ahora.'); b.disabled = false; b.textContent = 'Más ideas con IA'; });
  }
  function swatches() {
    function row(id, name, list) { var ex = brandColors().concat(isHex(S[name]) ? [S[name]] : []).map(function (c) { return c.toUpperCase(); }).filter(function (c, i, a) { return norm(list, c) === c && a.indexOf(c) === i; }); fill(id, ex.map(function (c) { return sw(name, c, c, 'Tu marca'); }).join('') + list.map(function (c) { return sw(name, c.id, c.valor || 'linear-gradient(135deg,#fff 48%,#cfc8bd 49%,#cfc8bd 51%,#fff 52%)', c.id === 'papel' ? 'Papel' : c.nombre); }).join('')); }
    function sw(n, v, bg, l) { return '<label class="cfg-swatch">' + radio(n, v, String(S[n]).toUpperCase() === String(v).toUpperCase(), n === 'fondo' && S.papel === 'transparente' && v !== 'papel') + '<i style="background:' + bg + '"></i>' + esc(l) + '</label>'; }
    row('o-fondo', 'fondo', C.coloresFondo); row('o-texto', 'texto', C.coloresTexto);
  }
  function sizes() {
    var f = find(C.etiquetas.formas, S.forma), rd = S.forma === 'round'; if (S.medida !== 'custom' && !f.medidas.some(function (m) { return m.join('x') === S.medida; })) { S.medida = f.medidas[0].join('x'); S.ancho = f.medidas[0][0]; S.alto = f.medidas[0][1]; }
    pills('o-medida', 'medida', f.medidas.map(function (m) { return { id: m.join('x'), nombre: rd ? 'Ø ' + m[0] + ' mm' : m[0] + ' × ' + m[1] + ' mm' }; }).concat([{ id: 'custom', nombre: 'A medida' }]), S.medida); $('o-medida-custom').hidden = S.medida !== 'custom'; $('o-ancho').value = S.ancho; $('o-alto').value = S.alto; $('o-alto').parentNode.hidden = rd; $('o-ancho').parentNode.firstElementChild.textContent = rd ? 'Diámetro' : 'Ancho';
  }
  function extras() { $('o-extras').innerHTML = tipo().extras.map(function (k) { var e = C.extras[k]; return '<label class="cfg-check"><input type="checkbox" data-extra="' + k + '"' + (S[k] ? ' checked' : '') + '><span>' + esc(e.nombre) + '<small>' + esc(e.ayuda) + '</small></span></label>'; }).join(''); }
  function avail() {
    var t = tipo(); all('#o-color input').forEach(function (i) { i.disabled = !okColor(t.id, i.value); }); if (!okColor(t.id, S.color)) { var o = find(C.colores, S.color).nombre; S.color = C.colores.filter(function (c) { return okColor(t.id, c.id); })[0].id; radioSet('color', S.color); toast(o + ' no existe en ' + t.nombre.toLowerCase() + '. Hemos puesto ' + find(C.colores, S.color).nombre.toLowerCase() + '.'); }
    var no = C.colores.filter(function (c) { return !okColor(t.id, c.id); }).map(function (c) { return c.nombre.toLowerCase(); }); $('o-color-nota').textContent = no.length ? 'No disponible en ' + t.nombre.toLowerCase() + ': ' + no.join(' ni ') + '.' : '';
    var m = medidas(S); $('o-formato-medidas').textContent = 'Unos ' + m.ancho + ' × ' + m.alto + ' mm de frente y ' + m.fondo + ' mm de fondo.'; if (S.papel === 'transparente') S.fondo = 'papel';
  }
  function syncUI() {
    ['tipo', 'formato', 'color', 'forma', 'papel', 'acabado', 'plantilla', 'fuente', 'tueste', 'molienda', 'frecuencia', 'marca', 'cafe'].forEach(function (k) { radioSet(k, S[k]); }); extras(); sizes(); swatches(); avail(); logoUI();
    if (document.activeElement !== $('o-nombre')) $('o-nombre').value = S.nombre === DEF.nombre ? '' : S.nombre; if (document.activeElement !== $('o-lema')) $('o-lema').value = S.lema; $('o-posicion').value = S.pos; $('o-logo-escala').value = S.logoEscala; $('o-fondo-blanco').checked = S.sinFondo; $('o-connombre').checked = S.conNombre;
  }
  function typeThumbs() { all('#o-tipo canvas').reduce(function (q, c) { return q.then(function () { if (step !== 2) return; var s = Object.assign({}, S, { tipo: c.dataset.tipo, formato: C.formatos[0].id }); if (!okColor(s.tipo, s.color)) s.color = 'kraft'; return thumb(s).then(function (t) { var x = c.getContext('2d'); x.clearRect(0, 0, 240, 300); x.drawImage(t, 0, 0); }); }); }, Promise.resolve()); }
  var thumbsSoon = later(function () { if (step === 2) typeThumbs(); }, 1100);
  function templates() { var d = labelData(S); all('[data-tpl]').forEach(function (b) { var c = L.frente(Object.assign({}, d, { plantilla: b.dataset.tpl, papel: d.papel === 'transparente' ? 'blanco' : d.papel, bg: d.papel === 'transparente' ? d.bolsa : d.bg }), 4.4); b.innerHTML = ''; b.appendChild(c); if (d.shape === 'round') c.style.borderRadius = '50%'; }); }

  /* ---------- Buscador de café ---------- */
  function score(c) { if (c.asesoria) return -9; var n = 0; if (finder.uso && c.usos.indexOf(finder.uso) > -1) n += 2 + (c.usos[0] === finder.uso ? 0.5 : 0); if (finder.sabor) { var i = c.sabor.indexOf(finder.sabor); n += i === 0 ? 3 : i > 0 ? 1.5 : 0; } if (finder.decaf) n += c.descafeinado ? 20 : -20; else if (c.descafeinado) n -= 1; if (finder.eco) n += c.eco ? 10 : -10; return n; }
  function cafes(auto) {
    var on = finder.uso || finder.sabor || finder.decaf || finder.eco, l = C.cafes.map(function (c, i) { return { c: c, s: score(c), i: i }; }).sort(function (a, b) { return on ? b.s - a.s || a.i - b.i : a.i - b.i; }); if (auto && on && !(finder.decaf && finder.eco)) { S.cafe = l[0].c.id; draw('soft'); }
    $('o-cafe-t').textContent = on ? 'Los que mejor encajan, primero' : 'Nuestros cafés';
    fill('o-cafe', l.map(function (q, i) { var c = q.c, p = c.perfil, tag = finder.decaf && finder.eco && i === 0 ? '' : on && i === 0 ? 'Nuestra recomendación' : ''; return '<label class="cfg-cafe' + (on && q.s < 0 && !c.asesoria ? ' is-no' : '') + '">' + radio('cafe', c.id, S.cafe === c.id) + (tag ? '<em>' + tag + '</em>' : '') + '<strong>' + esc(c.nombre) + '</strong>' + (p.cuerpo ? '<span class="cfg-bars">' + [['Acidez', p.acidez], ['Dulzor', p.dulzor], ['Cuerpo', p.cuerpo]].map(function (b) { return b[0] + '<i style="--v:' + b[1] + '" role="img" aria-label="' + b[1] + ' de 5"></i>'; }).join('') + '</span>' : '<span></span>') + '<small>' + esc(c.asesoria ? 'Te enviamos muestras y lo decidimos juntos.' : c.pais + '. ' + c.notas.map(function (n, i) { return i ? n.toLowerCase() : n; }).join(', ') + (c.eco ? '. Grano con certificación ecológica' : '') + '.') + '</small></label>'; }).join(''));
    if (finder.decaf && finder.eco) toast('No tenemos un café que sea descafeinado y ecológico a la vez.');
  }

  /* ---------- Textos ---------- */
  function info() {
    var m = medidas(S), T = totals(), w = $('o-medida-aviso'), msg = '', h = S.forma === 'round' ? S.ancho : S.alto; if (S.ancho > m.ancho - 6) msg = 'La etiqueta mide ' + S.ancho + ' mm y el frente de la bolsa ' + m.ancho + ' mm. Elige una medida menor o una bolsa más grande.'; else if (h > m.alto * 0.6) msg = 'La etiqueta es demasiado alta para esta bolsa.'; w.textContent = msg; w.hidden = !msg;
    $('st-sum').textContent = step === 5 ? '' : tipo().nombre + ' de ' + find(C.formatos, S.formato).nombre + ', ' + find(C.colores, S.color).nombre.toLowerCase();
    all('.cfg-qty-row').forEach(function (r) { var f = r.dataset.f, n = S.cant[f] || 0, min = C.pedidoMinimo[f], i = r.querySelector('input'); r.classList.toggle('is-low', n > 0 && n < min); r.classList.toggle('is-ok', n >= min); r.querySelector('small').textContent = n > 0 && n < min ? 'Faltan ' + (min - n) + ' para el mínimo de ' + min : 'Mínimo ' + min + ' bolsas'; if (document.activeElement !== i) i.value = n; });
    $('o-total').innerHTML = '<div><span>Bolsas</span><strong>' + T.bolsas + '</strong></div><div><span>Café</span><strong>' + fmtKg(T.kg) + '</strong></div>' + (T.frec.factorMes ? '<div><span>Al mes</span><strong>' + fmtKg(T.mes) + '</strong></div>' : ''); if (step === 5) recap();
  }
  function reducido() { return !!(logo.file && logo.img && logo.file.size > 1048576 && Math.max(logo.img.naturalWidth, logo.img.naturalHeight) > 1600); }
  function logoTxt() { return logo.file ? logo.file.name + (S.sinFondo ? ' (fondo blanco quitado)' : '') + (reducido() ? ' (logo reducido; pediremos el original por email)' : '') : 'Sin logo · estilo ' + find(C.estilosMarca, S.marca).nombre.toLowerCase(); }
  function rows() {
    var T = totals(), m = medidas(S), cf = find(C.cafes, S.cafe), on = tipo().extras.filter(function (k) { return S[k]; }).map(function (k) { return C.extras[k].nombre.toLowerCase(); }), h = S.forma === 'round' ? 'Ø ' + S.ancho : S.ancho + ' × ' + S.alto;
    var out = [['Marca', brandName() + (S.lema ? ' — ' + S.lema : '')], ['Logo', logoTxt() + (logo.file && S.conNombre ? ' + nombre' : '')], ['Bolsa', tipo().nombre + (on.length ? ' (' + on.join(', ') + ')' : '') + ' · ' + find(C.colores, S.color).nombre], ['Formato de la vista previa', find(C.formatos, S.formato).nombre + ' (' + m.ancho + ' × ' + m.alto + ' mm, fondo ' + m.fondo + ' mm)'], ['Etiqueta', find(C.etiquetas.formas, S.forma).nombre + ' ' + h + ' mm · papel ' + find(C.etiquetas.papeles, S.papel).nombre.toLowerCase() + ' · ' + find(C.acabados, S.acabado).nombre.toLowerCase() + (S.pos ? ', ' + Math.abs(S.pos) + ' mm más ' + (S.pos > 0 ? 'arriba' : 'abajo') : '')], ['Diseño', 'Plantilla ' + find(C.plantillas, S.plantilla).nombre + ' · letra ' + find(C.fuentes, S.fuente).nombre + ' · fondo ' + cname(C.coloresFondo, S.fondo) + ' · color ' + cname(C.coloresTexto, S.texto)], ['Café', cf.nombre + (cf.pais ? ' (' + cf.origen + ')' : '') + ' · tueste ' + find(C.tuestes, S.tueste).nombre.toLowerCase() + ' · ' + find(C.moliendas, S.molienda).nombre.toLowerCase()], ['Cantidades', C.formatos.filter(function (f) { return S.cant[f.id] > 0; }).map(function (f) { return S.cant[f.id] + ' × ' + f.nombre; }).join(' + ') || 'sin cantidades'], ['Frecuencia', T.frec.nombre], ['Total por pedido', fmtKg(T.kg) + (T.frec.factorMes ? ' · aprox. ' + fmtKg(T.mes) + ' al mes' : '')]]; return out.map(function (r) { return [r[0], r[1].replace(/ · /g, ', ')]; });
  }
  function recap() { $('o-resumen').innerHTML = '<dl class="cfg-recap">' + rows().map(function (r) { return '<dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd>'; }).join('') + '</dl>'; }
  function summary() { return rows().map(function (r) { return r[0] + ': ' + r[1]; }).concat(['Pedido mínimo cumplido: ' + (totals().ok ? 'sí' : 'NO')]).join('\n'); }

  /* =========================================================
     FOTO DEL DISEÑO (descarga y envío)
     ========================================================= */
  function photo(W, H) {
    var c = document.createElement('canvas'), x = c.getContext('2d'); c.width = W; c.height = H; var g = x.createRadialGradient(W / 2, H * 0.4, 10, W / 2, H * 0.42, W * 0.7); g.addColorStop(0, '#FBFAF7'); g.addColorStop(1, '#D5CFC4'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    function head() { x.fillStyle = '#231915'; x.textBaseline = 'alphabetic'; x.textAlign = 'left'; x.font = '700 ' + H * 0.05 + 'px ' + find(C.fuentes, S.fuente).css; x.fillText(brandName(), W * 0.04, H * 0.085); x.textAlign = 'right'; x.font = '600 ' + H * 0.024 + 'px Overpass, Arial, sans-serif'; x.fillStyle = '#A3132B'; x.fillText('Madrid Specialty Coffee', W * 0.96, H * 0.08); x.textAlign = 'center'; x.fillStyle = '#5A524D'; x.font = '400 ' + H * 0.022 + 'px Overpass, Arial, sans-serif'; var m = medidas(S); x.fillText(tipo().nombre + ' ' + find(C.formatos, S.formato).nombre + ', ' + find(C.colores, S.color).nombre.toLowerCase() + ', etiqueta de ' + (S.forma === 'round' ? 'Ø ' + S.ancho : S.ancho + ' × ' + S.alto) + ' mm. Vista orientativa.', W / 2, H * 0.965); return c; }
    if (!st) { var l = L.frente(labelData(S)), k = Math.min(W * 0.6 / l.width, H * 0.6 / l.height); x.drawImage(l, W / 2 - l.width * k / 2, H * 0.5 - l.height * k / 2, l.width * k, l.height * k); return Promise.resolve(head()); }
    var h = Math.round(H * 0.84); return st.photo(spec(S), Math.round(W / 2), h, { angles: [-0.32, Math.PI - 0.26], fit: 1.13 }).then(function (r) { r.forEach(function (q, i) { x.drawImage(q, i * W / 2, H * 0.10); }); return head(); });
  }

  /* =========================================================
     EVENTOS
     ========================================================= */
  var panel = $('st-panel');
  panel.addEventListener('change', function (e) {
    var t = e.target, n = t.name; if (t.dataset.extra) { S[t.dataset.extra] = t.checked; draw('soft'); return; }
    if (t.id === 'o-connombre') { S.conNombre = t.checked; draw('soft'); propsSoon(); return; } if (t.id === 'o-fondo-blanco') { S.sinFondo = t.checked; draw('soft'); return; }
    if (t.id === 'o-decaf' || t.id === 'o-eco') { finder[t.id.slice(2)] = t.checked; cafes(true); return; } if (t.type !== 'radio') return;
    if (n === 'uso' || n === 'sabor') { finder[n] = t.value; cafes(true); track('configurador_cafe', finder); return; }
    if (n === 'medida') { S.medida = t.value; if (t.value !== 'custom') { var p = t.value.split('x'); S.ancho = +p[0]; S.alto = +p[1]; } $('o-medida-custom').hidden = t.value !== 'custom'; } else if (n in S) S[n] = t.value; else return;
    if (DESIGN.indexOf(n) > -1) { touched = true; mark(-1); }
    if (n === 'tipo') { extras(); avail(); draw('spin'); return; } if (n === 'color') { draw('wipe'); thumbsSoon(); return; }
    if (n === 'formato') { avail(); draw('soft'); return; } if (n === 'forma') { if (S.medida === 'custom' && S.forma !== 'rect') S.alto = S.ancho; sizes(); }
    if (n === 'papel' || n === 'fondo') { avail(); var bg = labelData(S).bg; if (L.contrast(bg, cval(C.coloresTexto, S.texto)) < 2.2) S.texto = L.lum(bg) < 0.35 ? 'blanco' : 'tinta'; swatches(); }
    if (n === 'texto') { var b2 = labelData(S).bg; if (L.contrast(b2, cval(C.coloresTexto, S.texto)) < 1.9) toast('Ese color casi no se lee sobre este fondo; lo mostramos en uno que sí.'); }
    if (n === 'tueste' && st) st.beans(true, S.tueste); if (n === 'frecuencia') { info(); return; } if (n === 'marca') propsSoon(); draw('soft'); if (['forma', 'medida', 'papel', 'acabado'].indexOf(n) > -1 && st && step === 3) look(700);
  });
  panel.addEventListener('input', function (e) {
    var t = e.target, id = t.id;
    if (id === 'o-nombre') { S.nombre = t.value || DEF.nombre; if (!logo.file) { swatches(); } drawSoon(); propsSoon(); } if (id === 'o-lema') { S.lema = t.value; drawSoon(); propsSoon(); } if (id === 'o-posicion') { S.pos = -(-t.value); if (st) { var q = labelData(S), sp = st.spec && st.spec.label; if (sp && st.main && st.main.stk.front) { sp.y = labelY(S, q.h); st.main.sticker('front', Object.assign({}, st.main.stk.front.o, { y: sp.y, canvas: null })); st.dirty(); } } } if (id === 'o-logo-escala') { S.logoEscala = +t.value; drawSoon(); }
    if (id === 'o-ancho' || id === 'o-alto') { var m = C.etiquetas.personalizada, a = parseInt($('o-ancho').value, 10), b = parseInt($('o-alto').value, 10); if (!isNaN(a)) S.ancho = clamp(a, m.min, m.max); if (!isNaN(b)) S.alto = clamp(b, m.min, m.max); if (S.forma === 'round') S.alto = S.ancho; drawSoon(); }
    if (t.closest('.cfg-stepper')) { var f = t.closest('.cfg-qty-row').dataset.f, v = parseInt(t.value, 10); S.cant[f] = isNaN(v) ? 0 : clamp(v, 0, 100000); info(); gamaSoon(); }
    if (id === 'f-empresa' || id === 'f-ciudad') drawSoon();
  });
  ['o-ancho', 'o-alto'].forEach(function (i) { $(i).addEventListener('blur', function () { $('o-ancho').value = S.ancho; $('o-alto').value = S.alto; }); });
  root.addEventListener('click', function (e) {
    var t = e.target.closest('button'); if (!t) return; var d = t.dataset;
    if (d.go) return go(+d.go, { focus: true }); if (d.vista) return setVista(vista === d.vista && d.vista !== 'frente' ? 'frente' : d.vista); if (d.escena) return setEscena(d.escena); if (d.prop) return apply(+d.prop);
    if (d.lema) { S.lema = d.lema; $('o-lema').value = S.lema; draw('soft'); propsSoon(); return; }
    if (d.q) { var f = t.closest('.cfg-qty-row').dataset.f, min = C.pedidoMinimo[f], n = S.cant[f] || 0; S.cant[f] = d.q === '+' ? (n < min ? min : n + 10) : (n <= min ? 0 : n - 10); info(); gamaSoon(); return; }
    if (t.id === 'o-ia') return askAI(); if (t.id === 'o-sorpresa') { propose(true); apply(0); return; }
    if (t.id === 'st-next') return go(step + 1, { focus: true }); if (t.id === 'st-prev') return go(step - 1, { focus: true });
    if (t.id === 'o-logo-quitar') { logo = { file: null }; $('o-logo').value = ''; S.sinFondo = false; logoUI(); swatches(); propose(false); apply(0, true); return; }
  });
  $('st-start').addEventListener('submit', function (e) { e.preventDefault(); if (val('st-nombre0')) S.nombre = val('st-nombre0'); enter(false); setTimeout(function () { if (innerWidth > 980) $('t1').focus({ preventScroll: true }); }, 700); });
  var liveName = later(function () { if (step === 0 && st) { var p = baseProps()[0]; st.set(spec(Object.assign({}, S, p)), st.main && st.main.src.id === p.tipo ? 'soft' : 'spin'); tint(); } }, 140);
  $('st-nombre0').addEventListener('input', function () { stopReel(); S.nombre = this.value.trim() || DEF.nombre; liveName(); });
  $('st-nombre0').addEventListener('focus', function () { clearTimeout(reelT); });
  $('o-logo').addEventListener('change', function (e) { loadLogo(e.target.files[0]); });
  ['dragenter', 'dragover'].forEach(function (v) { root.addEventListener(v, function (e) { e.preventDefault(); $('o-drop').classList.add('is-over'); }); });
  ['dragleave', 'drop'].forEach(function (v) { root.addEventListener(v, function (e) { e.preventDefault(); $('o-drop').classList.remove('is-over'); }); });
  root.addEventListener('drop', function (e) { var f = e.dataTransfer && e.dataTransfer.files[0]; if (f) loadLogo(f); });

  var dlg = $('st-dialog');
  $('st-foto').addEventListener('click', function () { photo(1600, 1000).then(function (c) { $('st-dialog-img').src = c.toDataURL('image/jpeg', 0.92); dlg.canvas = c; if (dlg.showModal) dlg.showModal(); track('configurador_foto'); }); });
  $('st-cerrar').addEventListener('click', function () { dlg.close(); }); dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  $('st-descargar').addEventListener('click', function () { dlg.canvas.toBlob(function (b) { var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'mi-cafe-' + (brandName().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'marca') + '.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); track('configurador_descarga'); }, 'image/png'); });
  $('st-compartir').addEventListener('click', function () { var ok = function () { toast('Enlace copiado. El logo no viaja en el enlace.'); track('configurador_compartir'); }, no = function () { toast('No se ha podido copiar el enlace.'); }; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(shareUrl()).then(ok, no); else no(); });

  /* ---------- Envío ---------- */
  function logoEnvio(cb) {
    if (!logo.file) return cb(null, ''); if (!reducido()) return cb(logo.file, logo.file.name); var w = logo.img.naturalWidth, h = logo.img.naturalHeight, k = 1600 / Math.max(w, h), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); var x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(logo.img, 0, 0, c.width, c.height);
    c.toBlob(function (b) { if (b) cb(b, logo.file.name.replace(/\.[^.]+$/, '') + '-reducido.png'); else cb(logo.file, logo.file.name); }, 'image/png');
  }
  var DEMO = !/(^|\.)madridspecialtycoffee\.com$|netlify\.app$/.test(location.hostname);
  $('cfg-form').addEventListener('submit', function (e) {
    e.preventDefault(); var form = e.target, err = $('f-error'), btn = $('f-enviar'), T = totals(); err.hidden = true; if (!T.ok) return low(); if (!form.reportValidity()) return;
    $('f-configuracion').value = summary(); $('f-json').value = JSON.stringify(S); $('f-kg').value = (Math.round((T.frec.factorMes ? T.mes : T.kg) * 10) / 10) + (T.frec.factorMes ? ' kg/mes' : ' kg (pedido único)'); $('f-enlace').value = shareUrl(); btn.setAttribute('aria-busy', 'true'); btn.disabled = true; btn.textContent = 'Enviando…';
    function fail(m) { err.textContent = m; err.hidden = false; btn.removeAttribute('aria-busy'); btn.disabled = false; btn.textContent = 'Enviar mi diseño'; }
    photo(1200, 750).then(function (c) { c.toBlob(function (blob) { logoEnvio(function (lb, ln) {
      var fd = new FormData(form); fd.delete('logo'); fd.delete('vista_previa'); if (lb) fd.append('logo', lb, ln); if (blob) fd.append('vista_previa', blob, 'diseno-' + Date.now() + '.jpg');
      if ((lb ? lb.size : 0) + (blob ? blob.size : 0) > 7.5 * 1048576) return fail('Los archivos pesan demasiado. Prueba con un logo más ligero.');
      if (DEMO) { setTimeout(function () { track('configurador_envio', { kg: T.kg, demo: true }); form.innerHTML = '<div class="full st-sent"><strong>Vista previa: el envío es simulado</strong><span>En la web, esta solicitud llega a ' + esc(C.email) + ' con el logo, la foto del diseño y este resumen:</span><pre>' + esc(summary()) + '</pre></div>'; aLaVista(form); }, 500); return; }
      fetch('/', { method: 'POST', body: fd }).then(function (r) { if (!r.ok) throw new Error(r.status); track('configurador_envio', { kg: T.kg, kg_mes: T.mes }); location.href = C.paginaGracias; }).catch(function () { fail('No se ha podido enviar. Inténtalo de nuevo o escríbenos a ' + C.email + '.'); });
    }); }, 'image/jpeg', 0.84); }).catch(function () { fail('No se ha podido preparar la foto del diseño. Recarga la página e inténtalo otra vez.'); });
  });

  /* =========================================================
     ARRANQUE
     ========================================================= */
  function noThreeD() { st = null; $('st-flat').hidden = false; root.classList.add('is-flat'); all('.st-views, .st-scenes, .st-hint').forEach(function (x) { x.style.display = 'none'; }); flat(); }
  document.body.classList.add('en-portada'); build(); tint(); setEscena(S.escena); if (shared === 'nombre') $('st-nombre0').value = S.nombre;
  var fonts = document.fonts && document.fonts.load ? Promise.race([Promise.all(["700 20px 'Ibarra Real Nova'", "600 20px 'Ibarra Real Nova'", "700 20px 'Overpass'", "600 20px 'Overpass'", "400 20px 'Overpass'", "700 20px 'Playfair Display'", "700 20px 'Caveat'"].map(function (f) { return document.fonts.load(f); })), new Promise(function (r) { setTimeout(r, 2500); })]) : Promise.resolve();
  var params = window.MSC_TEST || {};
  if (!Studio || !Studio.supported()) { fonts.then(noThreeD, noThreeD); if (shared) enter(false); }
  else {
    var s3 = new Studio($('st-canvas'), { base: BASE + '3d/', three: BASE + 'js/vendor/three.min.js', onLost: noThreeD, onDrag: function () { $('st-hint').classList.add('is-off'); } }); if (params.manual) s3.manual = true;
    Promise.all([s3.init(), fonts]).then(function () {
      L.setFibre(s3.kraft.image); st = s3; window.MSC_STUDIO = st; st.area = area(); st.resize(); st.setEscena(S.escena); var s0 = shared === true ? S : Object.assign({}, S, baseProps()[0]);
      return st.set(spec(s0), 'cut').then(function () {
        root.classList.add('is-ready'); if ('ResizeObserver' in window) new ResizeObserver(function () { st.area = st.areaTo = area(); st.resize(); }).observe($('st-stage')); if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { st.visible(e[0].isIntersecting); }).observe($('st-stage'));
        var p = st.intro(); if (step) { go(step); paintProps(); } if (shared) setTimeout(function () { enter(false); }, reduce ? 0 : 1700); else p.then(function () { if (step === 0 && reel === 0) startReel(); }); st.preload(C.tipos.map(function (t) { return t.id; })); track('configurador_inicio');
      });
    }).catch(function (e) { if (window.console) console.warn('Estudio 3D no disponible', e); noThreeD(); });
  }
})();

/* =========================================================
   Configurador «Crea tu marca» — Madrid Specialty Coffee
   - Dibuja la bolsa en un <canvas> (frente, dorso, gama).
   - Propone diseños automáticos a partir del logo o del nombre.
   - Vista 3D con Three.js (se carga solo si se pulsa «3D»).
   - Envía la solicitud con Netlify Forms (logo + vista previa).
   Las opciones viven en configurador-config.js.
   ========================================================= */
(function () {
  'use strict';

  var C = window.MSC_CONFIG;
  var canvas = document.getElementById('cfg-canvas');
  if (!C || !canvas) return;

  var SCRIPT_BASE = (function () {
    var s = document.currentScript && document.currentScript.src;
    return s ? s.replace(/configurador\.js(\?.*)?$/, '') : 'assets/js/';
  })();

  /* ---------- Utilidades ---------- */
  function $(id) { return document.getElementById(id); }
  function find(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return list[0]; }
  function has(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return true; return false; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function el(tag, attrs, html) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) { if (attrs[k] !== null && attrs[k] !== undefined) e.setAttribute(k, attrs[k]); }
    if (html !== undefined) e.innerHTML = html;
    return e;
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmtKg(kg) { return (Math.round(kg * 10) / 10).toLocaleString('es-ES') + ' kg'; }
  function isHex(v) { return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v); }

  function hexRgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.replace(/(.)/g, '$1$1'); var n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function rgbHex(r) { return '#' + r.map(function (v) { v = clamp(Math.round(v), 0, 255); return (v < 16 ? '0' : '') + v.toString(16); }).join('').toUpperCase(); }
  function shade(hex, amt) { var c = hexRgb(hex), t = amt < 0 ? 0 : 255, p = Math.abs(amt); return rgbHex(c.map(function (v) { return v + (t - v) * p; })); }
  function lum(hex) { var c = hexRgb(hex).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
  function contrast(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function rnd(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function hashStr(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function pick(r, list) { return list[Math.floor(r() * list.length) % list.length]; }

  function track(name, params) {
    try {
      if (typeof window.gtag === 'function') window.gtag('event', name, params || {});
      if (window.dataLayer && window.dataLayer.push) window.dataLayer.push(Object.assign({ event: name }, params || {}));
    } catch (e) {}
  }

  /* =========================================================
     ESTADO
     ========================================================= */
  var DEF = {
    tipo: C.tipos[0].id, valvula: true, zip: true, lengueta: true,
    formato: C.formatos[0].id, color: C.colores[0].id,
    forma: 'rect', medida: '100x60', ancho: 100, alto: 60, papel: 'blanco', pos: 0,
    nombre: 'Tu marca', lema: 'Café de especialidad', marca: 'monograma',
    plantilla: 'minimal', fuente: 'serif', fondo: 'papel', texto: 'tinta', logoEscala: 70, sinFondo: false,
    cafe: C.cafes[0].id, tueste: 'medio', molienda: 'grano',
    cant: {}, frecuencia: 'mensual', vista: 'frente', escena: 'estudio'
  };
  C.formatos.forEach(function (f, i) { DEF.cant[f.id] = i === 0 ? C.pedidoMinimo[f.id] * 2 : 0; });

  var S = JSON.parse(JSON.stringify(DEF));
  var logo = { file: null, plain: null, clean: null, palette: null, thumb: null };
  var step = 1, TOTAL = 9, QTY = 8;
  var designTouched = false;
  var DESIGN_KEYS = ['tipo', 'color', 'papel', 'plantilla', 'fuente', 'fondo', 'texto', 'forma', 'medida', 'marca'];

  /* Restaurar un diseño compartido (#d=...) */
  function readHash() {
    var m = location.hash.match(/[#&]d=([A-Za-z0-9_-]+)/);
    if (!m) return;
    try {
      var b = m[1].replace(/-/g, '+').replace(/_/g, '/');
      var d = JSON.parse(decodeURIComponent(escape(atob(b))));
      Object.keys(DEF).forEach(function (k) {
        if (!(k in d)) return;
        if (k === 'cant') { C.formatos.forEach(function (f) { var v = parseInt(d.cant && d.cant[f.id], 10); if (!isNaN(v)) S.cant[f.id] = clamp(v, 0, 100000); }); }
        else if (typeof d[k] === typeof DEF[k]) S[k] = typeof d[k] === 'string' ? d[k].slice(0, 60) : d[k];
      });
      if (!has(C.tipos, S.tipo)) S.tipo = DEF.tipo;
      if (!has(C.formatos, S.formato)) S.formato = DEF.formato;
      if (!has(C.colores, S.color)) S.color = DEF.color;
      if (!has(C.cafes, S.cafe)) S.cafe = DEF.cafe;
      if (!isHex(S.fondo) && !has(C.coloresFondo, S.fondo)) S.fondo = DEF.fondo;
      if (!isHex(S.texto) && !has(C.coloresTexto, S.texto)) S.texto = DEF.texto;
      S.vista = 'frente';
      designTouched = true;
    } catch (e) {}
  }
  function shareUrl() {
    var d = JSON.parse(JSON.stringify(S)); delete d.vista;
    var b = btoa(unescape(encodeURIComponent(JSON.stringify(d)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return location.href.split('#')[0] + '#d=' + b;
  }
  readHash();

  /* ---------- Datos derivados ---------- */
  function tipo() { return find(C.tipos, S.tipo); }
  function formato() { return find(C.formatos, S.formato); }
  function color() { return find(C.colores, S.color); }
  function papel() { return find(C.etiquetas.papeles, S.papel); }
  function forma() { return find(C.etiquetas.formas, S.forma); }
  function fuente() { return find(C.fuentes, S.fuente); }
  function cafe() { return find(C.cafes, S.cafe); }
  function tueste() { return find(C.tuestes, S.tueste); }
  function molienda() { return find(C.moliendas, S.molienda); }
  function medidas() { return tipo().medidas[S.formato]; }
  function extraOn(k) { return tipo().extras.indexOf(k) > -1 && S[k]; }
  function labelSize() { return { w: S.ancho, h: S.forma === 'round' ? S.ancho : S.alto }; }
  function colorVal(list, v) { return isHex(v) ? v : find(list, v).valor; }
  function colorName(list, v) { return isHex(v) ? 'Color de tu marca (' + v + ')' : find(list, v).nombre; }

  function fondoColor() { return S.papel === 'transparente' ? null : colorVal(C.coloresFondo, S.fondo); }
  function textoColor() { return colorVal(C.coloresTexto, S.texto); }
  function labelBase() { var bg = fondoColor(); return bg || papel().base || color().base; }
  function hasLogoArea() { return !!(logo.plain || S.marca !== 'nombre'); }

  function totals() {
    var bolsas = 0, kg = 0, ok = true, any = false, low = [];
    C.formatos.forEach(function (f) {
      var n = S.cant[f.id] || 0;
      if (n > 0) { any = true; bolsas += n; kg += n * f.kg; if (n < C.pedidoMinimo[f.id]) { ok = false; low.push(f); } }
    });
    var fr = find(C.frecuencias, S.frecuencia);
    return { bolsas: bolsas, kg: kg, mes: kg * fr.factorMes, ok: ok && any, any: any, low: low, frec: fr };
  }
  function withState(patch, fn) {
    var saved = S; S = Object.assign({}, S, patch);
    try { return fn(); } finally { S = saved; }
  }

  /* =========================================================
     DIBUJO 2D
     ========================================================= */
  var ctx = canvas.getContext('2d');
  var DPR = 1, CW = 0, CH = 0;

  /* Tamaño máximo por tipo: dentro de un tipo, 1 kg se ve más grande que 250 g */
  var MAXT = {};
  C.tipos.forEach(function (t) {
    var h = 0, w = 0;
    Object.keys(t.medidas).forEach(function (k) {
      var m = t.medidas[k];
      h = Math.max(h, m.alto + (t.id === 'fondo-plano' ? m.fondo * 0.2 : 0) + 10);
      w = Math.max(w, m.ancho + (t.id === 'fondo-plano' ? m.fondo * 0.5 : 0) + 16);
    });
    MAXT[t.id] = { h: h, w: w };
  });

  /* Texturas (se crean una vez) */
  function noiseCanvas(kind) {
    var c = document.createElement('canvas'); c.width = c.height = 180;
    var x = c.getContext('2d'), r = rnd(kind === 'kraft' ? 11 : 23), i;
    if (kind === 'kraft') {
      for (i = 0; i < 1400; i++) {
        x.fillStyle = r() < 0.55 ? 'rgba(70,40,15,' + (0.04 + r() * 0.12) + ')' : 'rgba(255,245,225,' + (0.05 + r() * 0.12) + ')';
        x.save(); x.translate(r() * 180, r() * 180); x.rotate(r() * Math.PI);
        x.fillRect(0, 0, 0.6 + r() * 4, 0.6 + r() * 0.8); x.restore();
      }
    } else {
      for (i = 0; i < 1800; i++) { x.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.04)'; x.fillRect(r() * 180, r() * 180, 1, 1); }
    }
    return c;
  }
  var TEX = { kraft: noiseCanvas('kraft'), mate: noiseCanvas('mate') };
  var PATC = typeof WeakMap === 'function' ? new WeakMap() : null;
  function pattern(c2, kind) {
    if (!PATC) return c2.createPattern(TEX[kind], 'repeat');
    var m = PATC.get(c2); if (!m) { m = {}; PATC.set(c2, m); }
    return m[kind] || (m[kind] = c2.createPattern(TEX[kind], 'repeat'));
  }

  function fillMaterial(c2, base, kind, x0, x1) {
    if (kind === 'metal') {
      var g = c2.createLinearGradient(x0, 0, x1, 0);
      g.addColorStop(0, shade(base, -0.28)); g.addColorStop(0.16, shade(base, 0.42)); g.addColorStop(0.32, base);
      g.addColorStop(0.55, shade(base, -0.12)); g.addColorStop(0.74, shade(base, 0.32)); g.addColorStop(1, shade(base, -0.32));
      c2.fillStyle = g; c2.fill();
      return;
    }
    c2.fillStyle = base; c2.fill();
    c2.fillStyle = pattern(c2, kind === 'kraft' ? 'kraft' : 'mate'); c2.fill();
  }
  function shadeBody(c2, x0, x1, dark, soft) {
    var g = c2.createLinearGradient(x0, 0, x1, 0), k = (dark ? 1.6 : 1) * (soft ? 0.45 : 1);
    g.addColorStop(0, 'rgba(0,0,0,' + 0.16 * k + ')');
    g.addColorStop(0.12, 'rgba(255,255,255,' + 0.12 * k + ')');
    g.addColorStop(0.3, 'rgba(255,255,255,0)');
    g.addColorStop(0.72, 'rgba(0,0,0,0.02)');
    g.addColorStop(1, 'rgba(0,0,0,' + 0.2 * k + ')');
    c2.fillStyle = g; c2.fill();
  }
  function vShade(c2, top, bottom) {
    var g = c2.createLinearGradient(0, top, 0, bottom);
    g.addColorStop(0, 'rgba(255,255,255,0.05)'); g.addColorStop(0.75, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.12)');
    c2.fillStyle = g; c2.fill();
  }
  function crimp(c2, x0, x1, y0, y1, s, dark) {
    c2.save();
    c2.fillStyle = dark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';
    c2.fillRect(x0, y0, x1 - x0, y1 - y0);
    c2.strokeStyle = dark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.07)'; c2.lineWidth = Math.max(0.5, s * 0.35);
    for (var x = x0 + s * 1.5; x < x1; x += s * 1.6) { c2.beginPath(); c2.moveTo(x, y0 + s); c2.lineTo(x, y1 - s); c2.stroke(); }
    c2.strokeStyle = dark ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.14)'; c2.lineWidth = Math.max(0.6, s * 0.4);
    c2.beginPath(); c2.moveTo(x0, y1); c2.lineTo(x1, y1); c2.stroke();
    c2.restore();
  }
  function zipLine(c2, x0, x1, y, s, dark) {
    c2.save(); c2.lineWidth = Math.max(0.8, s * 0.9);
    c2.strokeStyle = dark ? 'rgba(0,0,0,0.45)' : 'rgba(0,0,0,0.16)'; c2.beginPath(); c2.moveTo(x0 + s * 2, y); c2.lineTo(x1 - s * 2, y); c2.stroke();
    c2.strokeStyle = dark ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.4)'; c2.beginPath(); c2.moveTo(x0 + s * 2, y + s * 1.1); c2.lineTo(x1 - s * 2, y + s * 1.1); c2.stroke();
    c2.restore();
  }
  function notch(c2, x, y, s, dir) {
    c2.save(); c2.fillStyle = 'rgba(0,0,0,0.22)';
    c2.beginPath(); c2.moveTo(x, y - s * 1.5); c2.lineTo(x + dir * s * 2.4, y); c2.lineTo(x, y + s * 1.5); c2.closePath(); c2.fill(); c2.restore();
  }
  function valve(c2, x, y, s, base, kind) {
    var r = s * 9;
    c2.save();
    c2.shadowColor = 'rgba(0,0,0,0.25)'; c2.shadowBlur = s * 2; c2.shadowOffsetY = s * 0.6;
    c2.beginPath(); c2.arc(x, y, r, 0, Math.PI * 2);
    var g = c2.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    var b = kind === 'metal' ? shade(base, 0.1) : base;
    g.addColorStop(0, shade(b, 0.28)); g.addColorStop(1, shade(b, -0.18));
    c2.fillStyle = g; c2.fill();
    c2.shadowColor = 'transparent';
    c2.beginPath(); c2.arc(x, y, r * 0.55, 0, Math.PI * 2);
    c2.strokeStyle = 'rgba(0,0,0,0.22)'; c2.lineWidth = Math.max(0.6, s * 0.5); c2.stroke();
    c2.fillStyle = 'rgba(0,0,0,0.35)';
    for (var i = 0; i < 3; i++) { var a = i * 2.094 - 1.57; c2.beginPath(); c2.arc(x + Math.cos(a) * r * 0.26, y + Math.sin(a) * r * 0.26, Math.max(0.5, s * 0.7), 0, Math.PI * 2); c2.fill(); }
    c2.restore();
  }

  /* Dibuja la bolsa y devuelve el área útil de la cara visible.
     flat = true: sin sombra en el suelo ni lateral (textura para 3D). */
  function drawBag(c2, cx, baseY, s, d, vista, flat) {
    var t = S.tipo, col = color(), base = col.base, kind = col.textura;
    var dark = lum(base) < 0.18;
    var w = d.w * s, h = d.h * s, top = baseY - h, x0 = cx - w / 2, x1 = cx + w / 2;
    var back = vista === 'dorso';
    var face = { x: x0, y: top, w: w, h: h, top: top, safeTop: top + 16 * s, bottom: baseY - 8 * s };

    if (!flat) {
      c2.save();
      var sw = w * (t === 'fondo-plano' ? 0.75 : 0.62);
      var sg = c2.createRadialGradient(cx, baseY, 0, cx, baseY, sw);
      sg.addColorStop(0, 'rgba(35,25,21,0.32)'); sg.addColorStop(1, 'rgba(35,25,21,0)');
      c2.fillStyle = sg; c2.beginPath(); c2.ellipse(cx + (t === 'fondo-plano' ? (back ? -1 : 1) * d.d * s * 0.2 : 0), baseY + s * 2, sw, Math.max(4, s * 9), 0, 0, Math.PI * 2); c2.fill();
      c2.restore();
    }

    if (t === 'doypack') {
      var r = w * 0.16;
      var body = function () {
        c2.beginPath();
        c2.moveTo(x0, top); c2.lineTo(x1, top);
        c2.bezierCurveTo(x1 + w * 0.03, top + h * 0.35, x1 + w * 0.02, baseY - h * 0.25, x1 - w * 0.01, baseY - r);
        c2.quadraticCurveTo(x1 - w * 0.02, baseY, x1 - r, baseY + s);
        c2.quadraticCurveTo(cx, baseY + s * 3.5, x0 + r, baseY + s);
        c2.quadraticCurveTo(x0 + w * 0.02, baseY, x0 + w * 0.01, baseY - r);
        c2.bezierCurveTo(x0 - w * 0.02, baseY - h * 0.25, x0 - w * 0.03, top + h * 0.35, x0, top);
        c2.closePath();
      };
      body(); fillMaterial(c2, base, kind, x0, x1);
      body(); shadeBody(c2, x0 - w * 0.03, x1 + w * 0.03, dark, flat);
      body(); vShade(c2, top, baseY);
      c2.save(); body(); c2.clip();
      crimp(c2, x0 - 2, x1 + 2, top, top + 11 * s, s, dark);
      c2.strokeStyle = dark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.08)'; c2.lineWidth = Math.max(0.6, s * 0.5);
      c2.beginPath(); c2.moveTo(x0 + r * 0.6, baseY - d.d * s * 0.35); c2.quadraticCurveTo(cx, baseY - d.d * s * 0.47, x1 - r * 0.6, baseY - d.d * s * 0.35); c2.stroke();
      if (extraOn('zip')) zipLine(c2, x0, x1, top + 24 * s, s, dark);
      c2.restore();
      notch(c2, x0 - 0.5, top + 17 * s, s, 1); notch(c2, x1 + 0.5, top + 17 * s, s, -1);
      face.safeTop = top + (extraOn('zip') ? 30 : 16) * s;
      face.bottom = baseY - d.d * s * 0.42;
    }

    if (t === 'fondo-plano') {
      if (!flat) {
        var dd = d.d * s, ox = dd * 0.5 * (back ? -1 : 1), oy = -dd * 0.2;
        var sx0 = back ? x0 : x1;
        var side = function () { c2.beginPath(); c2.moveTo(sx0, top); c2.lineTo(sx0 + ox, top + oy); c2.lineTo(sx0 + ox, baseY + oy); c2.lineTo(sx0, baseY); c2.closePath(); };
        side(); fillMaterial(c2, base, kind, Math.min(sx0, sx0 + ox), Math.max(sx0, sx0 + ox));
        side(); c2.fillStyle = 'rgba(0,0,0,' + (dark ? 0.3 : 0.2) + ')'; c2.fill();
        c2.save(); side(); c2.clip();
        c2.strokeStyle = dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.12)'; c2.lineWidth = Math.max(0.6, s * 0.5);
        c2.beginPath(); c2.moveTo(sx0 + ox / 2, top + oy / 2 + 12 * s); c2.lineTo(sx0 + ox / 2, baseY + oy / 2); c2.stroke();
        c2.fillStyle = dark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)'; c2.fillRect(Math.min(sx0, sx0 + ox), top + oy - 2, Math.abs(ox), 11 * s + 2);
        c2.restore();
      }
      var front = function () { var rr = flat ? 0 : s * 2; c2.beginPath(); c2.moveTo(x0, top); c2.lineTo(x1, top); c2.lineTo(x1, baseY - rr); c2.quadraticCurveTo(x1, baseY, x1 - rr, baseY); c2.lineTo(x0 + rr, baseY); c2.quadraticCurveTo(x0, baseY, x0, baseY - rr); c2.closePath(); };
      front(); fillMaterial(c2, base, kind, x0, x1);
      front(); shadeBody(c2, x0, x1, dark, flat);
      front(); vShade(c2, top, baseY);
      c2.save(); front(); c2.clip();
      crimp(c2, x0 - 2, x1 + 2, top, top + 11 * s, s, dark);
      c2.strokeStyle = dark ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.35)'; c2.lineWidth = Math.max(0.8, s * 0.8);
      c2.beginPath(); c2.moveTo(x0 + s, top); c2.lineTo(x0 + s, baseY); c2.moveTo(x1 - s, top); c2.lineTo(x1 - s, baseY); c2.stroke();
      if (extraOn('zip')) zipLine(c2, x0, x1, top + 22 * s, s, dark);
      if (back) crimp(c2, cx - 4 * s, cx + 4 * s, top + 11 * s, baseY, s, dark);
      c2.restore();
      face.safeTop = top + (extraOn('zip') ? 28 : 16) * s;
      face.bottom = baseY - 10 * s;
    }

    if (t === 'fuelle') {
      var tie = extraOn('lengueta');
      var fold = tie ? 26 * s : 0;
      var bodyF = function () { var rr = flat ? 0 : s * 1.5; c2.beginPath(); c2.moveTo(x0, top + fold); c2.lineTo(x1, top + fold); c2.lineTo(x1, baseY - rr); c2.quadraticCurveTo(x1, baseY, x1 - rr, baseY); c2.lineTo(x0 + rr, baseY); c2.quadraticCurveTo(x0, baseY, x0, baseY - rr); c2.closePath(); };
      bodyF(); fillMaterial(c2, base, kind, x0, x1);
      bodyF(); shadeBody(c2, x0, x1, dark, flat);
      bodyF(); vShade(c2, top, baseY);
      c2.save(); bodyF(); c2.clip();
      c2.strokeStyle = dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.1)'; c2.lineWidth = Math.max(0.6, s * 0.6);
      c2.beginPath(); c2.moveTo(x0 + 5 * s, top + fold + 4 * s); c2.lineTo(x0 + 5 * s, baseY - 6 * s); c2.moveTo(x1 - 5 * s, top + fold + 4 * s); c2.lineTo(x1 - 5 * s, baseY - 6 * s); c2.stroke();
      if (!tie) crimp(c2, x0 - 2, x1 + 2, top, top + 11 * s, s, dark);
      if (back) crimp(c2, cx - 4 * s, cx + 4 * s, top + fold + (tie ? 0 : 11 * s), baseY, s, dark);
      c2.restore();
      if (tie) {
        var fy = top + 6 * s, fh = fold - 4 * s;
        var roll = function () { c2.beginPath(); c2.moveTo(x0 + s, fy); c2.lineTo(x1 - s, fy); c2.lineTo(x1, fy + fh); c2.lineTo(x0, fy + fh); c2.closePath(); };
        c2.save(); c2.shadowColor = 'rgba(0,0,0,0.25)'; c2.shadowBlur = s * 3; c2.shadowOffsetY = s;
        roll(); fillMaterial(c2, base, kind, x0, x1); c2.restore();
        roll(); shadeBody(c2, x0, x1, dark, flat);
        roll(); c2.fillStyle = 'rgba(0,0,0,0.08)'; c2.fill();
        c2.strokeStyle = 'rgba(0,0,0,0.18)'; c2.lineWidth = Math.max(0.6, s * 0.5);
        c2.beginPath(); c2.moveTo(x0 + s, fy + fh * 0.5); c2.lineTo(x1 - s, fy + fh * 0.5); c2.stroke();
        var ty = fy + fh * 0.5 - 3 * s, ext = flat ? 0 : 7 * s;
        c2.fillStyle = shade(base, dark ? 0.15 : -0.08); c2.fillRect(x0 - ext, ty, w + 2 * ext, 6 * s);
        if (!flat) { c2.fillStyle = '#9DA3A8'; c2.fillRect(x0 - 7 * s, ty + 2.2 * s, 4 * s, 1.6 * s); c2.fillRect(x1 + 3 * s, ty + 2.2 * s, 4 * s, 1.6 * s); }
        c2.strokeStyle = 'rgba(0,0,0,0.15)'; c2.strokeRect(x0 - ext, ty, w + 2 * ext, 6 * s);
      }
      face.safeTop = top + fold + 8 * s;
      face.bottom = baseY - 10 * s;
    }

    if (!back && extraOn('valvula')) {
      var vy = face.safeTop + 12 * s;
      valve(c2, cx, vy, s, base, kind);
      face.safeTop = vy + 14 * s;
    }
    face.x = x0; face.w = w;
    return face;
  }

  /* ---------- Fondos (escenas) ---------- */
  function drawBackdrop(c2, R, baseY, s) {
    var e = S.escena;
    if (e === 'mostrador') {
      /* Pared con azulejo de metro */
      c2.fillStyle = '#F1ECE4'; c2.fillRect(R.x, R.y, R.w, baseY - R.y);
      var tw = 150 * s * 0.55, th = 75 * s * 0.55, row = 0;
      c2.save(); c2.beginPath(); c2.rect(R.x, R.y, R.w, baseY - R.y); c2.clip();
      for (var y = baseY - 8 * s; y > R.y - th; y -= th, row++) {
        var off = (row % 2) ? tw / 2 : 0;
        for (var x = R.x - tw + off; x < R.x + R.w; x += tw) {
          c2.fillStyle = 'rgba(255,255,255,0.55)'; c2.fillRect(x + 1.5, y - th + 1.5, tw - 3, 1.2);
          c2.strokeStyle = 'rgba(90,70,55,0.13)'; c2.lineWidth = 1; c2.strokeRect(x + 0.5, y - th + 0.5, tw - 1, th - 1);
        }
      }
      var lg = c2.createRadialGradient(R.x + R.w / 2, R.y + R.h * 0.35, 10, R.x + R.w / 2, R.y + R.h * 0.35, R.w * 0.7);
      lg.addColorStop(0, 'rgba(255,250,240,0.45)'); lg.addColorStop(1, 'rgba(60,40,30,0.18)');
      c2.fillStyle = lg; c2.fillRect(R.x, R.y, R.w, baseY - R.y);
      c2.restore();
      /* Encimera de madera */
      var ct = baseY - 10 * s;
      var wg = c2.createLinearGradient(0, ct, 0, R.y + R.h);
      wg.addColorStop(0, '#A87650'); wg.addColorStop(0.5, '#8C5C3C'); wg.addColorStop(1, '#6E452C');
      c2.fillStyle = wg; c2.fillRect(R.x, ct, R.w, R.y + R.h - ct);
      var r = rnd(5); c2.save(); c2.beginPath(); c2.rect(R.x, ct, R.w, R.y + R.h - ct); c2.clip();
      for (var i = 0; i < 26; i++) {
        var gy = ct + r() * (R.y + R.h - ct);
        c2.strokeStyle = 'rgba(50,25,10,' + (0.05 + r() * 0.08) + ')'; c2.lineWidth = 0.6 + r() * 1.4;
        c2.beginPath(); c2.moveTo(R.x, gy);
        c2.bezierCurveTo(R.x + R.w * 0.3, gy + (r() - 0.5) * 8, R.x + R.w * 0.7, gy + (r() - 0.5) * 8, R.x + R.w, gy + (r() - 0.5) * 6); c2.stroke();
      }
      c2.restore();
      c2.fillStyle = 'rgba(0,0,0,0.25)'; c2.fillRect(R.x, ct, R.w, 1.5);
      var sh = c2.createLinearGradient(0, ct - 18 * s, 0, ct); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.12)');
      c2.fillStyle = sh; c2.fillRect(R.x, ct - 18 * s, R.w, 18 * s);
    } else if (e === 'estante') {
      var wall = c2.createLinearGradient(0, R.y, 0, R.y + R.h);
      wall.addColorStop(0, '#4A5A52'); wall.addColorStop(1, '#2E3934');
      c2.fillStyle = wall; c2.fillRect(R.x, R.y, R.w, R.h);
      var sp = c2.createRadialGradient(R.x + R.w / 2, R.y + R.h * 0.3, 10, R.x + R.w / 2, R.y + R.h * 0.3, R.w * 0.6);
      sp.addColorStop(0, 'rgba(255,240,215,0.32)'); sp.addColorStop(1, 'rgba(255,240,215,0)');
      c2.fillStyle = sp; c2.fillRect(R.x, R.y, R.w, R.h);
      var st = baseY - 8 * s, sf = baseY + 5 * s, sb = sf + 16 * s;
      var below = c2.createLinearGradient(0, sb, 0, sb + 40 * s); below.addColorStop(0, 'rgba(0,0,0,0.35)'); below.addColorStop(1, 'rgba(0,0,0,0)');
      c2.fillStyle = below; c2.fillRect(R.x, sb, R.w, 40 * s);
      c2.fillStyle = '#C99C6E'; c2.fillRect(R.x, st, R.w, sf - st);
      var fe = c2.createLinearGradient(0, sf, 0, sb); fe.addColorStop(0, '#A97A4E'); fe.addColorStop(1, '#8A6038');
      c2.fillStyle = fe; c2.fillRect(R.x, sf, R.w, sb - sf);
      c2.fillStyle = 'rgba(255,255,255,0.35)'; c2.fillRect(R.x, sf, R.w, 1.2);
    }
  }

  /* ---------- Etiquetas ---------- */
  function shapePath(c2, x, y, w, h, shp, s) {
    c2.beginPath();
    if (shp === 'round') { c2.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); return; }
    var r = Math.min(w, h) * 0.04 + s;
    c2.moveTo(x + r, y); c2.lineTo(x + w - r, y); c2.quadraticCurveTo(x + w, y, x + w, y + r);
    c2.lineTo(x + w, y + h - r); c2.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c2.lineTo(x + r, y + h); c2.quadraticCurveTo(x, y + h, x, y + h - r);
    c2.lineTo(x, y + r); c2.quadraticCurveTo(x, y, x + r, y); c2.closePath();
  }
  function paperFill(c2, x, y, w, h) {
    var p = papel(), bg = fondoColor();
    if (S.papel === 'transparente') return;
    if (S.papel === 'plata' && !bg) { fillMaterial(c2, p.base, 'metal', x, x + w); return; }
    if (S.papel === 'kraft' && !bg) { fillMaterial(c2, p.base, 'kraft', x, x + w); return; }
    c2.fillStyle = bg || p.base; c2.fill();
    if (S.papel === 'kraft') { c2.fillStyle = pattern(c2, 'kraft'); c2.globalAlpha = 0.5; c2.fill(); c2.globalAlpha = 1; }
  }
  function setFont(c2, size, weight, fam) { c2.font = weight + ' ' + Math.max(1, size).toFixed(2) + 'px ' + fam; }
  function fitSize(c2, text, weight, fam, maxW, maxSize) {
    setFont(c2, maxSize, weight, fam);
    var m = c2.measureText(text).width;
    return m > maxW ? maxSize * maxW / m : maxSize;
  }
  function spaced(c2, text, x, y, sp) {
    if ('letterSpacing' in c2) { c2.letterSpacing = sp + 'px'; c2.fillText(text, x, y); c2.letterSpacing = '0px'; return; }
    c2.fillText(text, x, y);
  }
  var SANS = "'Overpass', Arial, sans-serif";
  function brandName() { return ((S.nombre || '').trim() || 'Tu marca'); }
  function inkOn(bg, ink) { return contrast(ink, bg) >= 2 ? ink : (lum(bg) < 0.35 ? '#FFFFFF' : '#231915'); }

  function arcText(c2, text, cx, cy, r, size, bottom) {
    setFont(c2, size, '700', SANS);
    var chars = text.split(''), widths = chars.map(function (ch) { return c2.measureText(ch).width + size * 0.12; });
    var total = widths.reduce(function (a, b) { return a + b; }, 0);
    var ang = total / r, a = (bottom ? Math.PI / 2 + ang / 2 : -Math.PI / 2 - ang / 2);
    c2.save(); c2.textAlign = 'center'; c2.textBaseline = 'middle';
    chars.forEach(function (ch, i) {
      var da = widths[i] / r; a += bottom ? -da / 2 : da / 2;
      c2.save(); c2.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r); c2.rotate(a + (bottom ? -Math.PI / 2 : Math.PI / 2));
      c2.fillText(ch, 0, 0); c2.restore();
      a += bottom ? -da / 2 : da / 2;
    });
    c2.restore();
  }
  function drawLogoIn(c2, bx, by, bw, bh, ink) {
    var src = S.sinFondo ? logo.clean : logo.plain;
    var k = S.logoEscala / 100;
    if (src) {
      var r = Math.min(bw / src.width, bh / src.height) * k;
      var w = src.width * r, h = src.height * r;
      c2.drawImage(src, bx + (bw - w) / 2, by + (bh - h) / 2, w, h);
      return;
    }
    var d = Math.min(bw, bh) * 0.94 * k, cx = bx + bw / 2, cy = by + bh / 2;
    var ini = brandName().charAt(0).toUpperCase() || 'M';
    c2.save(); c2.strokeStyle = ink; c2.fillStyle = ink;
    if (S.marca === 'sello') {
      c2.lineWidth = Math.max(0.8, d * 0.035);
      c2.beginPath(); c2.arc(cx, cy, d / 2, 0, Math.PI * 2); c2.stroke();
      c2.lineWidth = Math.max(0.5, d * 0.015);
      c2.beginPath(); c2.arc(cx, cy, d * 0.31, 0, Math.PI * 2); c2.stroke();
      var ts = d * 0.1, name = brandName().toUpperCase();
      setFont(c2, ts, '700', SANS);
      var maxArc = Math.PI * 0.95 * d * 0.405;
      while (c2.measureText(name).width + name.length * ts * 0.12 > maxArc && ts > 2) { ts *= 0.92; setFont(c2, ts, '700', SANS); }
      arcText(c2, name, cx, cy, d * 0.405, ts, false);
      arcText(c2, 'CAFÉ', cx, cy, d * 0.405, d * 0.085, true);
      c2.beginPath(); c2.arc(cx - d * 0.405, cy, d * 0.018, 0, Math.PI * 2); c2.arc(cx + d * 0.405, cy, d * 0.018, 0, Math.PI * 2); c2.fill();
      c2.textAlign = 'center'; c2.textBaseline = 'middle';
      setFont(c2, d * 0.34, fuente().peso, fuente().css); c2.fillText(ini, cx, cy + d * 0.02);
    } else {
      c2.lineWidth = Math.max(0.8, d * 0.04);
      c2.beginPath(); c2.arc(cx, cy, d / 2, 0, Math.PI * 2); c2.stroke();
      c2.textAlign = 'center'; c2.textBaseline = 'middle';
      setFont(c2, d * 0.5, fuente().peso, fuente().css); c2.fillText(ini, cx, cy + d * 0.03);
    }
    c2.restore();
  }

  function drawFrontLabel(c2, x, y, w, h, s) {
    var shp = S.forma, round = shp === 'round';
    var bgc = labelBase(), ink = textoColor();
    if (S.papel === 'transparente') ink = inkOn(color().base, ink);
    var fam = fuente().css, fw = fuente().peso, nombre = brandName(), lema = (S.lema || '').trim();
    var foot = (cafe().origen + ' · ' + formato().nombre).toUpperCase();

    c2.save();
    if (S.papel !== 'transparente') { c2.shadowColor = 'rgba(0,0,0,0.22)'; c2.shadowBlur = s * 2.2; c2.shadowOffsetY = s * 0.6; }
    shapePath(c2, x, y, w, h, shp, s); paperFill(c2, x, y, w, h);
    c2.restore();
    c2.save();
    shapePath(c2, x, y, w, h, shp, s); paperFill(c2, x, y, w, h);
    c2.clip();

    var ix = x, iy = y, iw = w, ih = h;
    if (round) { var k = 0.72; iw = w * k; ih = h * k; ix = x + (w - iw) / 2; iy = y + (h - ih) / 2; }
    var p = Math.min(iw, ih) * 0.08;
    ix += p; iy += p; iw -= 2 * p; ih -= 2 * p;
    var cx = x + w / 2;
    c2.textAlign = 'center'; c2.textBaseline = 'alphabetic';
    var small = Math.max(s * 2.4, Math.min(ih * 0.085, iw * 0.07));
    var logoArea = hasLogoArea();

    if (S.plantilla === 'bold') {
      var bandH = h * 0.36, bandTop = y + (round ? h * 0.08 : 0);
      c2.fillStyle = ink; c2.fillRect(x, y, w, bandH + (bandTop - y));
      var onBand = inkOn(ink, bgc);
      var ns = fitSize(c2, nombre.toUpperCase(), fw, fam, iw, bandH * 0.56);
      c2.fillStyle = onBand; setFont(c2, ns, fw, fam);
      c2.fillText(nombre.toUpperCase(), cx, bandTop + bandH * 0.5 + ns * 0.36);
      var restTop = bandTop + bandH + p * 0.6, restBot = iy + ih - small * 1.3;
      if (logoArea && restBot - restTop > small * 2) drawLogoIn(c2, ix, restTop, iw, restBot - restTop - small * 0.6, ink);
      else if (lema) { c2.fillStyle = ink; setFont(c2, fitSize(c2, lema, '600', SANS, iw, small * 1.6), '600', SANS); c2.fillText(lema, cx, (restTop + restBot) / 2 + small * 0.5); }
      c2.fillStyle = ink; setFont(c2, fitSize(c2, foot, '700', SANS, iw, small), '700', SANS);
      spaced(c2, foot, cx, iy + ih - small * 0.15, small * 0.08);
    } else {
      var classic = S.plantilla === 'clasica';
      if (classic) {
        c2.strokeStyle = ink; c2.lineWidth = Math.max(0.7, s * 0.5);
        var m1 = Math.min(w, h) * 0.05, m2 = m1 + Math.max(1.2, s * 1.1);
        shapePath(c2, x + m1, y + m1, w - 2 * m1, h - 2 * m1, shp, s); c2.stroke();
        c2.lineWidth = Math.max(0.4, s * 0.25);
        shapePath(c2, x + m2, y + m2, w - 2 * m2, h - 2 * m2, shp, s); c2.stroke();
        ix += p * 0.5; iw -= p; iy += p * 0.6; ih -= p * 1.2;
      }
      c2.fillStyle = ink;
      var nameS = fitSize(c2, nombre, fw, fam, iw, ih * (logoArea ? (classic ? 0.17 : 0.2) : 0.34));
      var lemaS = lema ? fitSize(c2, lema.toUpperCase(), '700', SANS, iw * 0.9, Math.max(nameS * 0.38, small)) : 0;
      var cur = iy;
      if (classic && lema) { setFont(c2, lemaS, '700', SANS); spaced(c2, lema.toUpperCase(), cx, cur + lemaS, lemaS * 0.12); cur += lemaS * 1.8; }
      var textBlock = nameS * 1.15 + (!classic && lema ? lemaS * 1.7 : 0) + small * 1.6;
      var logoH = iy + ih - cur - textBlock;
      if (logoArea && logoH > ih * 0.15) { drawLogoIn(c2, ix, cur, iw, logoH, ink); cur += logoH; }
      else cur += Math.max(0, logoH / 2);
      c2.fillStyle = ink;
      setFont(c2, nameS, fw, fam); c2.fillText(nombre, cx, cur + nameS * 0.95); cur += nameS * 1.15;
      if (!classic && lema) { setFont(c2, lemaS, '600', SANS); spaced(c2, lema.toUpperCase(), cx, cur + lemaS * 1.2, lemaS * 0.12); }
      var fs = fitSize(c2, foot, '700', SANS, iw, small);
      setFont(c2, fs, '700', SANS);
      c2.globalAlpha = 0.85; spaced(c2, foot, cx, iy + ih - fs * 0.2, fs * 0.08); c2.globalAlpha = 1;
    }
    c2.restore();
    if (S.papel !== 'transparente') { c2.save(); shapePath(c2, x, y, w, h, shp, s); c2.strokeStyle = 'rgba(0,0,0,0.12)'; c2.lineWidth = 0.8; c2.stroke(); c2.restore(); }
  }

  function legalLines() {
    var emp = ($('f-empresa') && $('f-empresa').value.trim()) || 'Tu negocio';
    var ciu = ($('f-ciudad') && $('f-ciudad').value.trim()) || 'Madrid';
    return [
      { t: brandName(), b: true, k: 1.5 },
      { t: molienda().denominacion + '.', b: true },
      { t: 'Café 100 % arábica · Origen: ' + cafe().origen + '.' },
      { t: 'Tueste ' + tueste().nombre.toLowerCase() + ' · ' + cafe().notas + '.' },
      { t: 'Peso neto: ' + formato().nombre + '.', b: true },
      { t: 'Consumir preferentemente antes de: ver envase.' },
      { t: 'Lote: ver envase.' },
      { t: 'Conservar en lugar fresco y seco. Cerrar bien tras abrir.' },
      { t: 'Envasado para: ' + emp + ', ' + ciu + '.' },
      { t: 'Tostado en España.' }
    ];
  }
  function drawBackLabel(c2, face, s) {
    var w = Math.min(face.w - 16 * s, 96 * s), x = face.x + (face.w - w) / 2;
    var avail = face.bottom - face.safeTop;
    var h = Math.min(w * 0.8, avail * 0.8), y = face.safeTop + (avail - h) * 0.45;
    var ink = S.papel === 'transparente' ? inkOn(color().base, '#231915') : (contrast(textoColor(), labelBase()) > 2.5 ? textoColor() : inkOn(labelBase(), '#231915'));
    c2.save();
    if (S.papel !== 'transparente') { c2.shadowColor = 'rgba(0,0,0,0.2)'; c2.shadowBlur = s * 2; c2.shadowOffsetY = s * 0.5; }
    shapePath(c2, x, y, w, h, 'rect', s); paperFill(c2, x, y, w, h);
    c2.restore();
    var lines = legalLines(), pad = Math.min(w, h) * 0.08, iw = w - 2 * pad, ih = h - 2 * pad;
    var fsz = ih / 14, rows;
    function wrap(t, size, b) {
      setFont(c2, size, b ? '700' : '400', SANS);
      var words = t.split(' '), out = [], line = '';
      words.forEach(function (wd) { var test = line ? line + ' ' + wd : wd; if (c2.measureText(test).width > iw && line) { out.push(line); line = wd; } else line = test; });
      if (line) out.push(line); return out;
    }
    for (var it = 0; it < 12; it++) {
      rows = [];
      lines.forEach(function (l) { var sz = fsz * (l.k || 1); wrap(l.t, sz, l.b || l.k).forEach(function (r) { rows.push({ t: r, sz: sz, b: l.b || l.k }); }); });
      if (rows.reduce(function (a, r) { return a + r.sz * 1.28; }, 0) <= ih) break;
      fsz *= 0.92;
    }
    c2.save(); c2.fillStyle = ink; c2.textAlign = 'left'; c2.textBaseline = 'alphabetic';
    var cy = y + pad;
    rows.forEach(function (r, i) { setFont(c2, r.sz, r.b ? '700' : '400', i === 0 ? fuente().css : SANS); cy += r.sz * 1.28; c2.fillText(r.t, x + pad, cy - r.sz * 0.28); });
    c2.restore();
    if (S.papel !== 'transparente') { c2.save(); shapePath(c2, x, y, w, h, 'rect', s); c2.strokeStyle = 'rgba(0,0,0,0.12)'; c2.lineWidth = 0.8; c2.stroke(); c2.restore(); }
  }

  /* Bolsa + etiqueta en su sitio */
  function drawBagWithLabel(c2, cx, baseY, s, d, vista, flat) {
    var face = drawBag(c2, cx, baseY, s, d, vista, flat);
    if (vista === 'dorso') { drawBackLabel(c2, face, s); return face; }
    var lw = d.lw * s, lh = d.lh * s;
    var minY = face.safeTop, maxY = face.bottom - lh;
    var y = maxY < minY ? minY : (minY + maxY) / 2 + (d.pos / 100) * (maxY - minY) / 2;
    drawFrontLabel(c2, cx - lw / 2, y, lw, lh, s);
    return face;
  }

  /* Escena: fondo + bolsa en un rectángulo */
  function target() {
    var m = medidas(), l = labelSize();
    return { w: m.ancho, h: m.alto, d: m.fondo, lw: l.w, lh: l.h, pos: S.pos };
  }
  function sceneGeom(R, d, fit) {
    var small = R.h < 420;
    var topRes = fit ? 0 : (small ? 52 : 70), botRes = fit ? 24 : (small ? 22 : 34);
    var mt = MAXT[S.tipo], mh = mt.h, mw = mt.w;
    if (fit) { mh = d.h + (S.tipo === 'fondo-plano' ? d.d * 0.2 : 0) + 10; mw = d.w + (S.tipo === 'fondo-plano' ? d.d * 0.5 : 0) + 30; }
    var s = Math.min((R.h - topRes - botRes) / mh, (R.w * 0.88) / mw);
    return { s: s, baseY: R.y + R.h - botRes };
  }
  function drawScene(c2, R, vista, d, opt) {
    opt = opt || {};
    var g = sceneGeom(R, d, opt.fit);
    if (!opt.noBackdrop) drawBackdrop(c2, R, g.baseY, g.s);
    var cx = R.x + R.w / 2 - (S.tipo === 'fondo-plano' ? (vista === 'dorso' ? -1 : 1) * d.d * g.s * 0.25 : 0);
    return drawBagWithLabel(c2, cx, g.baseY, g.s, d, vista, false);
  }
  function drawGama(c2, R) {
    var n = C.formatos.length, rw = R.w / n;
    var g0 = withState({ formato: C.formatos[n - 1].id }, function () { return sceneGeom({ x: 0, y: R.y, w: rw, h: R.h - 18 }, target(), false); });
    drawBackdrop(c2, R, g0.baseY, g0.s);
    C.formatos.forEach(function (f, i) {
      withState({ formato: f.id }, function () {
        var Ri = { x: R.x + rw * i, y: R.y, w: rw, h: R.h - 18 };
        drawScene(c2, Ri, 'frente', target(), { noBackdrop: true });
        c2.save(); c2.textAlign = 'center'; setFont(c2, 13, '700', SANS);
        c2.fillStyle = S.escena === 'estante' ? '#F1ECE6' : '#5A524D';
        c2.fillText(f.nombre, Ri.x + rw / 2, R.y + R.h - 8); c2.restore();
      });
    });
  }

  function resize() {
    var r = canvas.parentNode.getBoundingClientRect();
    DPR = Math.min(window.devicePixelRatio || 1, 2.5);
    CW = Math.max(1, r.width); CH = Math.max(1, r.height);
    canvas.width = Math.round(CW * DPR); canvas.height = Math.round(CH * DPR);
    if (PATC) PATC = new WeakMap();
    paint();
    if (S.vista === '3d') T3.resize();
  }
  var disp = null;
  function paint() {
    if (!disp) disp = target();
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, CW, CH);
    if (S.vista === 'gama') drawGama(ctx, { x: 0, y: 0, w: CW, h: CH });
    else if (S.vista !== '3d') drawScene(ctx, { x: 0, y: 0, w: CW, h: CH }, S.vista, disp);
  }
  var anim = null;
  function render() {
    var to = target();
    if (S.vista === '3d') T3.queue();
    if (!disp || S.vista === 'gama' || matchMedia('(prefers-reduced-motion: reduce)').matches) { disp = to; paint(); updateInfo(); return; }
    var from = Object.assign({}, disp), t0 = performance.now(), dur = 420;
    if (anim) cancelAnimationFrame(anim);
    (function frame(now) {
      var k = clamp((now - t0) / dur, 0, 1), e = 1 - Math.pow(1 - k, 3);
      Object.keys(to).forEach(function (key) { disp[key] = from[key] + (to[key] - from[key]) * e; });
      paint();
      if (k < 1) anim = requestAnimationFrame(frame); else anim = null;
    })(t0);
    updateInfo();
  }

  /* ---------- Exportar imagen ---------- */
  function studioBg(c2, W, H) {
    var g = c2.createRadialGradient(W / 2, H * 0.3, 10, W / 2, H * 0.4, Math.max(W, H) * 0.7);
    g.addColorStop(0, '#F4F3EF'); g.addColorStop(1, '#D9D8D1');
    c2.fillStyle = g; c2.fillRect(0, 0, W, H);
  }
  function exportCanvas(W, H) {
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d');
    studioBg(x, W, H);
    var d = target(), top = H * 0.14, foot = H * 0.12;
    drawScene(x, { x: 0, y: top, w: W / 2, h: H - top - foot }, 'frente', d, { fit: true, noBackdrop: true });
    drawScene(x, { x: W / 2, y: top, w: W / 2, h: H - top - foot }, 'dorso', d, { fit: true, noBackdrop: true });
    x.fillStyle = '#231915'; x.textAlign = 'left';
    setFont(x, H * 0.045, fuente().peso, fuente().css); x.fillText(brandName(), W * 0.04, H * 0.075);
    x.textAlign = 'right'; setFont(x, H * 0.022, '700', SANS);
    x.fillStyle = '#A3132B'; x.fillText('MADRID SPECIALTY COFFEE · CREA TU MARCA', W * 0.96, H * 0.07);
    x.textAlign = 'center'; x.fillStyle = '#5A524D'; setFont(x, H * 0.022, '600', SANS);
    x.fillText('Frente', W * 0.25, H - foot * 0.55); x.fillText('Dorso', W * 0.75, H - foot * 0.55);
    setFont(x, H * 0.019, '400', SANS);
    x.fillText(shortSummary() + ' · Vista previa orientativa', W / 2, H - foot * 0.18);
    return c;
  }

  /* =========================================================
     LOGO Y COLORES DE MARCA
     ========================================================= */
  function processLogo(img) {
    var max = 1400, r = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    var w = Math.max(1, Math.round(img.naturalWidth * r)), h = Math.max(1, Math.round(img.naturalHeight * r));
    var a = document.createElement('canvas'); a.width = w; a.height = h;
    var ax = a.getContext('2d'); ax.drawImage(img, 0, 0, w, h);
    var data = ax.getImageData(0, 0, w, h);
    var b = document.createElement('canvas'); b.width = w; b.height = h;
    var bx = b.getContext('2d'), bd = bx.createImageData(w, h), p = data.data, q = bd.data;
    for (var i = 0; i < p.length; i += 4) {
      var m = Math.min(p[i], p[i + 1], p[i + 2]), al = p[i + 3];
      if (m > 238) al = 0; else if (m > 205) al = al * (238 - m) / 33;
      q[i] = p[i]; q[i + 1] = p[i + 1]; q[i + 2] = p[i + 2]; q[i + 3] = al;
    }
    bx.putImageData(bd, 0, 0);
    logo.plain = trim(a, data, false);
    logo.clean = trim(b, bd, true);
    logo.palette = extractPalette(logo.clean);
  }
  function trim(c, data, alphaOnly) {
    var w = c.width, h = c.height, d = data.data, x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var i = (y * w + x) * 4;
      var on = d[i + 3] > 16 && (alphaOnly || Math.min(d[i], d[i + 1], d[i + 2]) < 245);
      if (on) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (x1 < 0) return c;
    var pad = 2; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
    var o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
    o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
    return o;
  }
  /* Colores principales del logo (sin blancos) */
  function extractPalette(src) {
    var n = 64, c = document.createElement('canvas'); c.width = n; c.height = n;
    var x = c.getContext('2d'); x.drawImage(src, 0, 0, n, n);
    var d = x.getImageData(0, 0, n, n).data, bins = {};
    for (var i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 160) continue;
      var r = d[i], g = d[i + 1], b = d[i + 2];
      if (Math.min(r, g, b) > 228) continue;
      var key = (r >> 4) + '-' + (g >> 4) + '-' + (b >> 4);
      var e = bins[key] || (bins[key] = { n: 0, r: 0, g: 0, b: 0 });
      e.n++; e.r += r; e.g += g; e.b += b;
    }
    var list = Object.keys(bins).map(function (k) { var e = bins[k]; return { n: e.n, c: [e.r / e.n, e.g / e.n, e.b / e.n] }; })
      .sort(function (a, b) { return b.n - a.n; });
    var out = [];
    list.forEach(function (it) {
      if (out.length >= 3) return;
      var far = out.every(function (o) { var dr = o.c[0] - it.c[0], dg = o.c[1] - it.c[1], db = o.c[2] - it.c[2]; return Math.sqrt(dr * dr + dg * dg + db * db) > 70; });
      if (far && it.n > 4) out.push(it);
    });
    return out.length ? out.map(function (o) { return rgbHex(o.c); }) : ['#231915'];
  }
  function brandColors() {
    if (logo.palette && logo.palette.length) return logo.palette;
    var h = hashStr(brandName().toLowerCase()), p = C.paletasSinLogo;
    var a = p[h % p.length], b = p[(h >>> 5) % p.length];
    return b === a ? [a, p[(h % p.length + 2) % p.length]] : [a, b];
  }
  function loadLogo(file) {
    var err = $('o-logo-error'); err.hidden = true;
    if (!file) return;
    if (C.logo.tiposPermitidos.indexOf(file.type) < 0) { err.textContent = 'Formato no válido. Sube un PNG, JPG o WebP.'; err.hidden = false; return; }
    if (file.size > C.logo.maxMB * 1024 * 1024) { err.textContent = 'El archivo pesa más de ' + C.logo.maxMB + ' MB. Prueba con uno más ligero.'; err.hidden = false; return; }
    var url = URL.createObjectURL(file), img = new Image();
    img.onload = function () {
      try {
        processLogo(img);
        logo.file = file; logo.img = img;
        var c = logo.plain.getContext('2d').getImageData(0, 0, 1, 1).data;
        if (c[3] > 200 && Math.min(c[0], c[1], c[2]) > 238) { S.sinFondo = true; $('o-fondo-blanco').checked = true; }
        $('o-logo-nombre').textContent = file.name;
        var th = $('o-logo-thumb'); th.innerHTML = '';
        var im = new Image(); im.src = logo.clean.toDataURL('image/png'); im.alt = ''; th.appendChild(im);
        $('o-paleta').innerHTML = logo.palette.map(function (h) { return '<i style="background:' + h + '" title="' + h + '"></i>'; }).join('');
        $('o-logo-ok').hidden = false; $('o-drop').hidden = true;
        $('o-estilo-wrap').hidden = true;
        track('configurador_logo', { tipo: file.type });
        refreshBrandSwatches();
        makeProposals(true);
      } catch (e) { err.textContent = 'No hemos podido leer la imagen. Prueba con otro archivo.'; err.hidden = false; }
      URL.revokeObjectURL(url);
    };
    img.onerror = function () { err.textContent = 'No hemos podido leer la imagen. Prueba con otro archivo.'; err.hidden = false; URL.revokeObjectURL(url); };
    img.src = url;
  }

  /* =========================================================
     DISEÑO AUTOMÁTICO
     ========================================================= */
  function bestInk(bg, prefs) {
    for (var i = 0; i < prefs.length; i++) if (contrast(prefs[i], bg) >= 3) return prefs[i];
    return lum(bg) < 0.35 ? '#FFFFFF' : '#231915';
  }
  function normColor(list, v) {
    if (!isHex(v)) return v;
    for (var i = 0; i < list.length; i++) if (list[i].valor && list[i].valor.toUpperCase() === v.toUpperCase()) return list[i].id;
    return v.toUpperCase();
  }
  function colorOk(tipoId, colorId) { return find(C.colores, colorId).tipos.indexOf(tipoId) > -1; }
  /* La etiqueta debe caber en la bolsa: si no, la medida más grande que quepa */
  function fitMedida(p) {
    var tp = find(C.tipos, p.tipo), m = tp.medidas[S.formato], f = find(C.etiquetas.formas, p.forma);
    var ok = f.medidas.filter(function (md) { return md[0] <= m.ancho - 10 && md[1] <= m.alto * 0.6; });
    var cur = p.medida.split('x').map(Number);
    var fits = ok.some(function (md) { return md[0] === cur[0] && md[1] === cur[1]; });
    var md = fits ? cur : (ok.length ? ok.reduce(function (a, b) { return a[0] * a[1] >= b[0] * b[1] ? a : b; }) : f.medidas[f.medidas.length - 1]);
    p.medida = md[0] + 'x' + md[1]; p.ancho = md[0]; p.alto = md[1];
    return p;
  }
  function finish(p) {
    if (!colorOk(p.tipo, p.color)) p.color = 'kraft';
    var bgv = p.papel === 'transparente' ? null : (isHex(p.fondo) ? p.fondo : find(C.coloresFondo, p.fondo).valor);
    var bg = bgv || find(C.etiquetas.papeles, p.papel).base || find(C.colores, p.color).base;
    if (!p.texto) p.texto = bestInk(bg, p.prefInk || ['#231915']);
    p.fondo = normColor(C.coloresFondo, p.fondo); p.texto = normColor(C.coloresTexto, p.texto);
    delete p.prefInk;
    return fitMedida(p);
  }
  function baseProposals() {
    var cols = brandColors(), p1 = cols[0], p2 = cols[1] || shade(p1, -0.35);
    var withLogo = !!logo.plain;
    var accent = lum(p1) > 0.6 ? (cols[1] || '#231915') : p1;
    return [
      { nombreProp: 'Natural', tipo: 'doypack', color: 'kraft', papel: 'blanco', fondo: 'papel', plantilla: 'minimal', fuente: 'serif', forma: 'rect', medida: '100x60', marca: 'monograma', prefInk: [accent, '#231915'] },
      { nombreProp: 'Elegante', tipo: 'fondo-plano', color: 'negro', papel: 'blanco', fondo: 'crema', plantilla: 'clasica', fuente: 'elegante', forma: 'rect', medida: '80x50', marca: 'sello', prefInk: [accent, '#231915'] },
      { nombreProp: 'Tu color', tipo: 'doypack', color: 'blanco', papel: 'blanco', fondo: 'papel', plantilla: 'bold', fuente: 'sans', forma: 'rect', medida: '100x60', marca: 'nombre', prefInk: [accent, p2, '#231915'] },
      withLogo
        ? { nombreProp: 'Artesana', tipo: 'fuelle', color: 'kraft-blanco', papel: 'kraft', fondo: 'papel', plantilla: 'clasica', fuente: 'manuscrita', forma: 'round', medida: '70x70', marca: 'sello', prefInk: ['#231915'] }
        : { nombreProp: 'Atrevida', tipo: 'fuelle', color: lum(accent) < 0.05 ? 'kraft' : 'negro', papel: 'blanco', fondo: accent, plantilla: 'minimal', fuente: 'manuscrita', forma: 'round', medida: '70x70', marca: 'sello', prefInk: ['#FFFFFF', '#231915'] }
    ].map(finish);
  }
  function randomProposals(seed) {
    var r = rnd(seed), cols = brandColors(), names = ['Propuesta A', 'Propuesta B', 'Propuesta C', 'Propuesta D'];
    return names.map(function (nm) {
      var t = pick(r, C.tipos).id;
      var colores = C.colores.filter(function (c) { return c.tipos.indexOf(t) > -1; });
      var fondos = ['papel', 'crema'].concat(logo.plain ? [] : cols);
      var p = {
        nombreProp: nm, tipo: t, color: pick(r, colores).id,
        papel: pick(r, ['blanco', 'blanco', 'kraft', 'plata']), fondo: pick(r, fondos),
        plantilla: pick(r, C.plantillas).id, fuente: pick(r, C.fuentes).id,
        forma: pick(r, C.etiquetas.formas).id, marca: pick(r, C.estilosMarca).id,
        prefInk: cols.concat(['#231915', '#FFFFFF'])
      };
      p.medida = (function () { var f = find(C.etiquetas.formas, p.forma); var md = pick(r, f.medidas); return md[0] + 'x' + md[1]; })();
      return finish(p);
    });
  }
  var proposals = [], applied = -1, propSeed = 1;
  function renderThumb(p) {
    var W = 200, H = 250, k = 2, c = document.createElement('canvas'); c.width = W * k; c.height = H * k;
    var x = c.getContext('2d'); x.scale(k, k);
    withState(Object.assign({}, p, { escena: 'estudio' }), function () {
      studioBg(x, W, H);
      drawScene(x, { x: 0, y: 6, w: W, h: H - 6 }, 'frente', target(), { fit: true });
    });
    return c;
  }
  function makeProposals(autoApply, random) {
    proposals = random ? randomProposals(propSeed++ * 7919) : baseProposals();
    applied = -1;
    var box = $('o-propuestas');
    box.innerHTML = '';
    proposals.forEach(function (p, i) {
      var b = el('button', { type: 'button', class: 'cfg-prop', 'data-prop': i, 'aria-pressed': 'false' });
      var cv = renderThumb(p); cv.setAttribute('aria-hidden', 'true');
      b.appendChild(cv);
      b.appendChild(el('span', null, esc(p.nombreProp)));
      box.appendChild(b);
    });
    if (autoApply && !designTouched) applyProposal(0, true);
  }
  var propTimer;
  function refreshProposalsSoon() { clearTimeout(propTimer); propTimer = setTimeout(function () { var a = applied; makeProposals(false, false); if (a > -1) markApplied(a); }, 450); }
  function markApplied(i) {
    applied = i;
    document.querySelectorAll('.cfg-prop').forEach(function (b) { b.setAttribute('aria-pressed', +b.getAttribute('data-prop') === i ? 'true' : 'false'); });
  }
  function applyProposal(i, silent) {
    var p = proposals[i]; if (!p) return;
    Object.keys(p).forEach(function (k) { if (k !== 'nombreProp') S[k] = p[k]; });
    refreshBrandSwatches();
    syncUI(); render(); markApplied(i);
    designTouched = false;
    if (!silent) toast('Diseño «' + p.nombreProp + '» aplicado. Puedes ajustarlo en los pasos siguientes.');
    track('configurador_propuesta', { propuesta: p.nombreProp });
  }

  /* Ideas de frase: propias o con IA (si está activado) */
  function buildLemas(list) {
    var box = $('o-lemas');
    box.innerHTML = list.map(function (l) { return '<button type="button" class="cfg-chip" data-lema="' + esc(l) + '">' + esc(l) + '</button>'; }).join('') +
      (C.ia && C.ia.activo ? '<button type="button" class="cfg-chip cfg-chip--ia" id="o-ia">Más ideas con IA</button>' : '');
  }
  function askAI() {
    var b = $('o-ia'); if (!b) return;
    b.disabled = true; b.textContent = 'Pensando…';
    var negocio = $('f-tipo') ? $('f-tipo').value : '';
    fetch(C.ia.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nombre: brandName(), negocio: negocio, cafe: cafe().nombre + ' (' + cafe().notas + ')' }) })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) {
        var l = (j && j.lemas || []).filter(function (x) { return typeof x === 'string' && x.length <= 36; }).slice(0, 6);
        if (!l.length) throw new Error('vacío');
        buildLemas(l.concat(C.lemas.slice(0, 2))); track('configurador_ia');
      })
      .catch(function () { toast('Las ideas con IA no están disponibles ahora.'); b.disabled = false; b.textContent = 'Más ideas con IA'; });
  }

  /* =========================================================
     VISTA 3D (Three.js, carga diferida)
     ========================================================= */
  var c3 = $('cfg-3d');
  var T3 = {
    ready: false, loading: false, R: null, scene: null, cam: null, group: null, shadow: null,
    rotY: -0.45, rotX: 0.05, auto: true, drag: null, raf: 0, t0: 0, timer: 0, built: '',
    supported: (function () { try { var c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl'))); } catch (e) { return false; } })(),
    load: function (cb) {
      if (window.THREE) return cb();
      if (T3.loading) return;
      T3.loading = true;
      var sc = document.createElement('script'); sc.src = SCRIPT_BASE + 'vendor/three.min.js'; sc.async = true;
      sc.onload = function () { T3.loading = false; cb(); };
      sc.onerror = function () { T3.loading = false; toast('No se ha podido cargar la vista 3D.'); $('cfg-btn-3d').hidden = true; setVista('frente'); };
      document.head.appendChild(sc);
    },
    init: function () {
      var THREE = window.THREE;
      T3.R = new THREE.WebGLRenderer({ canvas: c3, antialias: true, alpha: true });
      T3.R.outputEncoding = THREE.sRGBEncoding;
      T3.R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      T3.scene = new THREE.Scene();
      T3.cam = new THREE.PerspectiveCamera(26, 1, 0.05, 50);
      T3.scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a6a, 0.75));
      var key = new THREE.DirectionalLight(0xffffff, 0.75); key.position.set(2.5, 4, 5); T3.scene.add(key);
      var rim = new THREE.DirectionalLight(0xfff2e0, 0.35); rim.position.set(-4, 2, -3); T3.scene.add(rim);
      var sc = document.createElement('canvas'); sc.width = sc.height = 256;
      var sx = sc.getContext('2d'), sg = sx.createRadialGradient(128, 128, 0, 128, 128, 128);
      sg.addColorStop(0, 'rgba(35,25,21,0.45)'); sg.addColorStop(1, 'rgba(35,25,21,0)'); sx.fillStyle = sg; sx.fillRect(0, 0, 256, 256);
      T3.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
      T3.shadow.rotation.x = -Math.PI / 2; T3.scene.add(T3.shadow);
      T3.group = new THREE.Group(); T3.scene.add(T3.group);
      c3.addEventListener('pointerdown', function (e) { T3.drag = { x: e.clientX, y: e.clientY, ry: T3.rotY, rx: T3.rotX }; T3.auto = false; $('cfg-3d-hint').hidden = true; try { c3.setPointerCapture(e.pointerId); } catch (x) {} });
      c3.addEventListener('pointermove', function (e) { if (!T3.drag) return; T3.rotY = T3.drag.ry + (e.clientX - T3.drag.x) * 0.012; T3.rotX = clamp(T3.drag.rx + (e.clientY - T3.drag.y) * 0.004, -0.25, 0.45); });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { c3.addEventListener(ev, function () { T3.drag = null; }); });
      T3.ready = true;
    },
    faceCanvas: function (vista, d) {
      var k = 4, w = Math.round(d.w * k), h = Math.round(d.h * k);
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      var x = c.getContext('2d');
      drawBagWithLabel(x, w / 2, h, k, d, vista, true);
      return c;
    },
    sideCanvas: function (d) {
      var k = 4, w = Math.max(8, Math.round(d.d * k)), h = Math.round(d.h * k), col = color();
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      var x = c.getContext('2d'); x.beginPath(); x.rect(0, 0, w, h);
      fillMaterial(x, col.base, col.textura, 0, w);
      x.fillStyle = 'rgba(0,0,0,0.10)'; x.fillRect(0, 0, w, h);
      x.strokeStyle = 'rgba(0,0,0,0.18)'; x.lineWidth = 2; x.beginPath(); x.moveTo(w / 2, 11 * k); x.lineTo(w / 2, h); x.stroke();
      crimp(x, 0, w, 0, 11 * k, k, lum(col.base) < 0.18);
      return c;
    },
    tex: function (cv) {
      var THREE = window.THREE, t = new THREE.CanvasTexture(cv);
      t.encoding = THREE.sRGBEncoding; t.anisotropy = T3.R.capabilities.getMaxAnisotropy();
      return t;
    },
    mat: function (map, transparent) {
      var THREE = window.THREE, metal = color().textura === 'metal';
      return new THREE.MeshStandardMaterial({ map: map, roughness: metal ? 0.42 : 0.88, metalness: metal ? 0.18 : 0, transparent: !!transparent, alphaTest: transparent ? 0.5 : 0, side: THREE.FrontSide });
    },
    clear: function () {
      var g = T3.group;
      while (g.children.length) {
        var m = g.children.pop();
        if (m.geometry) m.geometry.dispose();
        (Array.isArray(m.material) ? m.material : [m.material]).forEach(function (mt) { if (mt) { if (mt.map) mt.map.dispose(); mt.dispose(); } });
      }
    },
    build: function () {
      var THREE = window.THREE, d = target(), U = 1 / 100;
      T3.clear();
      var w = d.w * U, h = d.h * U, D = d.d * U;
      var front = T3.tex(T3.faceCanvas('frente', d)), back = T3.tex(T3.faceCanvas('dorso', d));
      if (S.tipo === 'doypack') {
        var seal = 11 / d.h;
        var bulge = function (x, y) {
          var u = 2 * x / w, v = (y + h / 2) / h;
          var ex = Math.pow(Math.max(0, 1 - u * u), 0.45);
          var t = clamp((1 - seal - v) / 0.3, 0, 1), ey = t * t * (3 - 2 * t);
          return (D / 2) * ex * ey * (0.5 + 0.5 * (1 - v));
        };
        var mk = function (sign, map) {
          var g = new THREE.PlaneGeometry(w, h, 40, 60);
          if (sign < 0) g.rotateY(Math.PI);
          var p = g.attributes.position;
          for (var i = 0; i < p.count; i++) p.setZ(i, sign * bulge(p.getX(i), p.getY(i)));
          g.computeVertexNormals();
          return new THREE.Mesh(g, T3.mat(map, true));
        };
        T3.group.add(mk(1, front)); T3.group.add(mk(-1, back));
        var shp = new THREE.Shape(), N = 40, i2, xx;
        for (i2 = 0; i2 <= N; i2++) { xx = -w / 2 + w * i2 / N; var z1 = bulge(xx, -h / 2); if (i2 === 0) shp.moveTo(xx, z1); else shp.lineTo(xx, z1); }
        for (i2 = N; i2 >= 0; i2--) { xx = -w / 2 + w * i2 / N; shp.lineTo(xx, -bulge(xx, -h / 2)); }
        var cap = new THREE.Mesh(new THREE.ShapeGeometry(shp), new THREE.MeshStandardMaterial({ color: new THREE.Color(shade(color().base, -0.15)).convertSRGBToLinear(), roughness: 0.9, side: THREE.DoubleSide }));
        cap.rotation.x = Math.PI / 2; cap.position.y = -h / 2; T3.group.add(cap);
      } else {
        var side = T3.tex(T3.sideCanvas(d));
        var plain = new THREE.MeshStandardMaterial({ color: new THREE.Color(shade(color().base, -0.08)).convertSRGBToLinear(), roughness: 0.9 });
        var box = new THREE.Mesh(new THREE.BoxGeometry(w, h, D), [T3.mat(side), T3.mat(side.clone()), plain, plain, T3.mat(front), T3.mat(back)]);
        box.material[1].map.needsUpdate = true;
        T3.group.add(box);
      }
      T3.shadow.scale.set(w * 2.1, (S.tipo === 'doypack' ? D * 1.4 : D) * 2.4 + w * 0.4, 1);
      T3.shadow.position.y = -h / 2 + 0.001;
      T3.fit(h, w);
    },
    fit: function (h, w) {
      var r = c3.parentNode.getBoundingClientRect(), asp = Math.max(0.3, r.width / Math.max(1, r.height));
      var fov = T3.cam.fov * Math.PI / 180, need = Math.max(h * 1.5, (w * 1.8) / asp);
      var dist = need / (2 * Math.tan(fov / 2));
      T3.cam.position.set(0, h * 0.12, dist); T3.cam.lookAt(0, h * 0.06, 0);
    },
    resize: function () {
      if (!T3.ready) return;
      var r = c3.parentNode.getBoundingClientRect();
      T3.R.setSize(Math.max(1, r.width), Math.max(1, r.height), false);
      T3.cam.aspect = Math.max(1, r.width) / Math.max(1, r.height); T3.cam.updateProjectionMatrix();
      var d = target(); T3.fit(d.h / 100, d.w / 100);
    },
    loop: function (now) {
      if (S.vista !== '3d') { T3.raf = 0; return; }
      if (T3.auto) T3.rotY = -0.45 + Math.sin((now - T3.t0) * 0.0007) * 0.75;
      T3.group.rotation.y = T3.rotY; T3.group.rotation.x = T3.rotX;
      T3.shadow.rotation.z = -T3.rotY;
      T3.R.render(T3.scene, T3.cam);
      T3.raf = requestAnimationFrame(T3.loop);
    },
    start: function () {
      T3.load(function () {
        if (!T3.ready) T3.init();
        T3.resize(); T3.build(); T3.t0 = performance.now(); T3.auto = true;
        $('cfg-3d-hint').hidden = false;
        if (!T3.raf) T3.raf = requestAnimationFrame(T3.loop);
        track('configurador_3d');
      });
    },
    queue: function () { if (!T3.ready) return; clearTimeout(T3.timer); T3.timer = setTimeout(T3.build, 140); }
  };

  /* =========================================================
     INTERFAZ
     ========================================================= */
  var ICONS = {
    doypack: '<svg viewBox="0 0 56 56" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 8h24c1 14 1 28-1 38-1 3-3 4-6 4H23c-3 0-5-1-6-4-2-10-2-24-1-38z"/><path d="M16 13h24" opacity=".5"/><circle cx="28" cy="22" r="3"/></svg>',
    'fondo-plano': '<svg viewBox="0 0 56 56" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 9h20v41H14z"/><path d="M34 9l8-3v41l-8 3" opacity=".6"/><path d="M14 14h20" opacity=".5"/><circle cx="24" cy="22" r="3"/></svg>',
    fuelle: '<svg viewBox="0 0 56 56" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 15h18v35H19z"/><path d="M18 8h20l1 7H17z"/><path d="M13 11h30" stroke-width="3"/><path d="M22 18v29M34 18v29" opacity=".4"/></svg>'
  };
  function radio(name, value, checked, disabled) {
    return '<input type="radio" name="' + name + '" value="' + esc(value) + '"' + (checked ? ' checked' : '') + (disabled ? ' disabled' : '') + '>';
  }
  function pills(id, name, list, label) {
    $(id).insertAdjacentHTML('beforeend', list.map(function (o) { return '<label class="cfg-pill">' + radio(name, o.id, S[name] === o.id) + '<span' + (o.css ? ' style="font-family:' + esc(o.css) + '"' : '') + '>' + esc(label ? label(o) : o.nombre) + '</span></label>'; }).join(''));
  }
  function build() {
    $('o-tipo').insertAdjacentHTML('beforeend', C.tipos.map(function (t) {
      return '<label class="cfg-card">' + radio('tipo', t.id, S.tipo === t.id) + '<span class="cfg-card-ico" aria-hidden="true">' + (ICONS[t.id] || '') + '</span><span class="cfg-card-txt"><strong>' + esc(t.nombre) + '</strong><span>' + esc(t.descripcion) + '</span></span></label>';
    }).join(''));
    buildExtras();
    pills('o-formato', 'formato', C.formatos);
    $('o-color').insertAdjacentHTML('beforeend', C.colores.map(function (c) {
      var bg = c.textura === 'metal' ? 'linear-gradient(135deg,' + shade(c.base, -0.25) + ',' + shade(c.base, 0.4) + ',' + shade(c.base, -0.15) + ')' : c.base;
      return '<label class="cfg-swatch">' + radio('color', c.id, S.color === c.id) + '<i style="background:' + bg + '"></i>' + esc(c.nombre) + '</label>';
    }).join(''));
    pills('o-forma', 'forma', C.etiquetas.formas);
    buildMedidas();
    pills('o-papel', 'papel', C.etiquetas.papeles);
    pills('o-estilo', 'marca', C.estilosMarca);
    $('o-plantilla').insertAdjacentHTML('beforeend', C.plantillas.map(function (p) { return '<label class="cfg-card">' + radio('plantilla', p.id, S.plantilla === p.id) + '<span class="cfg-card-txt"><strong>' + esc(p.nombre) + '</strong><span>' + esc(p.descripcion) + '</span></span></label>'; }).join(''));
    pills('o-fuente', 'fuente', C.fuentes);
    refreshBrandSwatches();
    $('o-cafe').insertAdjacentHTML('beforeend', C.cafes.map(function (c) { return '<label class="cfg-row">' + radio('cafe', c.id, S.cafe === c.id) + '<span><strong>' + esc(c.nombre) + '</strong><br><span>' + esc(c.notas) + '</span></span><em>' + esc(c.origen) + '</em></label>'; }).join(''));
    pills('o-tueste', 'tueste', C.tuestes);
    pills('o-molienda', 'molienda', C.moliendas);
    $('o-cantidades').innerHTML = C.formatos.map(function (f) {
      return '<div class="cfg-qty-row" data-f="' + f.id + '"><div><strong>' + esc(f.nombre) + '</strong><small>Mínimo ' + C.pedidoMinimo[f.id] + ' bolsas</small></div>' +
        '<div class="cfg-stepper"><button type="button" data-q="-" aria-label="Menos bolsas de ' + esc(f.nombre) + '">−</button>' +
        '<input type="number" min="0" step="10" inputmode="numeric" value="' + (S.cant[f.id] || 0) + '" aria-label="Bolsas de ' + esc(f.nombre) + '">' +
        '<button type="button" data-q="+" aria-label="Más bolsas de ' + esc(f.nombre) + '">+</button></div></div>';
    }).join('');
    pills('o-frecuencia', 'frecuencia', C.frecuencias);
    C.tiposNegocio.forEach(function (t) { $('f-tipo').appendChild(el('option', { value: t }, esc(t))); });
    C.plazos.forEach(function (t) { $('f-plazo').appendChild(el('option', { value: t }, esc(t))); });
    $('cfg-escenas').innerHTML = C.escenas.map(function (e) { return '<button type="button" class="cfg-scene" data-escena="' + e.id + '" aria-pressed="' + (S.escena === e.id) + '">' + esc(e.nombre) + '</button>'; }).join('');
    var tb = document.querySelector('#tabla-minimos tbody');
    if (tb) C.formatos.forEach(function (f) { var n = C.pedidoMinimo[f.id]; tb.insertAdjacentHTML('beforeend', '<tr><th>' + esc(f.nombre) + '</th><td>' + n + ' bolsas</td><td>' + fmtKg(n * f.kg) + ' de café</td></tr>'); });
    var names = ['Marca', 'Bolsa', 'Formato', 'Color', 'Etiqueta', 'Diseño', 'Café', 'Cantidad', 'Enviar'];
    $('cfg-stepnav').innerHTML = names.map(function (n, i) { return '<li><button type="button" data-go="' + (i + 1) + '"><span class="n">' + (i + 1) + '</span>' + n + '</button></li>'; }).join('');
    buildLemas(C.lemas);
    if (!T3.supported) $('cfg-btn-3d').hidden = true;
    $('o-nombre').value = S.nombre; $('o-lema').value = S.lema; $('o-logo-escala').value = S.logoEscala; $('o-fondo-blanco').checked = S.sinFondo; $('o-posicion').value = S.pos;
  }
  /* Muestras de fondo y texto: fijas + colores de la marca */
  function refreshBrandSwatches() {
    var cols = brandColors(), extraF = [], extraT = [];
    cols.concat(isHex(S.fondo) ? [S.fondo] : []).forEach(function (h) { h = h.toUpperCase(); if (normColor(C.coloresFondo, h) === h && extraF.indexOf(h) < 0) extraF.push(h); });
    cols.concat(isHex(S.texto) ? [S.texto] : []).forEach(function (h) { h = h.toUpperCase(); if (normColor(C.coloresTexto, h) === h && extraT.indexOf(h) < 0) extraT.push(h); });
    function sw(name, v, bg, label) { return '<label class="cfg-swatch' + (isHex(v) ? ' is-brand' : '') + '">' + radio(name, v, String(S[name]).toUpperCase() === String(v).toUpperCase()) + '<i style="background:' + bg + '"></i>' + esc(label) + '</label>'; }
    $('o-fondo').innerHTML = '<legend class="sr">Fondo de la etiqueta</legend>' +
      C.coloresFondo.map(function (c) { return sw('fondo', c.id, c.valor || 'repeating-linear-gradient(45deg,#fff 0 6px,#e9e5de 6px 12px)', c.nombre); }).join('') +
      extraF.map(function (h) { return sw('fondo', h, h, 'Tu marca'); }).join('');
    $('o-texto').innerHTML = '<legend class="sr">Color del texto</legend>' +
      C.coloresTexto.map(function (c) { return sw('texto', c.id, c.valor, c.nombre); }).join('') +
      extraT.map(function (h) { return sw('texto', h, h, 'Tu marca'); }).join('');
    syncAvailability();
  }
  function buildExtras() {
    $('o-extras').innerHTML = tipo().extras.map(function (k) {
      var e = C.extras[k];
      return '<label class="cfg-check"><input type="checkbox" data-extra="' + k + '"' + (S[k] ? ' checked' : '') + '><span>' + esc(e.nombre) + '<small>' + esc(e.ayuda) + '</small></span></label>';
    }).join('');
  }
  function buildMedidas() {
    var f = forma(), h = '', match = false;
    f.medidas.forEach(function (m) {
      var id = m[0] + 'x' + m[1], lab = S.forma === 'round' ? 'Ø ' + m[0] : m[0] + ' × ' + m[1];
      if (S.medida === id) match = true;
      h += '<label class="cfg-pill">' + radio('medida', id, S.medida === id) + '<span>' + lab + '</span></label>';
    });
    if (!match && S.medida !== 'custom') { S.medida = f.medidas[0][0] + 'x' + f.medidas[0][1]; S.ancho = f.medidas[0][0]; S.alto = f.medidas[0][1]; h = h.replace('value="' + S.medida + '"', 'value="' + S.medida + '" checked'); }
    h += '<label class="cfg-pill">' + radio('medida', 'custom', S.medida === 'custom') + '<span>A medida</span></label>';
    $('o-medida').innerHTML = '<legend class="sr">Medida de la etiqueta</legend>' + h;
    $('o-medida-custom').hidden = S.medida !== 'custom';
    $('o-ancho').value = S.ancho; $('o-alto').value = S.alto;
    $('o-alto').parentNode.hidden = S.forma === 'round';
    $('o-ancho').parentNode.firstChild.textContent = S.forma === 'round' ? 'Diámetro ' : 'Ancho ';
  }
  function syncAvailability() {
    var t = tipo();
    document.querySelectorAll('#o-color input').forEach(function (i) { i.disabled = !colorOk(t.id, i.value); });
    if (!colorOk(t.id, S.color)) {
      var first = C.colores.filter(function (c) { return c.tipos.indexOf(t.id) > -1; })[0];
      toast(color().nombre + ' no está disponible en ' + t.nombre + '. Cambiado a ' + first.nombre + '.');
      S.color = first.id; setRadio('color', S.color);
    }
    var noDisp = C.colores.filter(function (c) { return c.tipos.indexOf(t.id) < 0; }).map(function (c) { return c.nombre; });
    $('o-color-nota').textContent = noDisp.length ? 'En ' + t.nombre + ' no disponible: ' + noDisp.join(', ') + '.' : '';
    var m = medidas();
    $('o-formato-medidas').textContent = t.nombre + ' ' + formato().nombre + ': unos ' + m.ancho + ' × ' + m.alto + ' mm de frente y ' + m.fondo + ' mm de fondo.';
    document.querySelectorAll('#o-fondo input').forEach(function (i) { i.disabled = S.papel === 'transparente' && i.value !== 'papel'; });
    if (S.papel === 'transparente' && S.fondo !== 'papel') { S.fondo = 'papel'; setRadio('fondo', 'papel'); }
  }
  function setRadio(name, v) {
    var list = document.querySelectorAll('input[name="' + name + '"]');
    for (var i = 0; i < list.length; i++) if (String(list[i].value).toUpperCase() === String(v).toUpperCase()) { list[i].checked = true; return; }
  }
  function syncUI() {
    ['tipo', 'formato', 'color', 'forma', 'papel', 'plantilla', 'fuente', 'fondo', 'texto', 'cafe', 'tueste', 'molienda', 'frecuencia', 'marca'].forEach(function (k) { setRadio(k, S[k]); });
    buildExtras(); buildMedidas(); setRadio('medida', S.medida);
    $('o-nombre').value = S.nombre; $('o-lema').value = S.lema; $('o-posicion').value = S.pos;
    $('o-logo-escala').value = S.logoEscala; $('o-fondo-blanco').checked = S.sinFondo;
    document.querySelectorAll('.cfg-scene').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.escena === S.escena ? 'true' : 'false'); });
    syncAvailability();
  }

  function labelWarn() {
    var m = medidas(), l = labelSize(), w = $('o-medida-aviso'), msg = '';
    if (l.w > m.ancho - 10) msg = 'La etiqueta (' + l.w + ' mm) es más ancha que el frente de la bolsa (' + m.ancho + ' mm). Elige una medida menor o una bolsa más grande.';
    else if (l.h > m.alto * 0.6) msg = 'La etiqueta es muy alta para esta bolsa. Prueba con una medida menor.';
    w.textContent = msg; w.hidden = !msg;
  }
  function shortSummary() {
    var l = labelSize();
    return tipo().nombre + ' ' + formato().nombre + ' · ' + color().nombre + ' · Etiqueta ' + (S.forma === 'round' ? 'Ø ' + l.w : l.w + '×' + l.h) + ' mm';
  }
  function updateInfo() {
    var m = medidas(), l = labelSize();
    $('cfg-dims').textContent = tipo().nombre + ' ' + formato().nombre + ' · ' + m.ancho + ' × ' + m.alto + ' mm · Etiqueta ' + (S.forma === 'round' ? 'Ø ' + l.w : l.w + ' × ' + l.h) + ' mm';
    canvas.setAttribute('aria-label', 'Vista previa (' + S.vista + '): bolsa ' + shortSummary() + ', marca ' + brandName() + (logo.file ? ', con tu logo' : ''));
    var T = totals(), parts = [shortSummary()];
    if (T.any) parts.push(T.bolsas + ' bolsas (' + fmtKg(T.kg) + ')');
    $('cfg-bar-text').textContent = parts.join(' · ');
    var moq = $('cfg-bar-moq');
    moq.className = 'cfg-bar-moq ' + (T.ok ? 'is-ok' : 'is-low');
    moq.textContent = T.ok ? '✓ Pedido mínimo' : (T.any ? 'Por debajo del mínimo' : 'Elige cantidades');
    $('cfg-bar-cta').setAttribute('aria-disabled', T.ok ? 'false' : 'true');
    qtyUi(T); labelWarn();
  }
  function qtyUi(T) {
    document.querySelectorAll('.cfg-qty-row').forEach(function (r) {
      var f = r.getAttribute('data-f'), n = S.cant[f] || 0, min = C.pedidoMinimo[f];
      r.classList.toggle('is-low', n > 0 && n < min); r.classList.toggle('is-ok', n >= min);
      r.querySelector('small').textContent = n > 0 && n < min ? 'Faltan ' + (min - n) + ' bolsas para el mínimo (' + min + ')' : 'Mínimo ' + min + ' bolsas';
      var inp = r.querySelector('input'); if (document.activeElement !== inp) inp.value = n;
    });
    $('o-total').innerHTML = '<div><span>Bolsas por pedido</span><strong>' + T.bolsas + '</strong></div>' +
      '<div><span>Café por pedido</span><strong>' + fmtKg(T.kg) + '</strong></div>' +
      (T.frec.factorMes ? '<div style="grid-column:1/-1"><span>Aproximadamente al mes</span><strong>' + fmtKg(T.mes) + '</strong></div>' : '');
  }
  function extrasTxt() {
    var on = tipo().extras.filter(function (k) { return S[k]; }).map(function (k) { return C.extras[k].nombre.toLowerCase(); });
    return on.length ? ' (' + on.join(', ') + ')' : '';
  }
  function qtyTxt() {
    var p = []; C.formatos.forEach(function (f) { if (S.cant[f.id] > 0) p.push(S.cant[f.id] + ' × ' + f.nombre); });
    return p.join(' + ') || 'sin cantidades';
  }
  /* Logo para el envío: si pesa más de 1 MB se reduce a 1600 px como máximo (PNG, conserva la transparencia) */
  var LOGO_MAX_BYTES = 1024 * 1024, LOGO_MAX_PX = 1600;
  function logoReducido() { return !!(logo.file && logo.img && logo.file.size > LOGO_MAX_BYTES && Math.max(logo.img.naturalWidth, logo.img.naturalHeight) > LOGO_MAX_PX); }
  function logoParaEnvio(cb) {
    if (!logo.file) return cb(null, '');
    if (!logoReducido()) return cb(logo.file, logo.file.name);
    var w = logo.img.naturalWidth, h = logo.img.naturalHeight, k = Math.min(1, LOGO_MAX_PX / Math.max(w, h));
    var cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k));
    var x = cv.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(logo.img, 0, 0, cv.width, cv.height);
    cv.toBlob(function (b) {
      if (b) cb(b, logo.file.name.replace(/\.[^.]+$/, '') + '-reducido.png'); else cb(logo.file, logo.file.name);
    }, 'image/png');
  }
  function marcaTxt() { return logo.file ? logo.file.name + (S.sinFondo ? ' (fondo blanco quitado)' : '') + (logoReducido() ? ' (logo reducido; pediremos el original por email)' : '') : 'Sin logo · estilo ' + find(C.estilosMarca, S.marca).nombre.toLowerCase(); }
  function recap() {
    var l = labelSize(), T = totals();
    var rows = [
      ['Marca', brandName() + (S.lema ? ' — ' + S.lema : '')],
      ['Logo', marcaTxt()],
      ['Bolsa', tipo().nombre + extrasTxt()],
      ['Formato', formato().nombre],
      ['Color', color().nombre],
      ['Etiqueta', forma().nombre + ' ' + (S.forma === 'round' ? 'Ø ' + l.w : l.w + ' × ' + l.h) + ' mm · ' + papel().nombre],
      ['Diseño', find(C.plantillas, S.plantilla).nombre + ' · letra ' + fuente().nombre.toLowerCase()],
      ['Café', cafe().nombre + ' · tueste ' + tueste().nombre.toLowerCase() + ' · ' + molienda().nombre.toLowerCase()],
      ['Cantidad', qtyTxt() + ' · ' + T.frec.nombre.toLowerCase()],
      ['Total', fmtKg(T.kg) + ' por pedido' + (T.frec.factorMes ? ' · ~' + fmtKg(T.mes) + ' al mes' : '')]
    ];
    $('o-resumen').innerHTML = '<dl class="cfg-recap">' + rows.map(function (r) { return '<dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd>'; }).join('') + '</dl><button type="button" class="cfg-link" data-go="1">Cambiar algo</button>';
  }
  function fullSummary() {
    var l = labelSize(), T = totals(), m = medidas();
    return [
      'Marca: ' + brandName() + (S.lema ? ' — ' + S.lema : ''),
      'Logo: ' + marcaTxt(),
      'Bolsa: ' + tipo().nombre + extrasTxt(),
      'Formato de la vista previa: ' + formato().nombre + ' (' + m.ancho + ' × ' + m.alto + ' mm, fondo ' + m.fondo + ' mm)',
      'Color de bolsa: ' + color().nombre,
      'Etiqueta: ' + forma().nombre + ' ' + (S.forma === 'round' ? 'Ø ' + l.w : l.w + ' × ' + l.h) + ' mm · papel ' + papel().nombre + ' · posición ' + S.pos,
      'Diseño: plantilla ' + find(C.plantillas, S.plantilla).nombre + ' · letra ' + fuente().nombre + ' · fondo ' + colorName(C.coloresFondo, S.fondo) + ' · texto ' + colorName(C.coloresTexto, S.texto),
      'Café: ' + cafe().nombre + ' (' + cafe().origen + ') · tueste ' + tueste().nombre + ' · ' + molienda().nombre,
      'Cantidades: ' + qtyTxt(),
      'Frecuencia: ' + T.frec.nombre,
      'Total por pedido: ' + fmtKg(T.kg) + (T.frec.factorMes ? ' · aprox. ' + fmtKg(T.mes) + ' al mes' : ''),
      'Pedido mínimo cumplido: ' + (T.ok ? 'sí' : 'NO')
    ].join('\n');
  }

  /* ---------- Pasos ---------- */
  var visited = { 1: true };
  function go(n, opts) {
    n = clamp(n, 1, TOTAL);
    if (n === TOTAL && !totals().ok) { n = QTY; showLow(); }
    step = n; visited[n] = true;
    document.querySelectorAll('.cfg-step').forEach(function (s) { s.hidden = +s.getAttribute('data-step') !== n; });
    document.querySelectorAll('#cfg-stepnav button').forEach(function (b) {
      var k = +b.getAttribute('data-go');
      if (k === n) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
      b.classList.toggle('is-done', !!visited[k] && k !== n);
    });
    $('cfg-prev').hidden = n === 1;
    $('cfg-next').hidden = n === TOTAL;
    $('cfg-next').textContent = n === QTY ? 'Revisar y enviar' : 'Siguiente';
    if (n === TOTAL) recap();
    var cur = document.querySelector('#cfg-stepnav [aria-current]');
    if (cur && cur.scrollIntoView && window.innerWidth < 980) cur.scrollIntoView({ block: 'nearest', inline: 'center' });
    if (opts && opts.scroll) {
      var panel = document.querySelector('.cfg-panel');
      var y = panel.getBoundingClientRect().top + window.pageYOffset - (window.innerWidth < 980 ? (document.querySelector('.cfg-stage').offsetHeight + 96) : 110);
      if (Math.abs(window.pageYOffset - y) > 40) window.scrollTo({ top: y, behavior: 'smooth' });
    }
    track('configurador_paso', { paso: n });
  }
  function showLow() {
    var T = totals();
    toast(T.any ? 'Te faltan bolsas para el pedido mínimo en ' + T.low.map(function (f) { return f.nombre; }).join(', ') + '.' : 'Elige cuántas bolsas necesitas.');
    var b = $('o-total'); if (b.animate) b.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }], { duration: 300 });
  }
  var tt;
  function toast(msg) { var t = $('cfg-toast'); t.textContent = msg; t.classList.add('is-on'); clearTimeout(tt); tt = setTimeout(function () { t.classList.remove('is-on'); }, 3400); }

  function setVista(v) {
    S.vista = v;
    document.querySelectorAll('.cfg-view').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.vista === v ? 'true' : 'false'); });
    var is3 = v === '3d';
    canvas.hidden = is3; c3.hidden = !is3;
    if (!is3) $('cfg-3d-hint').hidden = true;
    $('cfg-escenas').classList.toggle('is-off', is3);
    if (is3) T3.start(); else { disp = target(); resize(); }
    updateInfo();
  }

  /* ---------- Eventos ---------- */
  var panel = document.querySelector('.cfg-panel');
  panel.addEventListener('change', function (e) {
    var t = e.target, n = t.name;
    if (t.type === 'radio') {
      if (n === 'medida') {
        S.medida = t.value;
        if (t.value !== 'custom') { var p = t.value.split('x'); S.ancho = +p[0]; S.alto = +p[1]; }
        $('o-medida-custom').hidden = t.value !== 'custom';
      } else if (n in S) S[n] = t.value;
      if (DESIGN_KEYS.indexOf(n) > -1) { designTouched = true; markApplied(-1); }
      if (n === 'tipo') { buildExtras(); T3.auto = true; T3.rotX = 0.05; }
      if (n === 'forma') { if (S.medida === 'custom' && S.forma !== 'rect') S.alto = S.ancho; buildMedidas(); }
      if (n === 'fondo') { var bg = labelBase(); if (contrast(bg, textoColor()) < 2.2) { S.texto = lum(bg) < 0.35 ? 'blanco' : 'tinta'; setRadio('texto', S.texto); } }
      if (n === 'papel' && S.papel === 'kraft' && S.fondo === 'papel' && S.texto === 'blanco') { S.texto = 'tinta'; setRadio('texto', 'tinta'); }
      if (n === 'formato') refreshProposalsSoon();
      syncAvailability(); render();
      return;
    }
    if (t.dataset && t.dataset.extra) { S[t.dataset.extra] = t.checked; render(); }
  });
  panel.addEventListener('input', function (e) {
    var t = e.target;
    if (t.id === 'o-posicion') { S.pos = +t.value; render(); }
    if (t.id === 'o-logo-escala') { S.logoEscala = +t.value; render(); }
    if (t.id === 'o-nombre') { S.nombre = t.value; render(); if (!logo.plain) refreshBrandSwatches(); refreshProposalsSoon(); }
    if (t.id === 'o-lema') { S.lema = t.value; render(); refreshProposalsSoon(); }
    if (t.id === 'o-ancho' || t.id === 'o-alto') {
      var lim = C.etiquetas.personalizada, a = parseInt($('o-ancho').value, 10), b = parseInt($('o-alto').value, 10);
      if (!isNaN(a)) S.ancho = clamp(a, lim.min, lim.max);
      if (!isNaN(b)) S.alto = clamp(b, lim.min, lim.max);
      if (S.forma === 'round') S.alto = S.ancho;
      render();
    }
    if (t.id === 'f-empresa' || t.id === 'f-ciudad') { if (S.vista === 'dorso') paint(); if (S.vista === '3d') T3.queue(); }
    if (t.closest && t.closest('.cfg-stepper')) {
      var f = t.closest('.cfg-qty-row').getAttribute('data-f'), v = parseInt(t.value, 10);
      S.cant[f] = isNaN(v) ? 0 : clamp(v, 0, 100000); updateInfo();
    }
  });
  $('o-ancho').addEventListener('blur', function () { $('o-ancho').value = S.ancho; });
  $('o-alto').addEventListener('blur', function () { $('o-alto').value = S.alto; });
  $('o-fondo-blanco').addEventListener('change', function (e) { S.sinFondo = e.target.checked; render(); refreshProposalsSoon(); });

  document.addEventListener('click', function (e) {
    var t = e.target.closest('button'); if (!t) return;
    if (t.dataset.go) { go(+t.dataset.go, { scroll: true }); return; }
    if (t.dataset.q) {
      var row = t.closest('.cfg-qty-row'), f = row.getAttribute('data-f'), min = C.pedidoMinimo[f], n = S.cant[f] || 0;
      n = t.dataset.q === '+' ? (n < min ? min : n + 10) : (n <= min ? 0 : n - 10);
      S.cant[f] = n; updateInfo(); return;
    }
    if (t.dataset.vista) { setVista(t.dataset.vista); return; }
    if (t.dataset.escena) {
      S.escena = t.dataset.escena;
      document.querySelectorAll('.cfg-scene').forEach(function (b) { b.setAttribute('aria-pressed', b === t ? 'true' : 'false'); });
      if (S.vista === '3d') setVista('frente'); else paint();
      return;
    }
    if (t.dataset.prop !== undefined) { applyProposal(+t.dataset.prop); return; }
    if (t.dataset.lema !== undefined) { S.lema = t.dataset.lema; $('o-lema').value = S.lema; render(); refreshProposalsSoon(); return; }
    if (t.id === 'o-ia') { askAI(); return; }
    if (t.id === 'o-sorpresa') { makeProposals(false, true); applyProposal(0); return; }
  });
  $('cfg-next').addEventListener('click', function () { go(step + 1, { scroll: true }); });
  $('cfg-prev').addEventListener('click', function () { go(step - 1, { scroll: true }); });
  $('cfg-bar-cta').addEventListener('click', function () {
    if (totals().ok) go(TOTAL, { scroll: true }); else { go(QTY, { scroll: true }); showLow(); }
  });

  /* Logo: elegir o arrastrar */
  $('o-logo').addEventListener('change', function (e) { loadLogo(e.target.files[0]); });
  var drop = $('o-drop');
  ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('is-over'); }); });
  ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('is-over'); }); });
  drop.addEventListener('drop', function (e) { var f = e.dataTransfer && e.dataTransfer.files[0]; if (f) loadLogo(f); });
  $('o-logo-quitar').addEventListener('click', function () {
    logo = { file: null, plain: null, clean: null, palette: null };
    $('o-logo').value = ''; $('o-logo-ok').hidden = true; $('o-drop').hidden = false; $('o-estilo-wrap').hidden = false;
    refreshBrandSwatches(); makeProposals(false); render();
  });

  /* Descargar y compartir */
  $('cfg-descargar').addEventListener('click', function () {
    var c = exportCanvas(2000, 1250);
    c.toBlob(function (b) {
      var a = document.createElement('a'); a.href = URL.createObjectURL(b);
      a.download = 'mi-cafe-' + (brandName().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'marca') + '.png';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      track('configurador_descarga');
    }, 'image/png');
  });
  $('cfg-compartir').addEventListener('click', function () {
    var url = shareUrl();
    function ok() { toast('Enlace copiado. El logo no se guarda en el enlace.'); track('configurador_compartir'); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(ok, function () { toast('No se ha podido copiar el enlace.'); });
    else toast('Tu navegador no permite copiar el enlace.');
  });

  /* ---------- Envío ---------- */
  var DEMO = !/(^|\.)madridspecialtycoffee\.com$|netlify\.app$/.test(location.hostname);
  $('cfg-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var form = e.target, err = $('f-error'), btn = $('f-enviar');
    err.hidden = true;
    var T = totals();
    if (!T.ok) { go(QTY, { scroll: true }); showLow(); return; }
    if (!form.reportValidity()) return;
    $('f-configuracion').value = fullSummary();
    $('f-json').value = JSON.stringify(S);
    $('f-kg').value = (Math.round((T.frec.factorMes ? T.mes : T.kg) * 10) / 10) + (T.frec.factorMes ? ' kg/mes' : ' kg (pedido único)');
    $('f-enlace').value = shareUrl();
    btn.setAttribute('aria-busy', 'true'); btn.disabled = true; btn.textContent = 'Enviando…';
    function fail(msg) { err.textContent = msg; err.hidden = false; btn.removeAttribute('aria-busy'); btn.disabled = false; btn.textContent = 'Enviar mi diseño'; }
    exportCanvas(1200, 750).toBlob(function (blob) { logoParaEnvio(function (logoBlob, logoName) {
      var fd = new FormData(form);
      fd.delete('logo'); fd.delete('vista_previa');
      if (logoBlob) fd.append('logo', logoBlob, logoName);
      if (blob) fd.append('vista_previa', blob, 'diseno-' + Date.now() + '.jpg');
      var size = (logoBlob ? logoBlob.size : 0) + (blob ? blob.size : 0);
      if (size > 7.5 * 1024 * 1024) { fail('Los archivos pesan demasiado. Prueba con un logo más ligero.'); return; }
      if (DEMO) {
        setTimeout(function () {
          track('configurador_envio', { kg: T.kg, demo: true });
          form.innerHTML = '<div class="full note" style="display:flex;flex-direction:column;gap:8px"><strong>Vista previa: envío simulado ✓</strong><span>En la web real, esta solicitud llega a ' + esc(C.email) + ' con el logo, la imagen del diseño y este resumen:</span><pre style="white-space:pre-wrap;font:13px/1.5 var(--sans);margin:0">' + esc(fullSummary()) + '</pre></div>';
        }, 600);
        return;
      }
      fetch('/', { method: 'POST', body: fd }).then(function (r) {
        if (!r.ok) throw new Error(r.status);
        track('configurador_envio', { kg: T.kg, kg_mes: T.mes });
        location.href = C.paginaGracias;
      }).catch(function () { fail('No se ha podido enviar. Inténtalo de nuevo o escríbenos a ' + C.email + '.'); });
    }); }, 'image/jpeg', 0.8);
  });

  /* ---------- Barra resumen visible solo en el configurador ---------- */
  var bar = $('cfg-bar'), sec = $('configurador');
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) { bar.classList.toggle('is-on', en[0].isIntersecting); }, { rootMargin: '0px 0px -20% 0px' }).observe(sec);
  } else bar.classList.add('is-on');

  /* ---------- Arranque ---------- */
  build();
  syncAvailability();
  go(1);
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas.parentNode); else window.addEventListener('resize', resize);
  resize(); render();
  makeProposals(false);
  if (document.fonts && document.fonts.load) {
    Promise.all(["700 20px 'Ibarra Real Nova'", "700 20px 'Overpass'", "600 20px 'Overpass'", "400 20px 'Overpass'", "700 20px 'Playfair Display'", "700 20px 'Caveat'"].map(function (f) { return document.fonts.load(f); }))
      .then(function () { paint(); makeProposals(false); }, paint);
  }
  track('configurador_inicio');
})();

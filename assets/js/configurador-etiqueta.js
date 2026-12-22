/* =========================================================
   Dibujo de las etiquetas del configurador (delante y detrás).
   Todo se mide en milímetros: lo que se ve es el tamaño real.
   ========================================================= */
window.MSCEtiqueta = (function () {
  'use strict';
  var SANS = "'Overpass', 'Helvetica Neue', Arial, sans-serif", grain = null, fibre = null;
  function rgb(h) { var n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function lum(h) { var c = rgb(h).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
  function contrast(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function onto(bg, ink, min) { return contrast(ink, bg) >= (min || 2.6) ? ink : (lum(bg) < 0.36 ? '#FFFFFF' : '#231915'); }
  function alpha(h, a) { var c = rgb(h); return 'rgba(' + c + ',' + a + ')'; }
  function noise() { if (grain) return grain; grain = document.createElement('canvas'); grain.width = grain.height = 256; var x = grain.getContext('2d'), im = x.createImageData(256, 256), s = 7; for (var i = 0; i < 65536; i++) { s = (s * 16807) % 2147483647; var v = s & 255; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 9; } x.putImageData(im, 0, 0); return grain; }
  function setFibre(img) { fibre = document.createElement('canvas'); fibre.width = fibre.height = 512; var x = fibre.getContext('2d'); x.drawImage(img, 0, 0, 512, 512); var d = x.getImageData(0, 0, 512, 512); for (var i = 0; i < d.data.length; i += 4) { var v = d.data[i] - 128; d.data[i] = d.data[i + 1] = d.data[i + 2] = v < 0 ? 40 : 255; d.data[i + 3] = Math.min(255, Math.abs(v) * 1.5); } x.putImageData(d, 0, 0); }

  /* Pincel con utilidades de texto en mm */
  function Pen(c, ink) { this.c = c; this.ink = ink; }
  Pen.prototype = {
    font: function (sz, w, fam) { this.c.font = (w || '400') + ' ' + sz.toFixed(3) + 'px ' + (fam || SANS); },
    width: function (t, sz, w, fam, tr) { this.font(sz, w, fam); return this.c.measureText(t).width + (tr || 0) * sz * Math.max(0, t.length - 1); },
    fit: function (t, sz, w, fam, max, tr) { var q = this.width(t, sz, w, fam, tr); return q > max ? sz * max / q : sz; },
    text: function (t, x, y, sz, o) { // y = línea base
      o = o || {}; var c = this.c; if (o.max) sz = this.fit(t, sz, o.w, o.f, o.max, o.tr); this.font(sz, o.w, o.f); c.fillStyle = o.color || this.ink; c.globalAlpha = o.a == null ? 1 : o.a; c.textBaseline = 'alphabetic';
      var tr = (o.tr || 0) * sz, W = c.measureText(t).width + tr * Math.max(0, t.length - 1), X = o.al === 'c' ? x - W / 2 : o.al === 'r' ? x - W : x;
      c.textAlign = 'left'; if (!tr) c.fillText(t, X, y); else for (var i = 0; i < t.length; i++) { c.fillText(t[i], X, y); X += c.measureText(t[i]).width + tr; } c.globalAlpha = 1; return sz;
    },
    rule: function (x0, x1, y, w, col, a) { this.c.globalAlpha = a == null ? 1 : a; this.c.fillStyle = col || this.ink; this.c.fillRect(x0, y - w / 2, x1 - x0, w); this.c.globalAlpha = 1; }
  };
  function capH(f) { return /Caveat/.test(f) ? 0.52 : /Overpass/.test(f) ? 0.70 : 0.68; }
  function wrap2(p, t, sz, w, fam, max) { var ws = t.split(' '); if (ws.length < 2 || p.width(t, sz, w, fam) <= max) return [t]; var best = null; for (var i = 1; i < ws.length; i++) { var a = ws.slice(0, i).join(' '), b = ws.slice(i).join(' '), m = Math.max(p.width(a, sz, w, fam), p.width(b, sz, w, fam)); if (!best || m < best.m) best = { m: m, l: [a, b] }; } return best.l; }

  function path(c, w, h, shp, inset) { var i = inset || 0; c.beginPath(); if (shp === 'round') { c.ellipse(w / 2, h / 2, w / 2 - i, h / 2 - i, 0, 0, Math.PI * 2); return; } var r = Math.max(0.2, Math.min(2.2, Math.min(w, h) * 0.045) - i * 0.5), x = i, y = i, X = w - i, Y = h - i; c.moveTo(x + r, y); c.arcTo(X, y, X, Y, r); c.arcTo(X, Y, x, Y, r); c.arcTo(x, Y, x, y, r); c.arcTo(x, y, X, y, r); c.closePath(); }

  /* Logo o marca provisional dentro de una caja */
  function mark(p, d, x, y, w, h, ink, al) {
    var c = p.c, g = d.logo; if (g) { var k = Math.min(w / g.width, h / g.height) * (d.logoEscala || 100) / 100, W = g.width * k, H = g.height * k, X = al === 'l' ? x : x + (w - W) / 2; c.imageSmoothingQuality = 'high'; c.drawImage(g, X, y + (h - H) / 2, W, H); return; }
    var D = Math.min(w, h), cx = al === 'l' ? x + D / 2 : x + w / 2, cy = y + h / 2, ini = (d.nombre || 'M').trim().charAt(0).toUpperCase() || 'M'; c.strokeStyle = ink; c.fillStyle = ink;
    if (d.marca === 'sello') {
      c.lineWidth = D * 0.022; c.beginPath(); c.arc(cx, cy, D * 0.49, 0, 7); c.stroke(); c.lineWidth = D * 0.010; c.beginPath(); c.arc(cx, cy, D * 0.455, 0, 7); c.stroke(); c.beginPath(); c.arc(cx, cy, D * 0.30, 0, 7); c.stroke();
      arc(p, (d.nombre || 'Tu marca').toUpperCase(), cx, cy, D * 0.375, D * 0.095, false, ink); arc(p, 'CAFÉ', cx, cy, D * 0.375, D * 0.08, true, ink);
      p.text(ini, cx, cy + D * 0.30 * capH(d.fuente) / 1.55, D * 0.36, { al: 'c', w: '700', f: d.fuente, color: ink });
    } else { c.lineWidth = D * 0.03; c.beginPath(); c.arc(cx, cy, D * 0.48, 0, 7); c.stroke(); p.text(ini, cx, cy + D * 0.52 * capH(d.fuente) / 2, D * 0.52, { al: 'c', w: '700', f: d.fuente, color: ink }); }
  }
  function arc(p, t, cx, cy, r, sz, bottom, ink) {
    var c = p.c, max = r * (bottom ? 1.2 : 3.5), tr = 0.14; while (p.width(t, sz, '700', SANS, tr) > max) sz *= 0.94; var W = p.width(t, sz, '700', SANS, tr), a = bottom ? Math.PI / 2 + W / r / 2 : -Math.PI / 2 - W / r / 2; c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (var i = 0; i < t.length; i++) { var cw = c.measureText(t[i]).width + tr * sz, da = cw / r * (bottom ? -1 : 1); a += da / 2; c.save(); c.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r); c.rotate(a + (bottom ? -1 : 1) * Math.PI / 2); c.fillText(t[i], 0, 0.04 * sz); c.restore(); a += da / 2; } c.textBaseline = 'alphabetic';
  }
  /* Cabecera de marca: logo y/o nombre, centrados en una caja */
  function brand(p, d, x, y, w, h, ink, o) {
    o = o || {}; var useMark = !!d.logo || d.marca !== 'nombre', name = d.logo ? d.conNombre : (d.marca !== 'sello' || o.name), nm = o.up ? d.nombre.toUpperCase() : d.nombre, tr = o.up ? 0.04 : /Overpass/.test(d.fuente) ? -0.01 : 0;
    if (useMark && !name) return mark(p, d, x, y, w, h, ink, o.al);
    var nh = useMark ? h * 0.30 : h, lines = [nm], sz = nh * (useMark ? 1.05 : 0.95);
    if (!useMark && h > w * 0.28) lines = wrap2(p, nm, sz, '700', d.fuente, w); sz = Math.min(sz, h * (useMark ? 0.32 : 0.92 / lines.length)); lines.forEach(function (l) { sz = Math.min(sz, p.fit(l, sz, '700', d.fuente, w, tr)); }); if (o.maxSz) sz = Math.min(sz, o.maxSz);
    var lh = sz * 0.98, bh = lh * lines.length, ch = capH(d.fuente) * sz, gap = h * 0.10, mh = useMark ? Math.min(h - ch - gap, h * 0.66) : 0, total = useMark ? mh + gap + ch : bh - (lh - ch), y0 = y + (h - total) / 2; if (useMark) { mark(p, d, x, y0, w, mh, ink, o.al); y0 += mh + gap; }
    lines.forEach(function (l, i) { p.text(l, o.al === 'l' ? x : x + w / 2, y0 + ch + i * lh, sz, { al: o.al === 'l' ? 'l' : 'c', w: '700', f: d.fuente, color: ink, tr: tr }); });
  }
  function dots(p, x, y, n, r, ink) { for (var i = 0; i < 5; i++) { p.c.beginPath(); p.c.arc(x + r + i * r * 2.75, y, r, 0, 7); p.c.lineWidth = r * 0.26; p.c.strokeStyle = p.c.fillStyle = ink; if (i < n) p.c.fill(); else { p.c.beginPath(); p.c.arc(x + r + i * r * 2.75, y, r * 0.87, 0, 7); p.c.stroke(); } } }

  /* ---------- Plantillas ---------- */
  var TPL = {
    minimal: function (p, d, B, ink) {
      var u = Math.min(B.w, B.h * 1.5) / 100, f = 3.1 * u + 0.9, foot = (d.origen + '  ·  ' + d.peso).toUpperCase(), hF = f * 1.0, hL = d.lema ? f * 2.3 : 0;
      p.text(foot, B.cx, B.y + B.h, f, { al: 'c', w: '600', tr: 0.16, max: B.w, a: 0.8 }); if (d.lema) p.text(d.lema.toUpperCase(), B.cx, B.y + B.h - hF - f * 1.25, f, { al: 'c', w: '600', tr: 0.2, max: B.w * 0.96 });
      brand(p, d, B.x, B.y + B.h * 0.02, B.w, B.h - hF - hL - f * 1.7, ink);
    },
    clasica: function (p, d, B, ink, W, H) {
      var c = p.c, m = Math.min(W, H) * 0.045; c.strokeStyle = ink; c.lineWidth = 0.42; path(c, W, H, d.shape, m); c.stroke(); c.lineWidth = 0.16; path(c, W, H, d.shape, m + 0.95); c.stroke();
      var s = Math.min(B.w, B.h * 1.5) / 100, f = 2.7 * s + 0.95, q = m * (d.shape === 'round' ? 0.35 : 0.9); B = { x: B.x + q, y: B.y + q, w: B.w - 2 * q, h: B.h - 2 * q, cx: B.cx }; var y1 = B.y + B.h;
      if (d.lema) p.text(d.lema.toUpperCase(), B.cx, B.y + f * 0.85, f, { al: 'c', w: '600', tr: 0.2, max: B.w * 0.94 });
      p.text((d.origen + '  ·  Tueste ' + d.tueste).toUpperCase(), B.cx, y1 - f * 1.6, f, { al: 'c', w: '600', tr: 0.13, max: B.w }); p.text(d.peso, B.cx, y1, f * 1.12, { al: 'c', w: '400', f: "'Ibarra Real Nova', Georgia, serif", max: B.w });
      var yr = y1 - f * 3.5, k = Math.min(B.w * 0.26, 16); p.rule(B.cx - k, B.cx - 1.6, yr, 0.22, ink); p.rule(B.cx + 1.6, B.cx + k, yr, 0.22, ink); c.save(); c.translate(B.cx, yr); c.rotate(Math.PI / 4); c.fillStyle = ink; c.fillRect(-0.55, -0.55, 1.1, 1.1); c.restore();
      var y0 = B.y + (d.lema ? f * 2.0 : 0); brand(p, d, B.x, y0, B.w, yr - f * (/[gjpqyç]/.test(d.nombre) ? 2.0 : 1.2) - y0, ink);
    },
    bold: function (p, d, B, ink, W, H, bg) {
      var c = p.c, round = d.shape === 'round', cut = round ? 0.66 : 0.70, on = onto(ink, bg, 2.4), f = Math.min(H * 0.062, W * 0.04) + 0.5, hasL = !!d.logo;
      c.fillStyle = ink; c.fillRect(0, 0, W, H * cut); var mano = /Caveat/.test(d.fuente), nm = mano ? d.nombre : d.nombre.toUpperCase(), pad = round ? W * 0.17 : W * 0.06, bx = pad, bw = W - 2 * pad, by = round ? H * 0.20 : H * 0.09, bh = H * cut - by - H * (round ? 0.05 : 0.08);
      if (hasL && !d.conNombre) { c.save(); mark(p, Object.assign({}, d, { logo: d.logoMono ? d.logoMono(on) : d.logo }), bx, by, bw, bh, on); c.restore(); }
      else { var ls = bh > bw * 0.34 ? wrap2(p, nm, bh, '700', d.fuente, bw) : [nm], sz = bh / (ls.length * 0.86); ls.forEach(function (l) { sz = Math.min(sz, p.fit(l, sz, '700', d.fuente, bw, -0.01)); }); var ch = capH(d.fuente) * sz, lh = ch * (mano ? 1.42 : /[À-Ý]/.test(ls[1] || '') ? 1.42 : 1.24), tot = ch + lh * (ls.length - 1), y0 = by + (bh - tot) / 2 + ch; ls.forEach(function (l, i) { p.text(l, W / 2, y0 + i * lh, sz, { al: 'c', w: '700', f: d.fuente, color: on, tr: -0.01 }); }); }
      var yb = H * cut, hb = (round ? H * 0.86 : H) - yb, t = onto(bg, ink, 2.4), xl = round ? W / 2 : W * 0.06;
      if (round) { p.text((d.lema || d.origen).toUpperCase(), W / 2, yb + hb * 0.48, f, { al: 'c', w: '700', tr: 0.14, max: W * 0.62, color: t }); p.text(d.origen.toUpperCase() + '  ·  ' + d.peso, W / 2, yb + hb * 0.88, f * 0.92, { al: 'c', w: '600', tr: 0.1, max: W * 0.46, color: t, a: 0.85 }); }
      else { var pw = Math.min(W * 0.26, p.width(d.peso, hb * 0.40, '700')), tw = W * 0.94 - pw - W * 0.05 - xl; if (d.lema) p.text(d.lema.toUpperCase(), xl, yb + hb * 0.44, f, { w: '700', tr: 0.13, max: Math.min(W * 0.62, tw), color: t }); p.text((d.origen + '  ·  Tueste ' + d.tueste).toUpperCase(), xl, yb + hb * (d.lema ? 0.76 : 0.6), f * 0.92, { w: '400', tr: 0.09, max: Math.min(W * 0.62, tw), color: t }); p.text(d.peso, W * 0.94, yb + hb * 0.68, hb * 0.40, { al: 'r', w: '700', color: t, max: W * 0.26 }); }
    },
    linea: function (p, d, B, ink) {
      var s = Math.min(B.w, B.h * 1.5) / 100, f = 2.8 * s + 0.9, y1 = B.y + B.h; if (d.lema) p.text(d.lema.toUpperCase(), B.cx, B.y + f * 0.8, f * 0.95, { al: 'c', w: '600', tr: 0.2, max: B.w }); p.text(d.peso, B.cx, y1, f * 1.05, { al: 'c', w: '600', tr: 0.04 }); p.text((d.origen + '  ·  Tueste ' + d.tueste).toUpperCase(), B.cx, y1 - f * 2.0, f, { al: 'c', w: '600', tr: 0.16, max: B.w });
      var yr = y1 - f * 4.1, rh = Math.max(0.7, B.h * 0.028); p.rule(B.x, B.x + B.w, yr, rh, d.acento || ink); var y0 = B.y + (d.lema ? f * 1.9 : 0); brand(p, d, B.x, y0, B.w, yr - rh - f * 0.9 - y0, ink);
    },
    ficha: function (p, d, B, ink, W, H, bg) {
      if (d.shape === 'round') return TPL.linea(p, d, B, ink, W, H, bg); var c = p.c, col = W / H > 1.15, on = onto(ink, bg, 2.4), bw = col ? W * 0.36 : W, bh = col ? H : H * 0.50; c.fillStyle = ink; c.fillRect(0, 0, bw, bh); c.strokeStyle = on; c.globalAlpha = 0.5; c.lineWidth = 0.14; c.strokeRect(1.5, 1.5, bw - 3, bh - 3);
      c.globalAlpha = 0.16; c.save(); c.beginPath(); c.rect(1.5, 1.5, bw - 3, bh - 3); c.clip(); c.lineWidth = 0.16; for (var i = 1; i < 9; i++) { c.beginPath(); for (var a = 0; a <= 6.4; a += 0.12) { var r = i * bw * 0.085 * (1 + 0.16 * Math.sin(a * 3 + i * 0.35) + 0.09 * Math.sin(a * 5 - i)); c.lineTo(bw * 0.78 + Math.cos(a) * r, bh * 0.72 + Math.sin(a) * r * 0.8); } c.stroke(); } c.restore(); c.globalAlpha = 1;
      var m = Math.min(bw, bh) * 0.13 + 0.6, wf = Math.min(H * 0.13, bw * 0.2), D = Object.assign({}, d, d.logoMono ? { logo: d.logoMono(on) } : null); p.text(d.peso, m, bh - m, wf, { w: '700', color: on }); brand(p, D, m, m, bw - 2 * m, bh - 2 * m - wf * (col ? 1.25 : 1.05), on, { al: col ? 'l' : 'c', name: true, maxSz: H * 0.2 });
      var t = onto(bg, '#231915', 4), ac = contrast(ink, bg) > 2.6 ? ink : t, x = col ? bw + W * 0.045 : W * 0.07, x1 = W - (col ? W * 0.04 : W * 0.07), rw = x1 - x, y = col ? 0 : bh, h = H - y, f = Math.min(h * 0.062, rw * 0.045) + 0.25;
      p.text('NOTAS DE CATA', x, y + h * 0.15, f, { w: '700', tr: 0.14, color: ac }); p.text(d.notas.join(' · '), x, y + h * 0.29, f * 2.0, { w: '600', f: "'Ibarra Real Nova', Georgia, serif", max: rw, color: t });
      var pr = [['ACIDEZ', d.perfil.acidez], ['DULZOR', d.perfil.dulzor], ['CUERPO', d.perfil.cuerpo]], cw = rw / 3, rr = Math.min(cw * 0.058, h * 0.028); if (d.perfil.acidez) pr.forEach(function (q, i) { p.text(q[0], x + i * cw, y + h * 0.44, f * 0.88, { w: '700', tr: 0.12, color: t }); dots(p, x + i * cw, y + h * 0.52, q[1], rr, ac); });
      c.fillStyle = alpha(ac, 0.09); c.fillRect(col ? bw : 0, y + h * 0.60, W, h * 0.20); [['ORIGEN', d.origen], ['TUESTE', cap(d.tueste)], ['FORMATO', d.molido ? 'Molido' : 'En grano']].forEach(function (q, i) { p.text(q[0], x + i * cw, y + h * 0.68, f * 0.74, { w: '700', tr: 0.12, color: t, a: 0.65 }); p.text(q[1], x + i * cw, y + h * 0.755, f * 1.05, { w: '700', color: t, max: cw * 0.92 }); });
      p.text((d.lema || 'Café de tueste natural').toUpperCase(), x, y + h * 0.91, f * 0.95, { w: '700', tr: 0.1, color: t, max: rw });
    }
  };
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  function base(w, h, px) { var c = document.createElement('canvas'); c.width = Math.round(w * px); c.height = Math.round(h * px); var x = c.getContext('2d'); x.scale(c.width / w, c.height / h); return { c: c, x: x }; }
  function paper(x, w, h, d, S) {
    if (d.papel === 'transparente') return; x.fillStyle = d.bg; x.fillRect(0, 0, w, h);
    if (d.papel === 'kraft' && fibre) { x.save(); x.globalAlpha = 0.42; x.fillStyle = x.createPattern(fibre, 'repeat'); x.scale(0.14, 0.14); x.fillRect(0, 0, w / 0.14, h / 0.14); x.restore(); }
  }
  function finish(x, w, h, d) {
    if (d.papel !== 'transparente' && d.papel !== 'plata') { x.save(); x.fillStyle = x.createPattern(noise(), 'repeat'); x.scale(0.09, 0.09); x.fillRect(0, 0, w / 0.09, h / 0.09); x.restore(); }
    x.save(); x.globalCompositeOperation = 'destination-in'; x.fillStyle = '#000'; path(x, w, h, d.shape, 0.12); x.fill(); x.restore();
    if (d.papel !== 'transparente') { x.save(); x.globalCompositeOperation = 'source-atop'; x.strokeStyle = 'rgba(255,255,255,.45)'; x.lineWidth = 0.35; path(x, w, h, d.shape, 0.3); x.stroke(); x.restore(); }
  }
  /* d: datos ya resueltos (ver configurador.js). Devuelve <canvas>. */
  function frente(d, px) {
    var w = d.w, h = d.h, b = base(w, h, px || Math.min(16, 1500 / Math.max(w, h))), x = b.x, ink = d.papel === 'transparente' ? onto(d.bolsa, d.ink, 2.2) : onto(d.bg, d.ink, 1.9), p = new Pen(x, ink); paper(x, w, h, d);
    var m = Math.min(w, h) * 0.115 + 0.5, B; if (d.shape === 'round') { var q = w * 0.72, hh = h * 0.70; B = { x: (w - q) / 2, y: (h - hh) / 2, w: q, h: hh, cx: w / 2 }; } else B = { x: m, y: m, w: w - 2 * m, h: h - 2 * m, cx: w / 2 };
    (TPL[d.plantilla] || TPL.minimal)(p, d, B, ink, w, h, d.papel === 'transparente' ? d.bolsa : d.bg); finish(x, w, h, d); return b.c;
  }
  /* Etiqueta trasera: información obligatoria */
  function dorso(d, w, h, px) {
    var b = base(w, h, px || Math.min(16, 1300 / Math.max(w, h))), x = b.x, bg = d.papel === 'transparente' ? d.bolsa : d.bg, ink = onto(bg, '#231915', 5), p = new Pen(x, ink), D = Object.assign({}, d, { shape: 'rect' }); paper(x, w, h, D);
    var m = w * 0.06, W = w - 2 * m, f = Math.min(h * 0.041, w * 0.035), y = m + f * 1.9; p.text(d.nombre, m, y, f * 2.3, { w: '700', f: d.fuente, max: W * 0.66 }); p.text(d.peso, w - m, y, f * 1.9, { al: 'r', w: '700' }); y += f * 0.95; p.rule(m, w - m, y, 0.2, ink, 0.8); y += f * 1.75;
    p.text(d.denominacion, m, y, f * 1.18, { w: '700', max: W }); y += f * 1.55;
    d.legal.forEach(function (l) { para(p, l, m, W, f, function (t) { p.text(t, m, y, f, { w: '400' }); y += f * 1.38; }); });
    var bh = f * 3.5, by = h - m - bh, gw = W * 0.31; [['LOTE'], ['CONSUMO PREFERENTE']].forEach(function (q, i) { var X = m + i * (gw + W * 0.025); x.strokeStyle = ink; x.globalAlpha = 0.75; x.lineWidth = 0.18; x.strokeRect(X, by, gw, bh); x.globalAlpha = 1; p.text(q[0], X + f * 0.45, by + f * 1.0, f * 0.68, { w: '700', tr: 0.05, max: gw - f * 0.9 }); });
    var X = m + 2 * (gw + W * 0.025); x.setLineDash([0.9, 0.7]); x.strokeStyle = ink; x.globalAlpha = 0.6; x.lineWidth = 0.18; x.strokeRect(X, by, w - m - X, bh); x.setLineDash([]); x.globalAlpha = 1; p.text('Código de barras', (X + w - m) / 2, by + bh / 2 + f * 0.28, f * 0.8, { al: 'c', w: '400', a: 0.75, max: w - m - X - 1 }); finish(x, w, h, D); return b.c;
  }
  function para(p, t, x, W, f, out) { var l = ''; t.split(' ').forEach(function (q) { var n = l ? l + ' ' + q : q; if (l && p.width(n, f, '400', SANS) > W) { out(l); l = q; } else l = n; }); if (l) out(l); }
  return { frente: frente, dorso: dorso, lum: lum, contrast: contrast, onto: onto, setFibre: setFibre, plantillas: Object.keys(TPL) };
})();

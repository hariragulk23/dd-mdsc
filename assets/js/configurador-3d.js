/* =========================================================
   Estudio 3D del configurador «Crea tu marca».
   Bolsas simuladas físicamente (assets/3d/*.bin), etiqueta que
   se pega sobre los pliegues reales, luces de estudio y cámara.
   Necesita three.min.js (r128). Unidades: 1 = 100 mm.
   ========================================================= */
window.MSCStudio = (function () {
  'use strict';
  var T, MM = 0.01;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, k) { return a + (b - a) * k; }
  var E = {
    io: function (k) { return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; },
    out: function (k) { return 1 - Math.pow(1 - k, 4); },
    inq: function (k) { return k * k; },
    back: function (k) { var c = 1.5; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); },
    lin: function (k) { return k; }
  };
  function lin(hex) { return new T.Color(hex).convertSRGBToLinear(); }
  function rng(s) { return function () { s |= 0; s = s + 0x6D2B79F5 | 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* ---------- Carga de archivos ---------- */
  var cache = {};
  function loadScript(src) {
    return new Promise(function (ok, no) {
      if (window.THREE) return ok();
      var s = document.createElement('script'); s.src = src; s.async = true; s.onload = ok; s.onerror = no; document.head.appendChild(s);
    });
  }
  function loadBag(base, id) {
    if (!cache[id]) cache[id] = fetch(base + id + '.bin').then(function (r) { if (!r.ok) throw new Error(id); return r.arrayBuffer(); }).then(function (buf) {
      var n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), o = 4 + n, P = {};
      head.p.forEach(function (p) {
        var c = p.nu * p.nv, q = new Int16Array(buf.slice(o, o + c * 6)), pos = new Float32Array(c * 3); o += c * 6;
        for (var i = 0; i < c; i++) { pos[i * 3] = q[i] / 50; pos[i * 3 + 1] = q[i + c] / 50; pos[i * 3 + 2] = q[i + 2 * c] / 50; }
        var a = new Uint8Array(buf, o, c), ao = new Float32Array(c); for (i = 0; i < c; i++) ao[i] = a[i] / 255;
        o += c; if (c & 1) o++;
        P[p.k] = { k: p.k, nu: p.nu, nv: p.nv, flip: p.f, pos: pos, ao: ao, step: head.s };
      });
      var h = 0, w = 0, dz = 0; Object.keys(P).forEach(function (k) { var x = P[k].pos; for (var i = 0; i < x.length; i += 3) { h = Math.max(h, x[i + 1]); w = Math.max(w, Math.abs(x[i])); dz = Math.max(dz, Math.abs(x[i + 2])); } });
      return { id: id, panels: P, h: h, w: w * 2, d: dz * 2 };
    });
    return cache[id];
  }

  /* ---------- Geometría de un panel ---------- */
  function panelGeo(p) {
    var nu = p.nu, nv = p.nv, c = nu * nv, pos = new Float32Array(c * 3), uv = new Float32Array(c * 2), mm = new Float32Array(c * 2), idx = new Uint32Array((nu - 1) * (nv - 1) * 6), k = 0;
    for (var i = 0; i < c * 3; i++) pos[i] = p.pos[i] * MM;
    for (var j = 0; j < nv; j++) for (i = 0; i < nu; i++) { var a = i + j * nu; uv[a * 2] = i / (nu - 1); uv[a * 2 + 1] = j / (nv - 1); mm[a * 2] = i * p.step; mm[a * 2 + 1] = j * p.step; }
    for (j = 0; j < nv - 1; j++) for (i = 0; i < nu - 1; i++) {
      a = i + j * nu; var b = a + 1, d = a + nu, e = d + 1;
      if (p.flip) { idx[k++] = a; idx[k++] = e; idx[k++] = b; idx[k++] = a; idx[k++] = d; idx[k++] = e; } else { idx[k++] = a; idx[k++] = b; idx[k++] = e; idx[k++] = a; idx[k++] = e; idx[k++] = d; }
    }
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    g.setAttribute('mm', new T.BufferAttribute(mm, 2)); g.setAttribute('ao', new T.BufferAttribute(p.ao, 1));
    g.setIndex(new T.BufferAttribute(idx, 1)); g.computeVertexNormals();
    return g;
  }

  /* ---------- Relieve fino: termosellado, zip y costuras ---------- */
  function detailMap(wmm, hmm, o) {
    var S = 5, W = Math.min(1024, Math.round(wmm * S)), H = Math.round(hmm * S), h = new Float32Array(W * H), x, y;
    function bump(y0, sig, amp, x0, x1) { for (y = Math.max(0, Math.floor((hmm - y0 - 4 * sig) * S)); y < Math.min(H, (hmm - y0 + 4 * sig) * S); y++) { var d = (hmm - y / S) - y0, g = amp * Math.exp(-d * d / (2 * sig * sig)); for (x = Math.round((x0 || 0) * S); x < Math.min(W, Math.round((x1 || wmm) * S)); x++) h[y * W + x] += g; } }
    if (o.crimp) for (y = 0; y < o.crimp * S; y++) for (x = 0; x < W; x++) h[y * W + x] += 0.10 * Math.sin((y / S) * Math.PI * 2 / 1.35) * Math.min(1, y / 4) * Math.min(1, (o.crimp * S - y) / 4);
    if (o.zip) { var z = o.zip; bump(z + 2.6, 0.55, 0.42, 6, wmm - 6); bump(z, 0.7, -0.22, 6, wmm - 6); bump(z - 2.6, 0.55, 0.42, 6, wmm - 6); bump(z + 7, 0.35, 0.16, 5, wmm - 5); bump(z - 7, 0.35, 0.16, 5, wmm - 5); }
    if (o.side) for (y = 0; y < H; y++) for (x = 0; x < W; x++) { var e = Math.min(x, W - 1 - x) / S; h[y * W + x] += 0.32 * (1 / (1 + Math.exp((e - o.side) * 5))) * -1 + (e < o.side ? 0.03 * Math.sin((x / S + (hmm - y / S)) * Math.PI * 2 / 1.6) : 0); }
    if (o.seam) for (y = Math.round(o.crimp * S); y < H; y++) for (x = 0; x < W; x++) { var q = Math.abs(x / S - wmm / 2); if (q < 9) h[y * W + x] += 0.3 / (1 + Math.exp((q - 5) * 5)); }
    var c = document.createElement('canvas'); c.width = W; c.height = H; var g = c.getContext('2d'), im = g.createImageData(W, H), D = im.data;
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var i = y * W + x, dx = (h[y * W + Math.min(W - 1, x + 1)] - h[y * W + Math.max(0, x - 1)]) * S / 2, dy = (h[Math.max(0, y - 1) * W + x] - h[Math.min(H - 1, y + 1) * W + x]) * S / 2, l = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      D[i * 4] = 127.5 - dx * l * 127.5; D[i * 4 + 1] = 127.5 - dy * l * 127.5; D[i * 4 + 2] = 127.5 + l * 127.5; D[i * 4 + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    var t = new T.CanvasTexture(c); t.anisotropy = 8; return t;
  }

  /* ---------- Materiales ---------- */
  var FIN = { kraft: { r: 0.78, m: 0, f: 0.55, c: 0 }, mate: { r: 0.52, m: 0, f: 0.06, c: 0 }, metal: { r: 0.30, m: 1, f: 0.05, c: 0 } };
  function bagUniforms(kraft) {
    return { uK: { value: kraft }, uA: { value: new T.Color(1, 1, 1) }, uB: { value: new T.Color(1, 1, 1) }, uPA: { value: new T.Vector3(0.8, 0, 0.5) }, uPB: { value: new T.Vector3(0.8, 0, 0.5) }, uWipe: { value: 1 }, uH: { value: 2.2 } };
  }
  function patchBag(m, U) {
    m.onBeforeCompile = function (s) {
      Object.keys(U).forEach(function (k) { s.uniforms[k] = U[k]; });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float ao; attribute vec2 mm; varying float vAo; varying vec2 vMm; varying float vY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAo=ao; vMm=mm; vY=position.y;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D uK; uniform vec3 uA,uB,uPA,uPB; uniform float uWipe,uH; varying float vAo; varying vec2 vMm; varying float vY; float gW; float gN;')
        .replace('#include <map_fragment>', [
          'gN=texture2D(uK,vMm/72.).r-.5; float n2=texture2D(uK,vMm/410.+.37).r-.5;',
          'float fr=uWipe*1.16-.08; gW=smoothstep(-.010,.010,fr-vY/uH+n2*.022);',
          'float fA=uPA.z*(gN*1.05+n2*.42), fB=uPB.z*(gN*1.05+n2*.42);',
          'diffuseColor.rgb=mix(uB*(1.+fB),uA*(1.+fA),gW);'].join('\n'))
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(mix(uPB.x,uPA.x,gW)+gN*.12,.05,1.);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mix(uPB.y,uPA.y,gW);')
        .replace('#include <aomap_fragment>', 'float aoK=mix(.30,1.,smoothstep(0.,.85,vAo)); reflectedLight.indirectDiffuse*=aoK; reflectedLight.indirectSpecular*=aoK; reflectedLight.directDiffuse*=mix(.72,1.,vAo); if(uWipe<1.){float ed=1.-smoothstep(0.,.03,abs(fr-vY/uH+n2*.022)); reflectedLight.indirectDiffuse+=vec3(1.,.93,.82)*ed*.22;}');
    };
    return m;
  }

  /* ---------- Etiqueta: malla pegada a la bolsa ---------- */
  function sampler(p) {
    var nu = p.nu, nv = p.nv, st = p.step, P = p.pos;
    return function (arr, w, u, v, out) { // u,v en mm
      var x = clamp(u / st, 0, nu - 1.001), y = clamp(v / st, 0, nv - 1.001), i = x | 0, j = y | 0, a = x - i, b = y - j, k = i + j * nu;
      for (var c = 0; c < w; c++) out[c] = (arr[k * w + c] * (1 - a) + arr[(k + 1) * w + c] * a) * (1 - b) + (arr[(k + nu) * w + c] * (1 - a) + arr[(k + nu + 1) * w + c] * a) * b;
      return out;
    };
  }
  function smoothPanel(p, n) {
    var a = p.pos.slice(), nu = p.nu, nv = p.nv, b;
    for (var q = 0; q < n; q++) { b = a.slice(); for (var j = 1; j < nv - 1; j++) for (var i = 1; i < nu - 1; i++) for (var c = 0; c < 3; c++) { var k = (i + j * nu) * 3 + c; b[k] = (a[k] * 2 + a[k - 3] + a[k + 3] + a[k - nu * 3] + a[k + nu * 3]) / 6; } a = b; }
    return a;
  }
  function stickerPatch(shadow) {
    return function (m, U) {
      m.onBeforeCompile = function (s) {
        Object.keys(U).forEach(function (k) { s.uniforms[k] = U[k]; });
        s.vertexShader = s.vertexShader
          .replace('#include <common>', '#include <common>\nattribute vec3 tang; attribute float ao; varying float vAo; uniform float uPeel,uW,uR; uniform vec3 uN,uT;')
          .replace('#include <beginnormal_vertex>', 'vec3 nB=normal; vec3 tB=tang; float sx=uv.x*uW, dP=max(0.,sx-uPeel*(uW+.02)); float an=min(dP/uR,5.6); if(dP>0.){nB=uN;tB=uT;} vec3 objectNormal=normalize(nB*cos(an)-tB*sin(an));\n#ifdef USE_TANGENT\nvec3 objectTangent=vec3(tangent.xyz);\n#endif')
          .replace('#include <begin_vertex>', 'vec3 transformed=position; vAo=ao; {vec3 nB=normal; float dP=max(0.,uv.x*uW-uPeel*(uW+.02)); float an=min(dP/uR,5.6); if(dP>0.){ float q=min(1.,dP/.12); transformed+=uT*(sin(an)*uR-min(dP,5.6*uR))+mix(nB,uN,q)*((1.-cos(an))*uR+.004); } }');
        s.fragmentShader = s.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying float vAo; uniform sampler2D mapB; uniform float uMix;')
          .replace('#include <map_fragment>', shadow ? 'diffuseColor.a*=texture2D(map,vUv).a*' + shadow + ';diffuseColor.rgb=vec3(0.);' : 'vec4 tA=mapTexelToLinear(texture2D(map,vUv)),tB=mapTexelToLinear(texture2D(mapB,vUv)); vec4 tx=mix(tB,tA,uMix); if(!gl_FrontFacing) tx.rgb=vec3(.80,.76,.68); diffuseColor*=tx;')
          .replace('#include <aomap_fragment>', shadow ? '' : 'float aoK=mix(.45,1.,smoothstep(0.,.85,vAo)); reflectedLight.indirectDiffuse*=aoK; reflectedLight.indirectSpecular*=aoK;');
      };
      return m;
    };
  }
  function stickerGeo(bag, panel, w, h, cv, grow) {
    var p = bag.src.panels[panel], smp = sampler(p), sm = bag.smooth[panel], nrm = bag.nrm[panel], back = panel === 'back';
    var pw = (p.nu - 1) * p.step, k = bag.k, nx = Math.max(10, Math.round(w / 2.6)), ny = Math.max(10, Math.round(h / 2.6)), c = (nx + 1) * (ny + 1);
    var pos = new Float32Array(c * 3), uv = new Float32Array(c * 2), tg = new Float32Array(c * 3), ao = new Float32Array(c), idx = [], r = [0, 0, 0], s = [0, 0, 0], n = [0, 0, 0], e = [0], W = w * (grow || 1), H = h * (grow || 1);
    for (var j = 0; j <= ny; j++) for (var i = 0; i <= nx; i++) {
      var a = i + j * (nx + 1), lu = (i / nx - 0.5) * W / k, u = pw / 2 + (back ? -lu : lu), v = (cv + (j / ny - 0.5) * H) / k;
      smp(p.pos, 3, u, v, r); smp(sm, 3, u, v, s); smp(nrm, 3, u, v, n); smp(p.ao, 1, u, v, e);
      var d = (s[0] - r[0]) * n[0] + (s[1] - r[1]) * n[1] + (s[2] - r[2]) * n[2], up = Math.max(0, 0.32 - d) + (grow ? -0.12 : 0);
      pos[a * 3] = (s[0] + n[0] * up) * MM; pos[a * 3 + 1] = (s[1] + n[1] * up) * MM; pos[a * 3 + 2] = (s[2] + n[2] * up) * MM;
      uv[a * 2] = i / nx; uv[a * 2 + 1] = j / ny; ao[a] = e[0];
    }
    for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) { a = i + j * (nx + 1); idx.push(a, a + 1, a + nx + 2, a, a + nx + 2, a + nx + 1); }
    for (j = 0; j <= ny; j++) for (i = 0; i <= nx; i++) { a = i + j * (nx + 1); var i0 = (Math.max(0, i - 1) + j * (nx + 1)) * 3, i1 = (Math.min(nx, i + 1) + j * (nx + 1)) * 3, X = pos[i1] - pos[i0], Y = pos[i1 + 1] - pos[i0 + 1], Z = pos[i1 + 2] - pos[i0 + 2], L = Math.sqrt(X * X + Y * Y + Z * Z) || 1; tg[a * 3] = X / L; tg[a * 3 + 1] = Y / L; tg[a * 3 + 2] = Z / L; }
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setAttribute('tang', new T.BufferAttribute(tg, 3)); g.setAttribute('ao', new T.BufferAttribute(ao, 1)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  }

  /* =========================================================
     BOLSA
     ========================================================= */
  function Bag(st, src) {
    var me = this; this.st = st; this.src = src; this.k = 1; this.group = new T.Group(); this.body = new T.Group(); this.group.add(this.body);
    this.U = bagUniforms(st.kraft); this.nrm = {}; this.smooth = {}; this.meshes = {}; this.tex = [];
    this.U.uH.value = src.h * MM;
    var P = src.panels;
    Object.keys(P).forEach(function (k) {
      var g = panelGeo(P[k]);
      if (k === 'front' || k === 'back') { me.nrm[k] = g.attributes.normal.array; me.smooth[k] = smoothPanel(P[k], 26); }
      var m;
      if (k === 'tie') m = new T.MeshStandardMaterial({ roughness: 0.55, side: T.DoubleSide });
      else m = patchBag(new T.MeshStandardMaterial({ color: 0xffffff, side: T.DoubleSide }), me.U);
      var ms = new T.Mesh(g, m); ms.castShadow = ms.receiveShadow = true; me.meshes[k] = ms; me.body.add(ms);
    });
    this.valve = null; this.detailKey = '';
    this.stk = {};
  }
  Bag.prototype.detail = function (o) {
    var P = this.src.panels, key = JSON.stringify(o); if (key === this.detailKey) return; this.detailKey = key;
    this.tex.forEach(function (t) { t.dispose(); }); this.tex = [];
    var hmm = (P.front.nv - 1) * 2, wmm = (P.front.nu - 1) * 2, doy = this.src.id === 'doypack', me = this;
    function set(k, t) { var m = me.meshes[k]; if (!m) return; m.material.normalMap = t; m.material.normalScale = new T.Vector2(1, 1); m.material.needsUpdate = true; }
    var zip = o.zip ? (doy ? hmm - 33 : hmm - 20) : 0;
    var f = detailMap(wmm, hmm, { crimp: 10, zip: zip, side: doy ? 6 : 0 }), b = detailMap(wmm, hmm, { crimp: 10, zip: doy ? zip : 0, side: doy ? 6 : 0, seam: !doy });
    this.tex.push(f, b); set('front', f); set('back', b);
    if (P.right) { var s = detailMap((P.right.nu - 1) * 2, hmm, { crimp: 10 }); this.tex.push(s); set('right', s); set('left', s); }
    if (this.valve) { this.body.remove(this.valve); this.valve.geometry.dispose(); this.valve = null; }
    if (o.valvula) this.valve = this.makeValve();
  };
  Bag.prototype.valveY = function () { var hmm = (this.src.panels.front.nv - 1) * 2; return this.src.id === 'doypack' ? hmm - 57 : hmm - 42; };
  Bag.prototype.makeValve = function () {
    var p = this.src.panels.front, smp = sampler(p), sm = smoothPanel(p, 40), nrm = this.nrm.front, R = 10.5, nr = 26, na = 56, pos = [], uv = [], mm = [], ao = [], idx = [], s = [0, 0, 0], n = [0, 0, 0], e = [0], cu = (p.nu - 1), cv = this.valveY(), i, j;
    function hgt(r) { // relieve de la válvula en mm
      var q = r / R, h = 0.16;
      h += 1.0 * Math.exp(-Math.pow((q - 0.88) / 0.055, 2)); h += 0.55 * (1 / (1 + Math.exp((q - 0.60) * 38))); h += 0.22 * Math.exp(-Math.pow((q - 0.56) / 0.035, 2)); h -= 0.75 * Math.exp(-Math.pow(q / 0.07, 2));
      return q > 0.99 ? -0.15 : h;
    }
    for (i = 0; i <= nr; i++) for (j = 0; j <= na; j++) {
      var r = R * i / nr, a = j / na * Math.PI * 2, u = cu + Math.cos(a) * r, v = cv + Math.sin(a) * r;
      smp(sm, 3, u, v, s); smp(nrm, 3, cu, cv, n); smp(p.ao, 1, u, v, e); var h = hgt(r) + 0.35;
      pos.push((s[0] + n[0] * h) * MM, (s[1] + n[1] * h) * MM, (s[2] + n[2] * h) * MM); uv.push(0.5, 0.5); mm.push(u, v); ao.push(e[0] * (Math.abs(r / R - 0.74) < 0.09 ? 0.75 : 1) * (r < 0.8 ? 0.2 : 1));
    }
    for (i = 0; i < nr; i++) for (j = 0; j < na; j++) { a = i * (na + 1) + j; idx.push(a, a + na + 1, a + na + 2, a, a + na + 2, a + 1); }
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('mm', new T.Float32BufferAttribute(mm, 2)); g.setAttribute('ao', new T.Float32BufferAttribute(ao, 1)); g.setIndex(idx); g.computeVertexNormals();
    var m = new T.Mesh(g, patchBag(new T.MeshStandardMaterial({ side: T.DoubleSide }), this.U)); m.castShadow = m.receiveShadow = true; this.body.add(m); return m;
  };
  Bag.prototype.color = function (hex, tex, wipe) {
    var U = this.U, F = FIN[tex] || FIN.mate;
    if (wipe) { U.uB.value.copy(U.uA.value); U.uPB.value.copy(U.uPA.value); U.uWipe.value = 0; } else U.uWipe.value = 1;
    U.uA.value.copy(lin(hex)); if (this.meshes.tie) { var tc = lin(hex), l = (tc.r + tc.g + tc.b) / 3; this.meshes.tie.material.color.copy(tc).multiplyScalar(l < 0.08 ? 2.2 : 0.86); } U.uPA.value.set(F.r, F.m, F.f * (tex === 'kraft' && U.uA.value.g > 0.55 ? 0.34 : 1));
  };
  Bag.prototype.size = function (hmm) { this.k = hmm / ((this.src.panels.front.nv - 1) * 2 + (this.src.id === 'fuelle' ? 24 : 0)); this.body.scale.setScalar(this.k); };
  Bag.prototype.sticker = function (panel, o) {
    var S = this.stk[panel], me = this;
    if (!o) { if (S) { S.mesh.visible = S.sh.visible = false; } return; }
    if (!S) {
      S = this.stk[panel] = { U: { uPeel: { value: 1 }, uW: { value: 1 }, uR: { value: 0.16 }, uN: { value: new T.Vector3(0, 0, panel === 'back' ? -1 : 1) }, uT: { value: new T.Vector3(panel === 'back' ? -1 : 1, 0, 0) }, mapB: { value: null }, uMix: { value: 1 } } };
      S.mat = stickerPatch(0)(new T.MeshPhysicalMaterial({ transparent: true, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, alphaTest: 0.02, reflectivity: 0.18, color: new T.Color(1.09, 1.09, 1.09) }), S.U);
      S.smat = stickerPatch('.42')(new T.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), S.U);
      S.mesh = new T.Mesh(new T.BufferGeometry(), S.mat); S.mesh.receiveShadow = true; S.mesh.renderOrder = 3; S.sh = new T.Mesh(new T.BufferGeometry(), S.smat); S.sh.renderOrder = 2;
      this.body.add(S.sh); this.body.add(S.mesh);
    }
    S.mesh.visible = true; S.sh.visible = !o.clear;
    var gk = [o.w, o.h, o.y, this.k].map(function (v) { return v.toFixed(2); }).join();
    if (gk !== S.gk) { S.gk = gk; S.mesh.geometry.dispose(); S.sh.geometry.dispose(); S.mesh.geometry = stickerGeo(this, panel, o.w, o.h, o.y); S.sh.geometry = stickerGeo(this, panel, o.w, o.h, o.y - 0.5, 1 + 7 / Math.min(o.w, o.h)); S.U.uW.value = o.w / this.k * MM; }
    if (o.canvas && o.canvas !== S.cv) {
      var t = new T.CanvasTexture(o.canvas); t.encoding = T.sRGBEncoding; t.anisotropy = me.st.aniso; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter;
      if (S.old) S.old.dispose(); S.old = S.tex; S.tex = t; S.cv = o.canvas; S.mat.map = t; S.U.mapB.value = S.old || t; S.U.uMix.value = S.old && o.fade ? 0 : 1; S.mat.needsUpdate = !S.old;
    }
    var sk = o.shape; if (sk !== S.sk) { S.sk = sk; if (S.smat.map) S.smat.map.dispose(); S.smat.map = new T.CanvasTexture(shapeShadow(o.shape, o.w / o.h)); S.smat.needsUpdate = true; }
    var foil = o.papel === 'plata'; S.mat.metalness = foil ? 0.72 : 0; S.mat.roughness = foil ? 0.36 : (o.brillo ? 0.30 : 0.70); S.mat.clearcoat = o.brillo ? 0.85 : 0; S.mat.clearcoatRoughness = 0.08;
    S.o = o; return S;
  };
  function shapeShadow(shape, asp) {
    var c = document.createElement('canvas'); c.width = 256; c.height = Math.max(64, Math.round(256 / asp)); var x = c.getContext('2d'), m = 11; x.filter = 'blur(5px)'; x.fillStyle = '#000'; x.beginPath();
    if (shape === 'round') x.ellipse(c.width / 2, c.height / 2, c.width / 2 - m, c.height / 2 - m, 0, 0, 7); else x.rect(m, m, c.width - 2 * m, c.height - 2 * m); x.fill(); return c;
  }

  /* =========================================================
     ESTUDIO
     ========================================================= */
  function Studio(canvas, opt) {
    this.canvas = canvas; this.opt = opt; this.tw = []; this.bags = []; this.main = null; this.running = false; this.dead = false;
    this.cam = { az: -0.5, el: 0.10, dist: 12, ty: 1.1, tx: 0 }; this.drag = { az: 0, el: 0, v: 0, on: false }; this.par = { x: 0, y: 0, tx: 0, ty: 0 };
    this.area = { l: 0, r: 0, t: 0, b: 0 }; this.idle = 1; this.escena = 'estudio'; this.shotName = ''; this.time = 0; this.manual = false;
  }
  Studio.supported = function () { try { var c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; } };
  var P = Studio.prototype;
  P.init = function () {
    var me = this;
    return loadScript(this.opt.three).then(function () {
      T = window.THREE;
      if (!T.__msc) { T.__msc = 1; T.ShaderChunk.tonemapping_pars_fragment = T.ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\(\s*vec3 color\s*\)\s*\{[^}]*\}/, 'vec3 CustomToneMapping( vec3 color ) { color*=toneMappingExposure; vec3 k=vec3(.76); return mix(color, k+(1.-k)*(1.-exp(-(color-k)/(1.-k))), step(k,color)); }'); }
      var R = me.R = new T.WebGLRenderer({ canvas: me.canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
      R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.CustomToneMapping; R.toneMappingExposure = 0.86; R.shadowMap.enabled = true; R.shadowMap.type = T.VSMShadowMap; R.setClearColor(0, 0);
      me.aniso = Math.min(8, R.capabilities.getMaxAnisotropy());
      me.scene = new T.Scene(); me.camera = new T.PerspectiveCamera(22, 1, 0.5, 60); me.stage = new T.Group(); me.scene.add(me.stage);
      me.lights(); me.floor(); me.input();
      me.canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); me.stop(); if (me.opt.onLost) me.opt.onLost(); });
      return new Promise(function (ok, no) { new T.TextureLoader().load(me.opt.base + 'kraft.webp', function (t) { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = me.aniso; me.kraft = t; ok(); }, undefined, no); });
    });
  };
  P.envScene = function (dark) {
    var s = new T.Scene(), box = new T.Mesh(new T.BoxGeometry(20, 12, 20), new T.MeshBasicMaterial({ color: new T.Color().setScalar(dark ? 0.035 : 0.27), side: T.BackSide })); box.position.y = 4; s.add(box);
    var fl = new T.Mesh(new T.PlaneGeometry(20, 20), new T.MeshBasicMaterial({ color: new T.Color().setScalar(dark ? 0.03 : 0.42) })); fl.rotation.x = -Math.PI / 2; fl.position.y = -1.9; s.add(fl);
    function soft(x, y, z, w, h, i, c) { var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c || '#fff').multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 1, 0); s.add(m); }
    if (dark) { soft(-7, 3.5, 2, 1.4, 7, 9); soft(7.5, 3, -2, 1.2, 7, 12, '#ffe3c2'); soft(0, 9, 1, 6, 2, 2.6); }
    else { soft(-7, 4, 3.5, 4.2, 6.5, 5.2, '#fffaf2'); soft(7.5, 3, 2, 1.8, 6, 2.2, '#f2f6ff'); soft(0, 9.4, 1, 8, 5, 2.4); soft(2, 2.5, 9, 2.4, 1.6, 0.8); }
    return s;
  };
  P.lights = function () {
    var g = new T.PMREMGenerator(this.R); this.env = { claro: g.fromScene(this.envScene(false), 0.035).texture, noche: g.fromScene(this.envScene(true), 0.03).texture }; g.dispose();
    var k = this.key = new T.DirectionalLight(0xfffaf4, 0.80); k.position.set(-4.6, 7.4, 5.0); k.castShadow = true; k.shadow.mapSize.set(512, 512); k.shadow.bias = -0.0008; k.shadow.normalBias = 0.03; k.shadow.radius = 11;
    var c = k.shadow.camera; c.left = -3.6; c.right = 3.6; c.top = 3.8; c.bottom = -2.2; c.near = 1; c.far = 16; k.target.position.set(0, 0.8, 0); this.scene.add(k, k.target);
    var r = this.rim = new T.DirectionalLight(0xffffff, 0.18); r.position.set(4, 3, -4); this.scene.add(r);
    this.scene.environment = this.env.claro;
  };
  P.floor = function () {
    this.sm = new T.ShadowMaterial({ opacity: 0.20 }); var f = this.ground = new T.Mesh(new T.PlaneGeometry(40, 40), this.sm); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; this.scene.add(f);
  };
  P.blob = function (w, d) {
    var c = document.createElement('canvas'); c.width = 256; c.height = 256; var x = c.getContext('2d'); x.filter = 'blur(13px)'; x.fillStyle = 'rgba(28,18,12,.62)'; x.beginPath(); x.rect(62, 62, 132, 132); x.fill(); x.filter = 'blur(4px)'; x.fillStyle = 'rgba(20,12,8,.6)'; x.beginPath(); x.rect(74, 74, 108, 108); x.fill();
    var m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, opacity: 0.6 })); m.rotation.x = -Math.PI / 2; m.position.y = 0.002; m.scale.set(w * 2.2, d * 2.2, 1); m.renderOrder = 1; return m;
  };
  P.table = function () {
    if (this.wood) return this.wood;
    var c = document.createElement('canvas'); c.width = 2048; c.height = 1024; var x = c.getContext('2d'), r = rng(9), i; x.fillStyle = '#80593A'; x.fillRect(0, 0, 2048, 1024);
    for (var b = 0; b < 5; b++) { x.fillStyle = 'rgba(' + (r() < 0.5 ? '60,32,16,' : '190,130,84,') + (0.06 + r() * 0.12) + ')'; x.fillRect(0, b * 205, 2048, 205); for (i = 0; i < 170; i++) { var y0 = b * 205 + r() * 205; x.strokeStyle = 'rgba(' + (r() < 0.6 ? '58,30,14,' : '205,150,102,') + (0.05 + r() * 0.16) + ')'; x.lineWidth = 0.5 + r() * 2; x.beginPath(); x.moveTo(-10, y0); for (var q = 0; q < 7; q++) x.quadraticCurveTo(q * 300 + 150, y0 + (r() - 0.5) * 9, q * 300 + 300, y0 + (r() - 0.5) * 6); x.stroke(); } x.fillStyle = 'rgba(25,12,6,.55)'; x.fillRect(0, b * 205, 2048, 2.5); }
    var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = this.aniso; t.wrapS = T.RepeatWrapping; t.repeat.set(1.6, 1);
    var m = new T.Mesh(new T.BoxGeometry(22, 0.3, 7.4), [0, 0, 1, 0, 1, 0].map(function (k) { return new T.MeshStandardMaterial({ map: t, roughness: 0.42, color: k ? 0xffffff : 0x777777 }); })); m.position.set(0, -0.152, 0.7); m.receiveShadow = true; m.visible = false; this.scene.add(m); return (this.wood = m);
  };
  P.setEscena = function (id) {
    this.escena = id; var n = id === 'noche', b = id === 'barra';
    this.scene.environment = n ? this.env.noche : this.env.claro; this.key.intensity = n ? 0.86 : b ? 0.85 : 0.80; this.rim.intensity = n ? 0.55 : 0.18; this.key.color.set(b ? 0xffe9cf : n ? 0xffeedd : 0xfffaf4);
    this.table().visible = b; this.ground.visible = !b; this.sm.opacity = n ? 0.5 : 0.20; this.dirty();
  };

  /* ---------- Reloj, tweens ---------- */
  P.now = function () { return this.manual ? this.time : performance.now(); };
  P.tween = function (ms, fn, ease, delay, key) {
    var me = this; if (reduce) { ms = Math.min(ms, 1); delay = 0; }
    if (key) this.tw = this.tw.filter(function (t) { if (t.key === key) { t.ok(); return false; } return true; });
    return new Promise(function (ok) { me.tw.push({ t0: me.now() + (delay || 0), ms: ms, fn: fn, e: ease || E.io, ok: ok, key: key }); me.start(); });
  };
  P.start = function () { if (this.running || this.dead || !this.R) return; this.running = true; this.last = this.now(); var me = this; if (!this.manual) requestAnimationFrame(function f() { if (!me.running) return; me.frame(); requestAnimationFrame(f); }); };
  P.stop = function () { this.running = false; };
  P.dirty = function () { this.need = true; this.start(); };
  P.visible = function (v) { this.vis = v; if (v) { this.dirty(); } };
  P.frame = function () {
    var t = this.now(), raw = t - this.last, dt = Math.min(60, raw); this.last = t; this.ritmo(raw);
    if (this.vis === false && !this.manual) return;
    var me = this, done = []; this.tw.slice().forEach(function (w) { var k = clamp((t - w.t0) / Math.max(1, w.ms), 0, 1); if (t < w.t0) return; w.fn(w.e(k), k); if (k >= 1) done.push(w); });
    if (done.length) { this.tw = this.tw.filter(function (w) { return done.indexOf(w) < 0; }); done.forEach(function (w) { w.ok(); }); }
    var D = this.drag; if (!D.on) { D.az += D.v * dt; D.v *= Math.pow(0.994, dt); if (this.tw.length === 0 && Math.abs(D.v) < 1e-5) D.v = 0; }
    this.par.x += (this.par.tx - this.par.x) * Math.min(1, dt * 0.005); this.par.y += (this.par.ty - this.par.y) * Math.min(1, dt * 0.005);
    this.render(t);
  };
  /* Si el dispositivo va justo, baja la resolución poco a poco en vez de ir a tirones */
  P.ritmo = function (ms) {
    if (this.manual || this.vis === false || document.hidden || ms > 900) { this.nf = 0; this.sf = 0; return; }
    this.nf = (this.nf || 0) + 1; this.sf = (this.sf || 0) + ms; if (this.nf < 24) return; var m = this.sf / this.nf; this.nf = this.sf = 0;
    var q = this.q || 1; if (m > 30 && q > 0.5) { this.q = Math.max(0.5, q * 0.8); this.calidad(); }
  };
  P.calidad = function () { this.R.setPixelRatio(Math.max(0.75, Math.min(window.devicePixelRatio || 1, this.W < 700 ? 2 : 1.75) * (this.q || 1))); this.R.setSize(this.W, this.H, false); this.need = true; };
  P.render = function (t) {
    if (this.lost) return; var c = this.cam, D = this.drag, sway = reduce || D.on ? 0 : Math.sin((t || 0) * 0.00055) * 0.055 * this.idle;
    this.stage.rotation.y = c.az + D.az + sway + this.par.x * 0.10;
    var el = clamp(c.el + D.el + this.par.y * 0.03, -0.02, 0.7);
    this.camera.position.set(c.tx, c.ty + Math.sin(el) * c.dist, Math.cos(el) * c.dist); this.camera.lookAt(c.tx, c.ty, 0);
    this.R.render(this.scene, this.camera);
  };
  P.resize = function () {
    var r = this.canvas.parentNode.getBoundingClientRect(), w = Math.max(2, r.width), h = Math.max(2, r.height); if (!this.R) return;
    this.W = w; this.H = h; this.calidad(); this.project(); if (this.shotName) this.shot(this.shotName, { ms: 0 }); this.need = true; if (!this.running) this.start(); this.render(this.now());
  };
  P.project = function () { // desplaza el centro para dejar sitio al panel
    var a = this.area; this.camera.aspect = this.W / this.H; this.camera.clearViewOffset();
    var dx = (a.r - a.l) / 2, dy = (a.b - a.t) / 2; if (dx || dy) this.camera.setViewOffset(this.W, this.H, dx, dy, this.W, this.H); this.camera.updateProjectionMatrix();
  };
  P.setArea = function (a, ms) { var me = this, f = Object.assign({}, this.area); return this.tween(ms || 0, function (k) { ['l', 'r', 't', 'b'].forEach(function (x) { me.area[x] = lerp(f[x], a[x] || 0, k); }); me.project(); }, E.io, 0, 'area'); };

  /* ---------- Planos de cámara ---------- */
  P.fitDist = function (h, w, area) { var a = area || this.areaTo || this.area, H = this.H, vh = Math.max(120, H - a.t - a.b), vw = Math.max(120, this.W - a.l - a.r), tan = Math.tan(this.camera.fov * Math.PI / 360) * 2; return Math.max(h * (H / vh) / tan, w * (H / vw) / tan); };
  P.shotData = function (n) {
    var b = this.main, h = b ? b.src.h * b.k * MM : 2.2, w = b ? b.src.w * b.k * MM : 1.4, L = this.spec && this.spec.label, g = this.gamaBox, small = this.W < 700;
    switch (n) {
      case 'intro': return { az: -0.42, el: 0.075, ty: h * 0.49, d: this.fitDist(h * 1.30, w * 1.75) };
      case 'marca': return { az: -0.30, el: 0.085, ty: h * 0.49, d: this.fitDist(h * (small ? 1.22 : 1.34), w * 1.5) };
      case 'bolsa': return { az: -0.62, el: 0.15, ty: h * 0.48, d: this.fitDist(h * (small ? 1.25 : 1.42), w * 1.6) };
      case 'etiqueta': var ly = L ? L.y * MM : h * 0.4; return { az: -0.13, el: 0.05, ty: lerp(ly, h * 0.5, 0.8), d: this.fitDist(h * (small ? 1.06 : 1.17), Math.max((L ? L.w : 100) * MM * 1.3, w * 1.15)) };
      case 'cafe': return { az: 0.30, el: 0.24, ty: h * 0.40, d: this.fitDist(h * (small ? 1.3 : 1.52), w * 1.9) };
      case 'dorso': return { az: Math.PI - 0.22, el: 0.07, ty: h * 0.49, d: this.fitDist(h * (small ? 1.2 : 1.28), w * 1.5) };
      case 'gama': return { az: -0.20, el: 0.11, ty: (g ? g.h : h) * 0.46, d: this.fitDist((g ? g.h : h) * 1.34, (g ? g.w : w) * 1.16) };
    }
  };
  P.shot = function (n, o) {
    o = o || {}; this.shotName = n; var s = this.shotData(n), c = this.cam, f = Object.assign({}, c), D = this.drag, d0 = D.az % (Math.PI * 2), e0 = D.el, me = this; D.v = 0; if (d0 > Math.PI) d0 -= Math.PI * 2; if (d0 < -Math.PI) d0 += Math.PI * 2;
    var az = s.az; while (az - f.az > Math.PI + 0.01) az -= Math.PI * 2; while (az - f.az < -Math.PI - 0.01) az += Math.PI * 2;
    function put(k) { c.az = lerp(f.az, az, k); c.el = lerp(f.el, s.el, k); c.ty = lerp(f.ty, s.ty, k); c.dist = lerp(f.dist, s.d, k); if (!o.keep) { D.az = d0 * (1 - k); D.el = e0 * (1 - k); } }
    if (o.ms === 0) { put(1); this.dirty(); return Promise.resolve(); }
    return this.tween(o.ms || 1250, put, E.io, o.delay, 'shot');
  };

  /* ---------- Entrada: arrastrar para girar ---------- */
  P.input = function () {
    var me = this, D = this.drag, c = this.canvas, px = 0, py = 0, pt = 0;
    c.addEventListener('pointerdown', function (e) { if (e.button) return; D.on = true; D.v = 0; px = e.clientX; py = e.clientY; pt = performance.now(); try { c.setPointerCapture(e.pointerId); } catch (x) {} c.classList.add('is-drag'); if (me.opt.onDrag) me.opt.onDrag(); me.dirty(); });
    c.addEventListener('pointermove', function (e) {
      if (!D.on) return; var dx = e.clientX - px, dy = e.clientY - py, t = performance.now(), dt = Math.max(4, t - pt); D.az += dx * 0.0085; if (e.pointerType === 'mouse') D.el = clamp(D.el + dy * 0.003, -0.12, 0.42); D.v = clamp(dx * 0.0085 / dt, -0.012, 0.012); px = e.clientX; py = e.clientY; pt = t;
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { c.addEventListener(n, function () { if (D.on && performance.now() - pt > 90) D.v = 0; D.on = false; c.classList.remove('is-drag'); }); });
    c.addEventListener('keydown', function (e) { var k = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (k) { e.preventDefault(); D.v = k * 0.0022; me.dirty(); } });
    if (!reduce && matchMedia('(hover: hover)').matches) window.addEventListener('pointermove', function (e) { me.par.tx = e.clientX / innerWidth * 2 - 1; me.par.ty = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  };

  /* =========================================================
     APLICAR UN DISEÑO
     ========================================================= */
  P.dress = function (bag, s, o) {
    o = o || {}; bag.size(s.alto); bag.detail({ zip: !!s.zip, valvula: !!s.valvula }); bag.color(s.color, s.textura, o.wipe);
    ['roll', 'cap1', 'cap2', 'tie'].forEach(function (k) { if (bag.meshes[k]) bag.meshes[k].visible = k === 'tie' ? !!s.lengueta : true; });
    var L = s.label; bag.sticker('front', L && { w: L.w, h: L.h, y: L.y, canvas: L.canvas, shape: L.shape, papel: L.papel, brillo: L.brillo, clear: L.papel === 'transparente', fade: o.fade });
    var B = s.back; if (B) bag.sticker('back', { w: B.w, h: B.h, y: B.y, canvas: B.canvas, shape: 'rect', papel: B.papel, brillo: L && L.brillo, clear: B.papel === 'transparente', fade: false });
  };
  P.addBag = function (src) {
    var b = new Bag(this, src), bl = this.blob(src.w * MM, Math.max(0.45, src.d * MM)); b.blob = bl; b.group.add(bl); this.stage.add(b.group); return b;
  };
  P.shadowFor = function (b) { var s = b.src; b.blob.scale.set(s.w * MM * b.k * (s.id === 'doypack' ? 1.72 : 2.0), Math.max(0.45, s.d * MM * (s.id === 'fuelle' ? 0.95 : 1)) * b.k * (s.id === 'doypack' ? 2.0 : 2.15), 1); };
  /* Diseño nuevo. modo: 'cut' | 'spin' | 'wipe' | 'soft' */
  P.set = function (s, mode) {
    var me = this, tok = this.tok = (this.tok || 0) + 1, prev = this.spec;
    return loadBag(this.opt.base, s.tipo).then(function (src) {
      if (tok !== me.tok) return; me.spec = s; var b = me.main, same = b && b.src.id === s.tipo;
      if (!b) { b = me.main = me.addBag(src); me.dress(b, s); me.shadowFor(b); me.dirty(); return; }
      if (mode === 'spin' || !same) return me.spin(src, s);
      var L0 = prev && prev.label, L1 = s.label, k0 = b.k; bagTween();
      function bagTween() {
        var geo = L0 && L1 && (Math.abs(L0.w - L1.w) + Math.abs(L0.h - L1.h) + Math.abs(L0.y - L1.y) > 0.5), siz = Math.abs(prev.alto - s.alto) > 0.5, wipe = mode === 'wipe' && (prev.color !== s.color || prev.textura !== s.textura);
        var from = L0 && Object.assign({}, b.stk.front && b.stk.front.o || L0);
        if (L1 && (geo || siz) && mode !== 'cut') {
          var mid = Object.assign({}, s, { label: Object.assign({}, L1, { w: from.w, h: from.h, y: from.y }), alto: prev.alto }); me.dress(b, mid, { wipe: wipe, fade: true });
          me.tween(520, function (k) { var a = lerp(prev.alto, s.alto, k); b.size(a); me.shadowFor(b); b.sticker('front', { w: lerp(from.w, L1.w, k), h: lerp(from.h, L1.h, k), y: lerp(from.y, L1.y, k), shape: L1.shape, papel: L1.papel, brillo: L1.brillo, clear: L1.papel === 'transparente' }); if (k >= 1 && s.back) b.sticker('back', { w: s.back.w, h: s.back.h, y: s.back.y, shape: 'rect', papel: s.back.papel, canvas: s.back.canvas, clear: s.back.papel === 'transparente' }); }, E.io, 0, 'geo');
          if (siz) me.reshot();
        } else { me.dress(b, s, { wipe: wipe, fade: mode !== 'cut' }); me.shadowFor(b); }
        if (wipe) me.tween(950, function (k) { b.U.uWipe.value = k; }, E.io, 0, 'wipe');
        var S = b.stk.front; if (S && S.U.uMix.value < 1) me.tween(360, function (k) { S.U.uMix.value = k; }, E.lin, 0, 'mix');
      }
      me.dirty();
    });
  };
  P.reshot = function () { if (this.shotName) this.shot(this.shotName, { ms: 700, keep: true }); };
  P.spin = function (src, s) { // giro completo: a mitad de vuelta cambia la bolsa
    var me = this, b = this.main, g = b.group, swapped = false; this.tw = this.tw.filter(function (t) { return ['geo', 'wipe', 'mix'].indexOf(t.key) < 0; });
    return this.tween(1150, function (k, raw) {
      if (!swapped && k >= 0.5) { swapped = true; if (b.src.id !== src.id) { me.kill(b); b = me.main = me.addBag(src); g = b.group; } me.dress(b, s); me.shadowFor(b); var S = b.stk.front; if (S) { S.U.uMix.value = 1; S.U.uPeel.value = 1; } me.reshot(); }
      g.rotation.y = k * Math.PI * 2; var q = Math.sin(raw * Math.PI); g.scale.set(1 - q * 0.05, 1 + q * 0.03, 1 - q * 0.05); g.position.y = q * 0.10; b.blob.material.opacity = 0.6 - q * 0.3; b.blob.position.y = 0.002 - g.position.y;
    }, E.io, 0, 'spin').then(function () { g.rotation.y = 0; g.scale.set(1, 1, 1); g.position.y = 0; b.blob.position.y = 0.002; });
  };
  P.kill = function (b) {
    this.stage.remove(b.group); b.group.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); b.tex.forEach(function (t) { t.dispose(); });
    Object.keys(b.stk).forEach(function (k) { var S = b.stk[k]; if (S.tex) S.tex.dispose(); if (S.old) S.old.dispose(); if (S.smat.map) S.smat.map.dispose(); }); if (b.blob.material.map) b.blob.material.map.dispose();
  };
  /* Pegar la etiqueta con un gesto */
  P.stick = function (delay) { var S = this.main && this.main.stk.front, me = this; if (!S) return Promise.resolve(); S.U.uPeel.value = 0; S.sh.visible = false; return this.tween(1050, function (k) { S.U.uPeel.value = k; if (k > 0.03) S.sh.visible = !(S.o && S.o.clear); }, E.io, delay || 0, 'peel'); };
  /* Entrada: la bolsa cae, se asienta y recibe su etiqueta */
  P.intro = function () {
    var me = this, b = this.main, g = b.group, S = b.stk.front, key = this.key, ki = key.intensity, bl = b.blob; this.shot('intro', { ms: 0 }); this.cam.az = -1.25;
    if (S) { S.mesh.visible = S.sh.visible = false; }
    g.position.y = 4.4; bl.material.opacity = 0; key.intensity = 0;
    this.tween(900, function (k) { key.intensity = ki * k; }, E.out);
    this.shot('intro', { ms: 2100 });
    return this.tween(620, function (k) { g.position.y = 4.4 * (1 - k); g.rotation.z = 0.10 * (1 - k); bl.material.opacity = 0.6 * k * k; bl.position.y = 0.002 - g.position.y; }, E.inq).then(function () {
      if (S) { S.mesh.visible = true; S.U.uPeel.value = 0; }
      me.stick(420);
      return me.tween(640, function (k, r) { var a = Math.exp(-5 * r) * Math.sin(r * 15); g.scale.set(1 + a * 0.035, 1 - a * 0.055, 1 + a * 0.05); }, E.lin);
    }).then(function () { g.scale.set(1, 1, 1); });
  };

  /* ---------- Gama: los tres formatos juntos ---------- */
  P.gama = function (list) { // list: [{alto, visible}] o null
    var me = this; this.gm = this.gm || []; if (!this.main) return; var src = this.main.src, s = this.spec;
    if (!list || list.length < 2) {
      var old = this.gm; this.gm = []; this.gamaBox = null; if (old.length) { this.tween(420, function (k) { old.forEach(function (b) { b.group.scale.setScalar(Math.max(0.001, 1 - k)); b.blob.material.opacity = 0.6 * (1 - k); }); }, E.io, 0, 'gmout').then(function () { old.forEach(function (b) { me.kill(b); }); me.dirty(); }); }
      var gx = this.main.group.position.x, gz = this.main.group.position.z; this.tween(700, function (k) { me.main.group.position.x = gx * (1 - k); me.main.group.position.z = gz * (1 - k); }, E.io, 0, 'gx'); return;
    }
    var gap = 0.26, ws = list.map(function (l) { return src.w * MM * l.alto / (((src.panels.front.nv - 1) * 2) + (src.id === 'fuelle' ? 24 : 0)); }), tot = ws.reduce(function (a, b) { return a + b; }, 0) + gap * (list.length - 1), x = -tot / 2; this.gamaBox = { w: tot, h: Math.max.apply(0, list.map(function (l) { return l.alto; })) * MM };
    var prev = this.gm; this.gm = [];
    list.forEach(function (l, i) {
      var cx = x + ws[i] / 2, cz = i % 2 ? 0 : 0.06; x += ws[i] + gap;
      if (l.main) { var a = me.main.group.position.x, az = me.main.group.position.z; me.tween(900, function (k) { me.main.group.position.x = lerp(a, cx, k); me.main.group.position.z = lerp(az, cz, k); }, E.io, 0, 'gx'); return; }
      var b = prev.shift(), fresh = !b || b.src.id !== src.id; if (fresh) { if (b) me.kill(b); b = me.addBag(src); }
      me.dress(b, Object.assign({}, s, l)); me.shadowFor(b); b.group.position.set(cx, 0, cz); me.gm.push(b); b.group.visible = true;
      if (fresh) { b.group.scale.setScalar(0.001); me.tween(760, function (k) { b.group.scale.setScalar(Math.max(0.001, k)); b.blob.material.opacity = 0.6 * clamp(k, 0, 1); }, E.back, 140 + i * 130); }
    });
    prev.forEach(function (b) { me.kill(b); });
  };

  /* ---------- Granos de café ---------- */
  P.beanGeo = function () {
    var g = new T.SphereGeometry(1, 22, 16), p = g.attributes.position; for (var i = 0; i < p.count; i++) { var x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (y < 0) { y *= 0.34; y += 0.26 * Math.exp(-Math.pow((x - 0.10 * Math.sin(z * 3)) / 0.13, 2)) * Math.max(0, 1 - z * z * 0.9); } p.setXYZ(i, x * 0.040, y * 0.030, z * 0.056); } g.computeVertexNormals(); return g;
  };
  P.beans = function (on, roast) {
    var me = this, N = this.W < 700 ? 90 : 170, C = { claro: '#8A5630', medio: '#53331F', oscuro: '#2E1A10' }[roast] || '#53331F';
    if (!on) { if (this.bn && this.bnOn) { this.bnOn = false; var m0 = this.bn; this.tween(380, function (k) { m0.position.y = -0.14 * k; if (k >= 1) m0.visible = false; }, E.inq, 0, 'beans'); } return; }
    if (!this.bn) {
      var m = this.bn = new T.InstancedMesh(this.beanGeo(), new T.MeshStandardMaterial({ roughness: 0.46, color: 0xffffff }), N); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.bc = new T.Color(); this.scene.add(m); var r = rng(77); this.bd = [];
      var gs = function () { return (r() + r() + r() - 1.5) / 1.5; };
      for (var i = 0; i < N; i++) { var g = r(), cx, cz, sp = 0.42; if (g < 0.46) { cx = -1.02; cz = 0.78; } else if (g < 0.80) { cx = 0.98; cz = 0.62; sp = 0.34; } else { cx = 0; cz = 1.1; sp = 1.35; } var bx = cx + gs() * sp * 1.25, bz = cz + gs() * sp * 0.8; if (Math.abs(bx) < 0.82 && bz < 0.52) bz = 0.55 + r() * 0.4; var d2 = Math.hypot(bx - cx, bz - cz), face = r() < 0.5, up = g < 0.8 && d2 < 0.17 ? 0.045 * Math.floor(r() * 2.2) : 0; this.bd.push({ x: bx, z: bz, ry: r() * 6.3, rx: face ? Math.PI : 0, rz: (r() - 0.5) * (up ? 0.9 : 0.3), y: (face ? 0.010 : 0.030) + up, d: r() * 520 + d2 * 160 + (up ? 260 : 0), sp: (r() - 0.5) * 9, h: 2.6 + r() * 1.2, s: 0.92 + r() * 0.22, t: 0.80 + r() * 0.40 }); }
      m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(N * 3), 3);
    }
    var bn = this.bn, target = lin(C), start = this.bcol ? this.bcol.clone() : target.clone();
    function paint(k) { me.bc.copy(start).lerp(target, k); me.bcol = me.bc.clone(); for (var i = 0; i < N; i++) { var t = me.bd[i].t; bn.instanceColor.setXYZ(i, me.bc.r * t, me.bc.g * t, me.bc.b * t); } bn.instanceColor.needsUpdate = true; bn.material.roughness = roast === 'oscuro' ? 0.30 : 0.5; }
    if (this.bnOn) { this.tween(600, paint, E.io, 0, 'bcol'); return; }
    this.bnOn = true; bn.visible = true; bn.position.y = 0; paint(1);
    var M = new T.Matrix4(), Q = new T.Quaternion(), Eu = new T.Euler(), V = new T.Vector3(), Sc = new T.Vector3();
    this.tween(1500, function (k, raw) {
      var ms = raw * 1500; for (var i = 0; i < N; i++) { var b = me.bd[i], t = Math.max(0, ms - b.d) / 430, y, sp = 0; if (t < 1) { y = b.h * (1 - t * t); sp = (1 - t) * b.sp; } else { var u = Math.min(1, (t - 1) / 0.55); y = 0.20 * 4 * u * (1 - u) * (b.h / 3.8); sp = u < 1 ? (1 - u) * b.sp * 0.12 : 0; } if (raw >= 1) { y = 0; sp = 0; } V.set(b.x, b.y + y, b.z); Eu.set(b.rx + sp, b.ry, b.rz + sp * 0.6); Q.setFromEuler(Eu); Sc.setScalar(t <= 0 ? 0.0001 : b.s); M.compose(V, Q, Sc); bn.setMatrixAt(i, M); } bn.instanceMatrix.needsUpdate = true;
    }, E.lin, 0, 'beans');
  };

  /* ---------- Fotos: miniaturas y descarga ---------- */
  P.photo = function (s, W, H, o) { // devuelve un <canvas> con el render, sin tocar lo que se ve
    var me = this; o = o || {};
    return loadBag(this.opt.base, s.tipo).then(function (src) {
      me.ph = me.ph || {}; var b = me.ph[s.tipo]; if (!b) { b = me.ph[s.tipo] = me.addBag(src); } var out = [];
      me.dress(b, s); me.shadowFor(b); Object.keys(me.ph).forEach(function (k) { me.ph[k].group.visible = me.ph[k] === b; }); b.group.visible = true;
      ['front', 'back'].forEach(function (k) { if (b.stk[k]) { b.stk[k].U.uMix.value = 1; b.stk[k].U.uPeel.value = 1; } });
      var hid = []; me.stage.children.forEach(function (c) { if (c !== b.group && c.visible) { c.visible = false; hid.push(c); } }); if (me.bn && me.bn.visible) { me.bn.visible = false; hid.push(me.bn); }
      var esc = me.escena, rot = me.stage.rotation.y, W0 = me.W, H0 = me.H, a0 = me.area, pr = me.R.getPixelRatio(), cam = { p: me.camera.position.clone(), asp: me.camera.aspect }, fov = me.camera.fov; if (esc !== 'estudio') me.setEscena('estudio'); me.ground.visible = false;
      me.R.setPixelRatio(1); me.R.setSize(W, H, false); me.W = W; me.H = H; me.area = { l: 0, r: 0, t: 0, b: 0 }; me.project();
      (o.angles || [-0.34]).forEach(function (az) {
        var h = src.h * b.k * MM, w = src.w * b.k * MM, el = o.el == null ? 0.09 : o.el, d = me.fitDist(h * (o.fit || 1.2), w * 1.45, me.area); me.stage.rotation.y = az; me.camera.position.set(0, h * 0.49 + Math.sin(el) * d, Math.cos(el) * d); me.camera.lookAt(0, h * 0.49, 0); me.R.render(me.scene, me.camera);
        var c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(me.canvas, 0, 0, W, H); out.push(c);
      });
      b.group.visible = false; me.ground.visible = true; hid.forEach(function (c) { c.visible = true; }); me.R.setPixelRatio(pr); me.W = W0; me.H = H0; me.area = a0; me.R.setSize(W0, H0, false); me.project(); me.stage.rotation.y = rot; if (esc !== 'estudio') me.setEscena(esc); me.render(me.now()); me.dirty();
      return out;
    });
  };
  P.preload = function (ids) { var me = this; return Promise.all(ids.map(function (i) { return loadBag(me.opt.base, i); })); };
  Studio.E = E; Studio.reduce = reduce;
  return Studio;
})();

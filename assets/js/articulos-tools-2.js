/* Herramientas de las guías de dic 2026. Sin dependencias ni peticiones externas. */
(function () {
  'use strict';
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var val = function (root, name) { var i = root.querySelector('input[name="' + name + '"]:checked'); return i ? i.value : ''; };
  function steppers(root, fn) {
    $$('[data-step]', root).forEach(function (s) {
      var out = s.querySelector('output'), min = +s.getAttribute('data-min') || 0, max = +s.getAttribute('data-max') || 20;
      $$('button', s).forEach(function (b) {
        b.addEventListener('click', function () { out.textContent = Math.max(min, Math.min(max, +out.textContent + (+b.value))); fn(); });
      });
    });
  }

  /* 1. Sumador de cafeína del día */
  var cd = document.querySelector('[data-cd]');
  if (cd) {
    var cdUpd = function () {
      var t = 0;
      $$('[data-mg]', cd).forEach(function (li) { t += +li.getAttribute('data-mg') * +li.querySelector('output').textContent; });
      cd.querySelector('[data-cd-n]').textContent = t;
      cd.querySelector('[data-cd-i]').style.width = Math.min(100, t / 5) + '%';
      cd.querySelector('.cd-bar').classList.toggle('is-over', t > 400);
      cd.querySelector('[data-cd-msg]').textContent = t === 0 ? 'Añade lo que has tomado hoy.'
        : t <= 200 ? 'Por debajo de 200 mg: dentro de la referencia de la EFSA para adultos sanos y también para el embarazo y la lactancia.'
        : t <= 400 ? 'Entre 200 y 400 mg: dentro de la referencia para adultos sanos, pero por encima de la de embarazo y lactancia (200 mg).'
        : 'Más de 400 mg: por encima de la referencia diaria de la EFSA para un adulto sano. Mejor que lo siguiente sea descafeinado.';
    };
    steppers(cd, cdUpd); cdUpd();
  }

  /* 2. Gramos por taza */
  var gr = document.querySelector('[data-gr]');
  if (gr) {
    var M = { v60: [15, 250, 'agua', 'media-fina', 0], goteo: [11, 200, 'agua', 'media', 0], prensa: [15, 225, 'agua', 'gruesa', 0], aeropress: [15, 210, 'agua', 'media-fina', 0], chemex: [17, 250, 'agua', 'media-gruesa', 0], solo: [9, 18, 'bebida', 'fina', 1], doble: [18, 36, 'bebida', 'fina', 1] };
    var grUpd = function () {
      var m = M[val(gr, 'gr-m')], n = +gr.querySelector('output').textContent, g = m[0] * n, w = m[1] * n;
      gr.querySelector('[data-gr-g]').textContent = g + ' g';
      gr.querySelector('[data-gr-wl]').textContent = m[2] === 'agua' ? 'Agua' : 'Bebida en taza';
      gr.querySelector('[data-gr-w]').textContent = m[4] ? w + ' g' : (w >= 1000 ? (w / 1000).toFixed(2).replace(/0$/, '').replace('.', ',') + ' l' : w + ' ml');
      gr.querySelector('[data-gr-c]').textContent = '≈ ' + String(Math.round(g / 5 * 2) / 2).replace('.', ',');
      gr.querySelector('[data-gr-b]').textContent = Math.floor(250 / m[0]);
      gr.querySelector('[data-gr-t]').textContent = 'Molienda ' + m[3] + '. Una bolsa de 250 g da para unas ' + Math.floor(250 / m[0]) + ' tazas como esta.';
    };
    steppers(gr, grUpd); gr.addEventListener('change', grUpd); grUpd();
  }

  /* 3. Elige tu café en grano */
  var pk = document.querySelector('[data-pk]');
  if (pk) {
    var pkUpd = function () {
      var c = val(pk, 'pk-c'), s = val(pk, 'pk-s'), d = val(pk, 'pk-d'), r = 'colombia';
      if (d === 'sin') r = 'descafeinado';
      else if (s === 'intenso') r = (c === 'filtro' || c === 'prensa') ? 'colombia' : 'blend';
      else if (s === 'fruta') r = c === 'moka' ? 'colombia' : 'india';
      else if (s === 'suave') r = c === 'moka' ? 'colombia' : 'guatemala';
      $$('[data-pk-r]', pk).forEach(function (x) { x.hidden = x.getAttribute('data-pk-r') !== r; });
    };
    pk.addEventListener('change', pkUpd); pkUpd();
  }

  /* 4. Margen por bolsa */
  var mg = document.querySelector('[data-mgx]');
  if (mg) {
    var num = function (n) { return parseFloat(String(mg.querySelector('[name="' + n + '"]').value).replace(',', '.')) || 0; };
    var eur = function (n) { return n.toFixed(2).replace('.', ',') + ' €'; };
    var mgUpd = function () {
      var cost = num('mg-c'), pvp = num('mg-p'), n = Math.max(0, Math.round(num('mg-n')));
      var net = pvp / 1.1, m = net - cost;
      mg.querySelector('[data-mg-net]').textContent = eur(net);
      mg.querySelector('[data-mg-m]').textContent = eur(m);
      mg.querySelector('[data-mg-pc]').textContent = net > 0 ? Math.round(m / net * 100) + ' %' : '0 %';
      mg.querySelector('[data-mg-t]').textContent = eur(m * n);
      mg.querySelector('[data-mg-msg]').textContent = m <= 0 ? 'Con estas cifras pierdes dinero en cada bolsa, incluso antes de envío, comisiones y publicidad.' : 'De ese margen tienen que salir el envío, las comisiones de pago, la publicidad y tu tiempo.';
    };
    mg.addEventListener('input', mgUpd); mgUpd();
  }
})();

/* Segunda tanda de herramientas: cold brew, kilos al mes, señales de una buena cafetería y buscador de preguntas */
(function () {
  'use strict';
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var n2 = function (root, name) { return Math.max(0, parseFloat(String(root.querySelector('[name="' + name + '"]').value).replace(',', '.')) || 0); };
  var es = function (n, d) { return n.toFixed(d).replace('.', ','); };

  /* 5. Cold brew: agua -> café */
  var cb = document.querySelector('[data-cb]');
  if (cb) {
    var cbUpd = function () {
      var w = +cb.querySelector('input:checked').value, g = Math.round(w / 8);
      cb.querySelector('[data-cb-g]').textContent = g + ' g';
      cb.querySelector('[data-cb-y]').textContent = '≈ ' + Math.round((w - g * 2) / 50) * 50 + ' ml';
      cb.querySelector('[data-cb-v]').textContent = '≈ ' + Math.floor((w - g * 2) / 120);
    };
    cb.addEventListener('change', cbUpd); cbUpd();
  }

  /* 6. Kilos de café al mes (oficina y hostelería) */
  var kg = document.querySelector('[data-kg]');
  if (kg) {
    var kgUpd = function () {
      var p = kg.querySelector('[name="kg-p"]') ? n2(kg, 'kg-p') : 1;
      var cups = p * n2(kg, 'kg-c'), g = n2(kg, 'kg-g'), d = n2(kg, 'kg-d'), pr = n2(kg, 'kg-e');
      var k = cups * g * d / 1000;
      kg.querySelector('[data-kg-k]').textContent = es(k, 1) + ' kg';
      kg.querySelector('[data-kg-c]').textContent = Math.round(cups * d).toLocaleString('es-ES');
      kg.querySelector('[data-kg-t]').textContent = es(g * pr / 1000, 2) + ' €';
      kg.querySelector('[data-kg-m]').textContent = Math.round(k * pr).toLocaleString('es-ES') + ' €';
    };
    kg.addEventListener('input', kgUpd); kgUpd();
  }

  /* 7. Señales de una buena cafetería de especialidad */
  var sg = document.querySelector('[data-sg]');
  if (sg) {
    var sgUpd = function () {
      var n = $$('input:checked', sg).length;
      sg.querySelector('[data-sg-n]').textContent = n;
      sg.querySelector('[data-sg-m]').textContent = n === 0 ? 'Marca lo que veas en la barra.'
        : n <= 2 ? 'Pocas señales. Puede ser un café correcto, pero no hay motivo para llamarlo de especialidad.'
        : n <= 4 ? 'Va por buen camino. Pregunta qué café tienen hoy: la respuesta te dirá el resto.'
        : 'Todo apunta a café de especialidad. Prueba también uno de filtro.';
    };
    sg.addEventListener('change', sgUpd); sgUpd();
  }

  /* 8. Buscador de preguntas */
  var qa = document.querySelector('[data-qa]');
  if (qa) {
    var norm = function (s) { return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };
    var items = $$('.fq__item').map(function (d) { return { d: d, t: norm(d.textContent) }; });
    var groups = $$('.fq'), out = document.querySelector('[data-qa-n]');
    qa.addEventListener('input', function () {
      var w = norm(qa.value).split(/\s+/).filter(function (x) { return x.length > 2; }), n = 0;
      items.forEach(function (i) { var ok = w.every(function (x) { return i.t.indexOf(x) > -1; }); i.d.hidden = !ok; if (ok) n++; });
      groups.forEach(function (g) { g.hidden = !$$('.fq__item', g).some(function (d) { return !d.hidden; }); });
      out.textContent = w.length ? (n ? n + (n === 1 ? ' respuesta' : ' respuestas') : 'No hay ninguna con esas palabras. Prueba con una sola, como «moka» o «cafeína».') : items.length + ' respuestas';
    });
  }
})();

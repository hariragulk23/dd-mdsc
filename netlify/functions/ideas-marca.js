/* =========================================================
   Ideas de frase con IA (Claude) para el configurador.
   APAGADA por defecto. Para activarla:
     1. Netlify → variables de entorno:
        ANTHROPIC_API_KEY = (tu clave; nunca en el código ni en el chat)
        IDEAS_IA_ACTIVAS  = true
     2. En configurador-config.js: ia: { activo: true, ... }
   Coste: una llamada corta por clic (pocos céntimos cada mil).
   ========================================================= */
const ALLOWED = /^https:\/\/((www\.)?madridspecialtycoffee\.com|([a-z0-9-]+--)?madridspecialtycoffee\.netlify\.app)$/i;
const MODEL = process.env.IDEAS_IA_MODELO || 'claude-haiku-5-5';

function clean(v, max) {
  return String(v || '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, max);
}
function reply(code, body) {
  return { statusCode: code, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, body: JSON.stringify(body) };
}

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return reply(405, { error: 'method' });
  if (process.env.IDEAS_IA_ACTIVAS !== 'true' || !process.env.ANTHROPIC_API_KEY) return reply(503, { error: 'off' });
  const origin = (event.headers && (event.headers.origin || event.headers.Origin)) || '';
  if (!ALLOWED.test(origin)) return reply(403, { error: 'origin' });
  if ((event.body || '').length > 2000) return reply(413, { error: 'size' });

  let input = {};
  try { input = JSON.parse(event.body || '{}'); } catch (e) { return reply(400, { error: 'json' }); }
  const nombre = clean(input.nombre, 40) || 'Mi marca';
  const negocio = clean(input.negocio, 60);
  const cafe = clean(input.cafe, 120);

  const prompt =
    'Eres redactor de marcas de café de especialidad en España. ' +
    'Propón 6 frases cortas (máximo 32 caracteres cada una, en español, sin comillas ni emojis) ' +
    'para la etiqueta de una bolsa de café de la marca "' + nombre + '"' +
    (negocio ? ', que es un/a ' + negocio : '') +
    (cafe ? '. El café: ' + cafe : '') +
    '. No hagas afirmaciones de salud, premios ni orígenes que no se hayan dado. ' +
    'Responde SOLO con JSON: {"lemas":["...", "..."]}';

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json'
      },
      body: JSON.stringify({ model: MODEL, max_tokens: 300, messages: [{ role: 'user', content: prompt }] })
    });
    if (!r.ok) return reply(502, { error: 'upstream' });
    const data = await r.json();
    const text = (data.content || []).map((c) => c.text || '').join('');
    const m = text.match(/\{[\s\S]*\}/);
    const lemas = m ? (JSON.parse(m[0]).lemas || []) : [];
    const out = lemas.filter((l) => typeof l === 'string').map((l) => clean(l, 36)).filter(Boolean).slice(0, 6);
    if (!out.length) return reply(502, { error: 'empty' });
    return reply(200, { lemas: out });
  } catch (e) {
    return reply(502, { error: 'fail' });
  }
};

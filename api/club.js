'use strict';

// Club Pizza & Mare (carta fedeltà): iscrizione, carta e operazioni di cassa.
// Variabili d'ambiente Vercel: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, CLUB_STAFF_PIN (almeno 6 cifre).

const crypto = require('node:crypto');

const MAX_BODY_BYTES = 8 * 1024;

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function clean(value, max) {
  return String(value || '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

function normalizePhone(value) {
  let p = String(value || '').replace(/[^\d+]/g, '');
  if (p.startsWith('00')) p = '+' + p.slice(2);
  if (!p.startsWith('+')) p = '+39' + p.replace(/^39(?=3\d{8,9}$)/, '');
  return /^\+[0-9]{8,15}$/.test(p) ? p : null;
}

function validCode(value) {
  const c = String(value || '').trim().toUpperCase();
  return /^GR-[A-Z0-9]{6}$/.test(c) ? c : null;
}

function parseBody(body) {
  if (Buffer.isBuffer(body)) return JSON.parse(body.toString('utf8'));
  if (typeof body === 'string') return JSON.parse(body);
  return body && typeof body === 'object' ? body : {};
}

function pinOk(supplied) {
  const expected = String(process.env.CLUB_STAFF_PIN || '');
  if (expected.length < 6) return false;
  const a = crypto.createHash('sha256').update(String(supplied || '')).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

async function rpc(fn, args) {
  const url = String(process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const response = await fetch(`${url}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args)
  });
  if (!response.ok) throw new Error(`supabase ${response.status}`);
  return response.json();
}

const ERRORS = {
  exists: [409, 'Questo numero è già iscritto al Club. Mostra la tua tessera in cassa o chiedi al personale.'],
  not_found: [404, 'Tessera non trovata. Controlla il codice.'],
  none: [409, 'Nessun premio disponibile da consegnare.'],
  qty: [400, 'Numero di pizze non valido.'],
  amount: [400, 'Importo non valido.'],
  kind: [400, 'Operazione non valida.']
};

function fromResult(res, result) {
  if (result && result.error) {
    const [status, message] = ERRORS[result.error] || [400, 'Operazione non riuscita.'];
    return sendJson(res, status, { error: message, code: result.error });
  }
  return sendJson(res, 200, result);
}

module.exports = async function club(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, { error: 'Metodo non consentito.' });
  }
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return sendJson(res, 503, { error: 'Il Club non è ancora attivo.', code: 'not_configured' });
  }
  const length = Number(req.headers['content-length'] || 0);
  if (length > MAX_BODY_BYTES) return sendJson(res, 413, { error: 'Richiesta troppo grande.' });

  let body;
  try { body = parseBody(req.body); } catch (_) { return sendJson(res, 400, { error: 'Richiesta non valida.' }); }

  try {
    switch (body.action) {
      case 'join': {
        const name = clean(body.name, 60);
        const phone = normalizePhone(body.phone);
        if (!name) return sendJson(res, 400, { error: 'Scrivi il tuo nome.' });
        if (!phone) return sendJson(res, 400, { error: 'Scrivi un numero di cellulare valido.' });
        if (body.privacy !== true) return sendJson(res, 400, { error: 'Per iscriverti devi accettare l’informativa privacy.' });
        return fromResult(res, await rpc('club_join', { p_name: name, p_phone: phone, p_marketing: body.marketing === true }));
      }
      case 'card': {
        const code = validCode(body.code);
        if (!code) return sendJson(res, 400, { error: 'Codice tessera non valido.' });
        return fromResult(res, await rpc('club_get', { p_code: code }));
      }
      case 'staff': {
        if (!pinOk(body.pin)) {
          await new Promise((r) => setTimeout(r, 800));
          return sendJson(res, 401, { error: 'PIN non corretto.', code: 'pin' });
        }
        const code = validCode(body.code);
        if (body.op === 'login') return sendJson(res, 200, { ok: true });
        if (!code) return sendJson(res, 400, { error: 'Codice tessera non valido.' });
        if (body.op === 'lookup') return fromResult(res, await rpc('club_get', { p_code: code }));
        if (body.op === 'order') {
          const qty = Number.parseInt(body.pizzas, 10);
          const amount = Math.round(Number(String(body.amount || '0').replace(',', '.')) * 100);
          if (!Number.isInteger(qty) || qty < 0 || qty > 20) return sendJson(res, 400, { error: 'Numero di pizze non valido.' });
          if (!Number.isFinite(amount) || amount < 0 || amount > 100000) return sendJson(res, 400, { error: 'Importo non valido.' });
          return fromResult(res, await rpc('club_add_order', { p_code: code, p_pizzas: qty, p_amount_cents: amount }));
        }
        if (body.op === 'fritto' || body.op === 'pesce') return fromResult(res, await rpc('club_redeem', { p_code: code, p_kind: body.op }));
        return sendJson(res, 400, { error: 'Operazione non valida.' });
      }
      default:
        return sendJson(res, 400, { error: 'Operazione non valida.' });
    }
  } catch (error) {
    console.error('club error', error && error.message);
    return sendJson(res, 502, { error: 'Servizio momentaneamente non disponibile. Riprova tra poco.' });
  }
};

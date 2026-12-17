'use strict';

// Ordini con pagamento al ritiro: controlla il carrello sui prezzi del catalogo
// e manda il riepilogo per email alla pizzeria.
//
// Invio con Resend (dominio pizzaemareterni.it verificato, regione EU).
// Variabili su Vercel: RESEND_API_KEY (obbligatoria), ORDER_EMAIL e ORDER_FROM (facoltative).
// Senza chiave il sito chiede al cliente di chiamare: nessun ordine si perde in silenzio.

const crypto = require('node:crypto');
const { catalog } = require('../lib/catalog');

const DEFAULT_ORDER_EMAIL = 'pizzamare946@gmail.com';
const DEFAULT_FROM = 'Ordini Pizza & Mare <ordini@pizzaemareterni.it>';
const SITE = 'https://pizzaemareterni.it/';
const MAX_BODY_BYTES = 32 * 1024;
const MAX_ITEM_QUANTITY = 20;
const MAX_TOTAL_QUANTITY = 50;
const MAX_TOTAL_CENTS = 50000;
const OPEN_FROM = '16:00'; // orario di ritiro: aggiornare anche index.html (footer, form, dati Google)
const OPEN_TO = '22:00';

class OrderValidationError extends Error {}

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function requestOrigin(req) {
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').trim();
  if (!host || !/^[a-z0-9.-]+(?::\d+)?$/i.test(host)) return null;
  const proto = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
  return `${proto === 'http' ? 'http' : 'https'}://${host}`;
}

function sameOrigin(req, origin) {
  const supplied = String(req.headers.origin || '').trim();
  return !supplied || supplied === origin;
}

function clean(value, max) {
  return String(value || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

function parseBody(body) {
  if (Buffer.isBuffer(body)) return JSON.parse(body.toString('utf8'));
  if (typeof body === 'string') return JSON.parse(body);
  return body && typeof body === 'object' ? body : {};
}

function euro(cents) {
  return `€ ${(cents / 100).toFixed(2).replace('.', ',')}`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function buildOrder(rawItems) {
  if (!Array.isArray(rawItems) || rawItems.length < 1 || rawItems.length > 100) {
    throw new OrderValidationError('Il carrello è vuoto o non è valido.');
  }
  const quantities = new Map();
  for (const raw of rawItems) {
    const name = clean(raw && raw.name, 120);
    const quantity = Number(raw && raw.qty);
    if (!catalog[name] || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_ITEM_QUANTITY) {
      throw new OrderValidationError('Uno dei prodotti non è più disponibile. Ricarica la pagina e riprova.');
    }
    quantities.set(name, (quantities.get(name) || 0) + quantity);
  }
  const items = [];
  let totalQuantity = 0;
  let totalCents = 0;
  for (const [name, quantity] of quantities) {
    if (quantity > MAX_ITEM_QUANTITY) throw new OrderValidationError('Quantità massima superata.');
    const { unitAmount } = catalog[name];
    totalQuantity += quantity;
    totalCents += unitAmount * quantity;
    items.push({ name, quantity, unitAmount });
  }
  if (totalQuantity > MAX_TOTAL_QUANTITY || totalCents < 50 || totalCents > MAX_TOTAL_CENTS) {
    throw new OrderValidationError('Il totale del carrello non è valido. Per ordini grandi chiamaci.');
  }
  return { items, totalCents };
}

// Codici d'ordine facili da dire al ritiro: "Granchio Allegro 27", "Vongola Ballerina 8".
// Univoci: il codice si ricava dal secondo in cui arriva l'ordine. Ogni secondo ha una
// combinazione diversa (40 nomi × 30 aggettivi × 99 numeri = 118.800), quindi un codice
// non può ripetersi prima di 33 ore. La moltiplicazione per un numero primo con N
// mescola l'ordine, così due ordini vicini non hanno codici simili.
const CODE_NOUNS = [
  ['Granchio', 'm'], ['Polpo', 'm'], ['Gambero', 'm'], ['Calamaro', 'm'], ['Delfino', 'm'],
  ['Pesciolino', 'm'], ['Cavalluccio', 'm'], ['Tonno', 'm'], ['Moscardino', 'm'], ['Scampo', 'm'],
  ['Pomodoro', 'm'], ['Basilico', 'm'], ['Arancino', 'm'], ['Fiordilatte', 'm'], ['Peperoncino', 'm'],
  ['Riccio', 'm'], ['Gabbiano', 'm'], ['Squaletto', 'm'], ['Origano', 'm'], ['Totano', 'm'],
  ['Vongola', 'f'], ['Cozza', 'f'], ['Seppia', 'f'], ['Medusa', 'f'], ['Alice', 'f'],
  ['Ciriola', 'f'], ['Conchiglia', 'f'], ['Stella Marina', 'f'], ['Onda', 'f'], ['Mozzarella', 'f'],
  ['Margherita', 'f'], ['Focaccia', 'f'], ['Oliva', 'f'], ['Bufala', 'f'], ['Patatina', 'f'],
  ['Balena', 'f'], ['Tartaruga', 'f'], ['Sardina', 'f'], ['Ostrica', 'f'], ['Burrata', 'f']
];
const CODE_ADJECTIVES = [
  ['Allegro', 'Allegra'], ['Felice', 'Felice'], ['Goloso', 'Golosa'], ['Ballerino', 'Ballerina'],
  ['Curioso', 'Curiosa'], ['Sorridente', 'Sorridente'], ['Birbante', 'Birbante'], ['Coraggioso', 'Coraggiosa'],
  ['Simpatico', 'Simpatica'], ['Croccante', 'Croccante'], ['Dorato', 'Dorata'], ['Frizzante', 'Frizzante'],
  ['Veloce', 'Veloce'], ['Furbo', 'Furba'], ['Sognatore', 'Sognatrice'], ['Elegante', 'Elegante'],
  ['Affamato', 'Affamata'], ['Canterino', 'Canterina'], ['Gentile', 'Gentile'], ['Fortunato', 'Fortunata'],
  ['Brillante', 'Brillante'], ['Coccoloso', 'Coccolosa'], ['Paffuto', 'Paffuta'], ['Sbarazzino', 'Sbarazzina'],
  ['Vivace', 'Vivace'], ['Gioioso', 'Gioiosa'], ['Spiritoso', 'Spiritosa'], ['Saporito', 'Saporita'],
  ['Chiacchierone', 'Chiacchierona'], ['Avventuroso', 'Avventurosa']
];
const CODE_NUMBERS = 99;
const CODE_SPACE = CODE_NOUNS.length * CODE_ADJECTIVES.length * CODE_NUMBERS; // 118.800 secondi ≈ 33 ore
const CODE_MIX = 48271; // primo, non divide CODE_SPACE

function codeForIndex(index) {
  const n = ((index % CODE_SPACE) * CODE_MIX) % CODE_SPACE;
  const number = (n % CODE_NUMBERS) + 1;
  const rest = Math.floor(n / CODE_NUMBERS);
  const [masculine, feminine] = CODE_ADJECTIVES[rest % CODE_ADJECTIVES.length];
  const [noun, gender] = CODE_NOUNS[Math.floor(rest / CODE_ADJECTIVES.length)];
  return `${noun} ${gender === 'f' ? feminine : masculine} ${number}`;
}

let lastSecond = 0;
function orderCode() {
  // Within one server instance, two orders in the same second get consecutive seconds.
  const second = Math.max(Math.floor(Date.now() / 1000), lastSecond + 1);
  lastSecond = second;
  return codeForIndex(second);
}

function receivedAt() {
  return new Date().toLocaleString('it-IT', { timeZone: 'Europe/Rome', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
}

function whatsappLink(phone) {
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.length <= 10 && digits.startsWith('3')) digits = `39${digits}`;
  return `https://wa.me/${digits}`;
}

async function sendWithResend({ to, subject, text, html }) {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${String(process.env.RESEND_API_KEY).trim()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.ORDER_FROM || DEFAULT_FROM, to: [to], subject, text, html })
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(`resend_${response.status}_${data.name || ''}: ${String(data.message || '').slice(0, 160)}`);
  }
}

async function order(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, { error: 'Metodo non consentito.' });
  }
  const origin = requestOrigin(req);
  if (!origin || !sameOrigin(req, origin)) return sendJson(res, 403, { error: 'Origine della richiesta non valida.' });

  try {
    if (Number(req.headers['content-length'] || 0) > MAX_BODY_BYTES) return sendJson(res, 413, { error: 'Richiesta troppo grande.' });
    const body = parseBody(req.body);
    if (clean(body.website, 100)) return sendJson(res, 200, { ok: true, orderId: orderCode() }); // spam trap

    const name = clean(body.name, 80);
    const phone = clean(body.phone, 30);
    const pickupTime = clean(body.pickupTime, 12);
    const notes = clean(body.notes, 500);
    if (name.length < 2) return sendJson(res, 400, { error: 'Scrivi il tuo nome per il ritiro.' });
    if (phone.replace(/\D/g, '').length < 6) return sendJson(res, 400, { error: 'Scrivi un numero di telefono valido: ci serve per avvisarti.' });
    if (pickupTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(pickupTime)) return sendJson(res, 400, { error: 'L’orario di ritiro non è valido.' });
    if (pickupTime && (pickupTime < OPEN_FROM || pickupTime > OPEN_TO)) return sendJson(res, 400, { error: `Il ritiro è possibile dalle ${OPEN_FROM} alle ${OPEN_TO}.` });

    const { items, totalCents } = buildOrder(body.items);
    const code = orderCode();
    const pickup = pickupTime || 'appena pronto';
    const lines = items.map((item) => `${item.quantity} × ${item.name} — ${euro(item.unitAmount * item.quantity)}`);
    const subject = `🍕 Nuovo ordine «${code}» · ${name} · ritiro ${pickup} · ${euro(totalCents)}`;
    const to = process.env.ORDER_EMAIL || DEFAULT_ORDER_EMAIL;
    const when = receivedAt();

    const text = [
      `Nuovo ordine dal sito — «${code}»`,
      `Ricevuto: ${when}`,
      '',
      `Cliente: ${name}`,
      `Telefono: ${phone}`,
      `Ritiro: ${pickup}`,
      'Pagamento: al ritiro in negozio',
      '',
      ...lines,
      '',
      `TOTALE: ${euro(totalCents)}`,
      notes ? `\nNote: ${notes}` : '',
      '',
      `Chiama: tel:${phone.replace(/[^\d+]/g, '')}`,
      `WhatsApp: ${whatsappLink(phone)}`
    ].join('\n');

    const html = `<div style="font-family:Arial,sans-serif;font-size:16px;color:#16226b">
<h2 style="margin:0 0 4px">Nuovo ordine «${escapeHtml(code)}»</h2><p style="margin:0 0 14px;color:#555">${escapeHtml(when)}</p>
<p><b>${escapeHtml(name)}</b> · <a href="tel:${escapeHtml(phone.replace(/[^\d+]/g, ''))}">${escapeHtml(phone)}</a> · <a href="${escapeHtml(whatsappLink(phone))}">WhatsApp</a><br>Ritiro: <b>${escapeHtml(pickup)}</b> · Paga al ritiro</p>
<table style="border-collapse:collapse">${items.map((item) => `<tr><td style="padding:4px 12px 4px 0"><b>${item.quantity} ×</b> ${escapeHtml(item.name)}</td><td style="padding:4px 0;text-align:right">${euro(item.unitAmount * item.quantity)}</td></tr>`).join('')}
<tr><td style="padding:8px 12px 0 0;border-top:2px solid #16226b"><b>Totale</b></td><td style="padding:8px 0 0;border-top:2px solid #16226b;text-align:right"><b>${euro(totalCents)}</b></td></tr></table>
${notes ? `<p><b>Note:</b> ${escapeHtml(notes)}</p>` : ''}</div>`;

    if (!process.env.RESEND_API_KEY) {
      console.error('Order email not configured: RESEND_API_KEY missing', code);
      return sendJson(res, 503, { error: 'L’invio degli ordini online è momentaneamente fermo. Chiamaci o scrivici su WhatsApp al 352 22 70 825.' });
    }
    await sendWithResend({ to, subject, text, html });
    return sendJson(res, 200, { ok: true, orderId: code, amountTotal: totalCents });
  } catch (error) {
    if (error instanceof SyntaxError) return sendJson(res, 400, { error: 'Richiesta non valida.' });
    if (error instanceof OrderValidationError) return sendJson(res, 400, { error: error.message });
    console.error('Order email failed', error && error.message);
    return sendJson(res, 502, { error: 'Non siamo riusciti a inviare l’ordine. Riprova oppure chiamaci al 352 22 70 825.' });
  }
}

module.exports = order;
module.exports.codeForIndex = codeForIndex;
module.exports.CODE_SPACE = CODE_SPACE;

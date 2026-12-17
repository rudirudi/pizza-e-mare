const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const html = read('public/index.html');
const robots = read('public/robots.txt');
const sitemap = read('public/sitemap.xml');
const manifest = JSON.parse(read('public/site.webmanifest'));
const vercel = JSON.parse(read('vercel.json'));
const canonical = 'https://pizzaemareterni.it/';

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

assert(/<html lang="it-IT">/.test(html), 'Lingua pagina non impostata su it-IT.');
assert((html.match(/<h1\b/g) || []).length === 1, 'La pagina deve avere un solo H1.');
const title = (html.match(/<title>([^<]+)<\/title>/) || [])[1] || '';
assert(/Terni/.test(title) && /Pizza &amp; Mare/.test(title) && title.length <= 80, 'Titolo SEO inatteso.');
const description = (html.match(/<meta name="description" content="([^"]+)">/) || [])[1] || '';
assert(description.length >= 80 && description.length <= 170, 'Meta description troppo corta o troppo lunga.');
for (const file of ['favicon.ico', 'favicon.svg', 'favicon-48x48.png', 'favicon-96x96.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'logo.png', 'og-image.jpg', '404.html']) {
  assert(fs.existsSync(path.join(root, 'public', file)), `File mancante: public/${file}`);
}
assert(html.includes('<link rel="icon" href="/favicon.ico" sizes="48x48">'), 'Favicon .ico non dichiarata.');
assert(html.includes('<link rel="apple-touch-icon"'), 'Apple touch icon non dichiarata.');
assert(html.includes('<meta property="og:image" content="https://pizzaemareterni.it/og-image.jpg">'), 'Immagine Open Graph inattesa.');
assert(/<meta name="description" content="[^"]+">/.test(html), 'Meta description mancante.');
assert(/<meta name="robots" content="index,follow,[^"]+">/.test(html), 'Direttiva robots indicizzabile mancante.');
assert(!/<meta name="robots"[^>]+noindex/i.test(html), 'La home contiene noindex.');
assert(html.includes(`<link rel="canonical" href="${canonical}">`), 'Canonical mancante o errato.');
assert(html.includes(`<meta property="og:url" content="${canonical}">`), 'URL Open Graph mancante o errato.');
assert(html.includes('<meta name="twitter:card" content="summary_large_image">'), 'Twitter Card mancante.');
assert(/<address\b/.test(html), 'Indirizzo semantico mancante.');
assert(html.includes('Via Antonelli 2B') && html.includes('05100 Terni'), 'Indirizzo locale incompleto.');
assert(html.includes('+393522270825') && html.includes('+39 352 227 0825'), 'Telefono non coerente.');

const jsonLdBlocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
assert(jsonLdBlocks.length > 0, 'Dati strutturati JSON-LD mancanti.');
const jsonLd = JSON.parse(jsonLdBlocks[0][1]);
assert(Array.isArray(jsonLd['@graph']), 'JSON-LD privo di @graph.');
const restaurant = jsonLd['@graph'].find((item) => item['@type'] === 'Restaurant');
assert(restaurant, 'Entità Restaurant mancante.');
assert(restaurant.name === 'Pizza & Mare', 'Nome Restaurant inatteso.');
assert(restaurant.url === canonical, 'URL Restaurant non canonico.');
assert(restaurant.address && restaurant.address.addressLocality === 'Terni', 'Località Restaurant mancante.');
assert(restaurant.address.postalCode === '05100', 'CAP Restaurant inatteso.');
assert(Array.isArray(restaurant.openingHoursSpecification) && restaurant.openingHoursSpecification[0].opens === '16:00' && restaurant.openingHoursSpecification[0].closes === '22:00', 'Orari mancanti nei dati strutturati.');
assert(restaurant.logo === `${canonical}logo.png`, 'Logo Restaurant non raster.');
const menu = jsonLd['@graph'].find((item) => item['@type'] === 'Menu');
assert(menu, 'Menu strutturato mancante.');
const menuItems = menu.hasMenuSection.flatMap((section) => section.hasMenuItem);
const addButtons = new Set([...html.matchAll(/value="([^"|]+)\|[0-9.]+"/g)].map((m) => m[1]));
assert(menuItems.length === addButtons.size, `Menu strutturato non aggiornato (${menuItems.length} voci contro ${addButtons.size}): lancia python3 scripts/build-seo.py.`);

assert(robots.includes('User-agent: *') && robots.includes('Allow: /'), 'robots.txt non consente il crawling.');
assert(robots.includes(`${canonical}sitemap.xml`), 'Sitemap non dichiarata in robots.txt.');
assert(sitemap.includes(`<loc>${canonical}</loc>`), 'URL canonico mancante nella sitemap.');
assert(manifest.lang === 'it-IT' && manifest.start_url === '/', 'Manifest incompleto.');
assert(manifest.icons.some((icon) => icon.sizes === '512x512' && icon.purpose === 'maskable'), 'Icona maskable mancante nel manifest.');
assert(robots.includes('Disallow: /cassa.html'), 'La cassa non è esclusa in robots.txt.');

const globalNoindex = (vercel.headers || []).some((rule) =>
  rule.source === '/(.*)' && (rule.headers || []).some((header) =>
    header.key.toLowerCase() === 'x-robots-tag' && /noindex/i.test(header.value)
  )
);
assert(!globalNoindex, 'Vercel applica ancora noindex a tutto il sito.');

console.log('SEO validation passed: indexability, metadata, local schema, robots and sitemap are coherent.');

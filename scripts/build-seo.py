#!/usr/bin/env python3
"""Rigenera i dati strutturati (JSON-LD) di public/index.html dal menù della pagina.

Uso:  python3 scripts/build-seo.py
Da rilanciare dopo ogni modifica a piatti, prezzi o descrizioni, così Google
vede sempre lo stesso menù che vedono i clienti.
"""
import html
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
INDEX = ROOT / "public" / "index.html"
SITE = "https://pizzaemareterni.it/"

SECTION_NAMES = {
    "rosse": "Pizze rosse",
    "bianche": "Pizze bianche",
    "classiche": "Pizze classiche",
    "fantasia": "Pizze fantasia",
    "speciali": "Pizze speciali",
    "mare": "Pizze di mare",
    "extra": "Extra per la pizza",
    "primi": "Primi piatti",
    "secondi": "Secondi piatti",
    "pacchetti": "Hamburger di mare",
    "fritture": "Fritture",
    "salse": "Salse",
    "dolci": "Dolci",
    "bevande": "Bevande",
}


def text(fragment):
    return html.unescape(re.sub(r"<[^>]+>", "", fragment)).strip()


def price(value):
    return value.split("|")[1]


def build(src):
    sections = []
    # Each menu section starts at an <h3 id="..."> that we know.
    marks = [(m.start(), m.group(1)) for m in re.finditer(r'<h3 id="([a-z]+)"', src) if m.group(1) in SECTION_NAMES]
    for i, (start, sid) in enumerate(marks):
        end = marks[i + 1][0] if i + 1 < len(marks) else src.find("</main>", start)
        chunk = src[start:end]
        items = []
        seen = set()
        for m in re.finditer(r'value="([^"|]+\|[0-9.]+)"', chunk):
            value = html.unescape(m.group(1))
            name = value.split("|")[0]
            if name in seen:
                continue
            seen.add(name)
            item = {"@type": "MenuItem", "name": name}
            # The description, when there is one, is the element right after the dish name.
            label = chunk.rfind(">" + html.escape(name, quote=False) + "</", 0, m.start())
            if label >= 0:
                after = re.match(r'>[^<]*</div>\s*<div[^>]*>([^<]+)</div>', chunk[label:])
                if after and not after.group(1).strip().startswith("€"):
                    item["description"] = text(after.group(1))
            item["offers"] = {"@type": "Offer", "price": price(value), "priceCurrency": "EUR"}
            items.append(item)
        if items:
            sections.append({"@type": "MenuSection", "name": SECTION_NAMES[sid], "url": f"{SITE}#{sid}", "hasMenuItem": items})

    offers = []
    o_start = src.find('id="offerte"')
    o_chunk = src[o_start:src.find("</section>", o_start)]
    for value in re.findall(r'value="([^"]+)"', o_chunk):
        name, amount = html.unescape(value).split("|")
        offers.append({"@type": "MenuItem", "name": name, "offers": {"@type": "Offer", "price": amount, "priceCurrency": "EUR"}})
    if offers:
        sections.insert(0, {"@type": "MenuSection", "name": "Offerte", "url": f"{SITE}#offerte", "hasMenuItem": offers})

    restaurant = {
        "@type": "Restaurant",
        "@id": f"{SITE}#restaurant",
        "name": "Pizza & Mare",
        "alternateName": "Pizza e Mare Terni",
        "legalName": "I Pizzai di Dejene Kidist Tefera",
        "vatID": "IT01704780558",
        "description": "Pizzeria da asporto a Terni con pizze da 33 cm, impasto a lenta lievitazione, fritti, primi, secondi e specialità di mare. Ordini online e ritiro in Via Antonelli 2B.",
        "url": SITE,
        "telephone": "+39 352 227 0825",
        "image": [f"{SITE}og-image.jpg", f"{SITE}assets/menu-backgrounds/speciali.jpg", f"{SITE}assets/menu-backgrounds/mare.jpg"],
        "logo": f"{SITE}logo.png",
        "servesCuisine": ["Pizza", "Pesce", "Cucina italiana"],
        "priceRange": "€",
        "currenciesAccepted": "EUR",
        "acceptsReservations": False,
        "hasMap": "https://www.google.com/maps/search/?api=1&query=Via+Antonelli+2B+05100+Terni+TR",
        "areaServed": {"@type": "City", "name": "Terni"},
        "address": {
            "@type": "PostalAddress",
            "streetAddress": "Via Antonelli 2B",
            "postalCode": "05100",
            "addressLocality": "Terni",
            "addressRegion": "TR",
            "addressCountry": "IT",
        },
        "openingHoursSpecification": [
            {
                "@type": "OpeningHoursSpecification",
                "dayOfWeek": ["Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
                "opens": "16:00",
                "closes": "22:00",
            }
        ],
        "hasMenu": {"@id": f"{SITE}#menu-ld"},
    }
    menu = {"@type": "Menu", "@id": f"{SITE}#menu-ld", "name": "Menù Pizza & Mare", "url": f"{SITE}#menu", "inLanguage": "it-IT", "hasMenuSection": sections}
    website = {
        "@type": "WebSite",
        "@id": f"{SITE}#website",
        "url": SITE,
        "name": "Pizza & Mare",
        "alternateName": "Pizza e Mare Terni",
        "inLanguage": "it-IT",
        "publisher": {"@id": f"{SITE}#restaurant"},
    }
    webpage = {
        "@type": "WebPage",
        "@id": f"{SITE}#webpage",
        "url": SITE,
        "name": "Pizzeria da asporto a Terni | Pizza & Mare",
        "isPartOf": {"@id": f"{SITE}#website"},
        "about": {"@id": f"{SITE}#restaurant"},
        "primaryImageOfPage": {"@type": "ImageObject", "url": f"{SITE}og-image.jpg", "width": 1200, "height": 630},
        "inLanguage": "it-IT",
    }
    graph = {"@context": "https://schema.org", "@graph": [website, webpage, restaurant, menu]}
    count = sum(len(s["hasMenuItem"]) for s in sections)
    return json.dumps(graph, ensure_ascii=False, indent=1), count


def main():
    src = INDEX.read_text(encoding="utf-8")
    data, count = build(src)
    new = re.sub(r'<script type="application/ld\+json">.*?</script>', lambda _: f'<script type="application/ld+json">\n{data}\n</script>', src, count=1, flags=re.S)
    INDEX.write_text(new, encoding="utf-8")
    print(f"JSON-LD aggiornato: {count} voci di menù.")


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Genera public/privacy.html e public/cookie.html.

Uso:  python3 scripts/build-legal.py
I dati del titolare stanno qui sotto: cambiali qui e rilancia lo script.
"""
import html
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
UPDATED = "16 dicembre 2026"

TITOLARE = {
    "nome": "Pizza & Mare",
    "ragione_sociale": "I Pizzai di Dejene Kidist Tefera",  # impresa individuale (visura camerale)
    "piva": "01704780558",
    "rea": "TR-361432",
    "pec": "ipizzai@pec.it",
    "indirizzo": "Via Nicola Antonelli 2/B, 05100 Terni (TR)",
    "email": "pizzamare946@gmail.com",
    "telefono": "+39 352 227 0825",
    "telefono_label": "352 22 70 825",
}

e = lambda s: html.escape(s, quote=True)


def titolare_block():
    t = TITOLARE
    name = t["ragione_sociale"] or t["nome"]
    lines = [f"<b>{e(name)}</b>"]
    if t["ragione_sociale"] and t["ragione_sociale"] != t["nome"]:
        lines.append(f"insegna “{e(t['nome'])}”")
    lines.append(e(t["indirizzo"]))
    if t["piva"]:
        lines.append(f"P.IVA {e(t['piva'])} · REA {e(t['rea'])}")
    if t.get("pec"):
        lines.append(f'PEC <a href="mailto:{e(t["pec"])}">{e(t["pec"])}</a>')
    lines.append(f'Email <a href="mailto:{e(t["email"])}">{e(t["email"])}</a>')
    lines.append(f'Telefono e WhatsApp <a href="tel:{e(t["telefono"].replace(" ", ""))}">{e(t["telefono_label"])}</a>')
    return "<br>".join(lines)


def page(slug, title, description, body):
    return f"""<!doctype html>
<html lang="it-IT">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)} | Pizza &amp; Mare Terni</title>
<meta name="description" content="{e(description)}">
<meta name="robots" content="noindex,follow">
<link rel="canonical" href="https://pizzaemareterni.it/{slug}">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta name="theme-color" content="#2a35b8">
<link rel="stylesheet" href="/assets/fonts/fonts.css">
<style>
body{{margin:0;background:#f2fafc;color:#16226b;font-family:'Barlow',Arial,sans-serif;font-size:18px;line-height:1.55}}
header{{background:#fff;border-bottom:3px solid #9fd3ea}}
.bar{{max-width:860px;margin:0 auto;padding:14px 20px;display:flex;align-items:center;justify-content:space-between;gap:12px}}
.logo{{font-family:'Lilita One','Arial Black',sans-serif;font-style:italic;font-size:clamp(22px,6vw,28px);color:#2a35b8;text-decoration:none;white-space:nowrap}}
.logo span{{color:#1aa3b5}}
.back{{font-family:'Barlow Condensed','Arial Narrow',sans-serif;font-weight:700;font-size:18px;text-transform:uppercase;letter-spacing:.04em;color:#2a35b8;text-decoration:none;white-space:nowrap}}
main{{max-width:860px;margin:0 auto;padding:28px 20px 64px;box-sizing:border-box}}
h1{{font-family:'Lilita One','Arial Black',sans-serif;font-style:italic;font-weight:400;font-size:clamp(34px,7vw,52px);line-height:1.05;color:#2a35b8;margin:0 0 6px}}
.upd{{color:#3d4a78;font-size:15px;margin:0 0 24px}}
h2{{font-family:'Barlow Condensed','Arial Narrow',sans-serif;font-weight:700;font-size:26px;text-transform:uppercase;letter-spacing:.03em;margin:34px 0 8px}}
h3{{font-size:19px;margin:20px 0 4px}}
p,li{{color:#26315f}}
a{{color:#2a35b8}}
.box{{background:#fff;border:2px solid #bfe0ee;border-radius:14px;padding:16px 18px}}
table{{width:100%;border-collapse:collapse;background:#fff;border:2px solid #bfe0ee;border-radius:14px;overflow:hidden;font-size:16px}}
th,td{{text-align:left;padding:10px 12px;border-bottom:1px solid #d9ecf4;vertical-align:top}}
th{{background:#e9f5fa;font-family:'Barlow Condensed','Arial Narrow',sans-serif;font-size:17px;text-transform:uppercase;letter-spacing:.03em}}
.wrap{{overflow-x:auto}}
footer{{background:#101a5c;color:#d5e4ff;font-size:15px}}
footer .bar{{flex-wrap:wrap}}
footer a{{color:#fff}}
</style>
</head>
<body>
<header><div class="bar"><a class="logo" href="/">PIZZA <span>&amp;</span> MARE</a><a class="back" href="/">← Torna al sito</a></div></header>
<main>
<h1>{e(title)}</h1>
<p class="upd">Ultimo aggiornamento: {UPDATED}</p>
{body}
</main>
<footer><div class="bar"><span>{e(TITOLARE["ragione_sociale"] or TITOLARE["nome"])} · {e(TITOLARE["indirizzo"])}{(" · P.IVA " + e(TITOLARE["piva"])) if TITOLARE["piva"] else ""}</span><span><a href="/privacy.html">Privacy</a> · <a href="/cookie.html">Cookie</a></span></div></footer>
</body>
</html>
"""


PRIVACY = f"""
<p>Questa informativa spiega quali dati personali raccogliamo quando usi il sito <b>pizzaemareterni.it</b>, perché lo facciamo e quali sono i tuoi diritti, ai sensi degli articoli 13 e 14 del Regolamento (UE) 2016/679 (“GDPR”) e del D.lgs. 196/2003.</p>

<h2>1. Titolare del trattamento</h2>
<div class="box">{titolare_block()}</div>

<h2>2. Quali dati trattiamo e perché</h2>

<h3>Ordini online con ritiro in pizzeria</h3>
<p><b>Dati:</b> nome, numero di telefono, orario di ritiro, prodotti ordinati, totale e le note che scrivi (gusti, allergie o intolleranze).</p>
<p><b>Finalità:</b> ricevere e preparare il tuo ordine, contattarti se serve (per esempio per un ritardo o un prodotto non disponibile) e consegnartelo al ritiro.</p>
<p><b>Base giuridica:</b> esecuzione del contratto che concludi con noi ordinando (art. 6, par. 1, lett. b GDPR). Le indicazioni su allergie e intolleranze che scegli di scriverci sono trattate solo per preparare il tuo ordine in sicurezza e solo perché ce le comunichi tu (art. 9, par. 2, lett. a GDPR).</p>
<p><b>Come funziona:</b> l’ordine ci arriva come email. I dati servono solo per quell’ordine e non li usiamo per pubblicità.</p>
<p><b>Conservazione:</b> per il tempo necessario a gestire l’ordine e non oltre 12 mesi, salvo che la legge ci obblighi a conservarli più a lungo (per esempio per obblighi fiscali o per difenderci in caso di contestazioni).</p>

<h3>Club fedeltà</h3>
<p><b>Dati:</b> nome, numero di cellulare, codice della carta, punti, numero di ordini e vantaggi usati.</p>
<p><b>Finalità:</b> gestire la carta fedeltà e i vantaggi del regolamento. Solo se ci dai il consenso, inviarti offerte e promozioni via WhatsApp o SMS.</p>
<p><b>Base giuridica:</b> la tua richiesta di adesione al programma (art. 6, par. 1, lett. b GDPR); per le offerte, il tuo consenso (art. 6, par. 1, lett. a GDPR), che puoi revocare in ogni momento scrivendoci, senza conseguenze sulla carta.</p>
<p><b>Conservazione:</b> fino alla cancellazione della carta o al massimo 24 mesi dall’ultimo utilizzo.</p>

<h3>Contatti per telefono, WhatsApp o email</h3>
<p>Se ci chiami o ci scrivi usiamo i dati che ci dai (numero, nome, contenuto del messaggio) solo per risponderti e gestire la tua richiesta (art. 6, par. 1, lett. b GDPR). Per WhatsApp vale anche l’informativa di WhatsApp/Meta.</p>

<h3>Dati tecnici di navigazione</h3>
<p>Quando visiti il sito, il servizio che lo ospita registra in automatico alcuni dati tecnici (indirizzo IP, data e ora, pagina richiesta, tipo di browser) per farlo funzionare, proteggerlo da abusi e risolvere errori. Base giuridica: nostro legittimo interesse alla sicurezza e al funzionamento del sito (art. 6, par. 1, lett. f GDPR). Questi registri vengono cancellati automaticamente dopo pochi giorni. Non usiamo strumenti di statistica o di profilazione.</p>

<h2>3. Sei obbligato a darci i dati?</h2>
<p>No, ma senza nome e telefono non possiamo accettare un ordine online o attivare la carta del Club. Puoi sempre ordinare chiamandoci o passando in pizzeria. Le note e il consenso alle offerte sono facoltativi.</p>

<h2>4. Chi tratta i dati per nostro conto</h2>
<p>I dati sono trattati da noi e da questi fornitori tecnici, che agiscono come responsabili del trattamento (art. 28 GDPR) e li usano solo per fornirci il servizio:</p>
<div class="wrap"><table>
<tr><th>Fornitore</th><th>Servizio</th><th>Dove</th></tr>
<tr><td>Vercel Inc.</td><td>Hosting del sito e funzioni che ricevono gli ordini</td><td>USA, con server anche in UE</td></tr>
<tr><td>Resend (Plus Five Five, Inc.)</td><td>Invio dell’email con l’ordine alla pizzeria</td><td>USA, invio dalla regione UE (Irlanda)</td></tr>
<tr><td>Google LLC / Google Ireland Ltd.</td><td>Casella email che riceve gli ordini (Gmail)</td><td>UE / USA</td></tr>
<tr><td>Supabase, Inc.</td><td>Archivio delle carte del Club fedeltà, quando attivo</td><td>Server in UE</td></tr>
</table></div>
<p>Non vendiamo né cediamo i tuoi dati a terzi per pubblicità. Possiamo comunicarli alle autorità solo se la legge lo impone.</p>

<h2>5. Trasferimenti fuori dall’Unione europea</h2>
<p>Alcuni fornitori hanno sede negli Stati Uniti. In questi casi il trasferimento avviene sulla base della decisione di adeguatezza della Commissione europea (EU-U.S. Data Privacy Framework) per le società certificate o delle Clausole contrattuali standard approvate dalla Commissione (art. 45 e 46 GDPR).</p>

<h2>6. I tuoi diritti</h2>
<p>In ogni momento puoi chiederci di:</p>
<ul>
<li>sapere quali dati abbiamo su di te e averne copia (accesso, art. 15);</li>
<li>correggerli (rettifica, art. 16) o cancellarli (art. 17);</li>
<li>limitarne l’uso (art. 18) o riceverli in un formato leggibile (portabilità, art. 20);</li>
<li>opporti al trattamento basato sul legittimo interesse (art. 21);</li>
<li>revocare il consenso alle offerte, senza effetti sui trattamenti già fatti.</li>
</ul>
<p>Per farlo scrivi a <a href="mailto:{e(TITOLARE['email'])}">{e(TITOLARE['email'])}</a> o chiamaci al {e(TITOLARE['telefono_label'])}. Rispondiamo entro un mese.</p>
<p>Se ritieni che i tuoi dati siano trattati in modo non corretto puoi proporre reclamo al <a href="https://www.garanteprivacy.it" target="_blank" rel="noopener">Garante per la protezione dei dati personali</a>.</p>

<h2>7. Cookie</h2>
<p>Il sito non usa cookie di profilazione né di statistica. Tutti i dettagli sono nella <a href="/cookie.html">Cookie policy</a>.</p>

<h2>8. Modifiche</h2>
<p>Possiamo aggiornare questa informativa, per esempio se attiviamo il pagamento online. La versione in vigore è sempre questa pagina, con la data di ultimo aggiornamento in alto.</p>
"""

COOKIE = """
<p>Questa pagina spiega come il sito <b>pizzaemareterni.it</b> usa i cookie e strumenti simili, secondo l’art. 122 del Codice privacy e le Linee guida del Garante del 10 giugno 2021.</p>

<h2>In breve</h2>
<div class="box"><b>Non usiamo cookie di profilazione, di pubblicità o di statistica</b>, né nostri né di altre aziende. Il sito usa solo strumenti tecnici indispensabili per funzionare, che per legge non richiedono il tuo consenso: per questo non ti mostriamo un banner.</div>

<h2>Cosa salva il sito sul tuo dispositivo</h2>
<p>Al posto dei cookie il sito usa la memoria del browser (localStorage e sessionStorage) solo per queste funzioni:</p>
<div class="wrap"><table>
<tr><th>Nome</th><th>A cosa serve</th><th>Durata</th></tr>
<tr><td>pizzaMareClub</td><td>Ricorda la tua carta del Club fedeltà su questo dispositivo, così la ritrovi quando torni.</td><td>Finché non la cancelli o svuoti i dati del browser</td></tr>
<tr><td>pizzaMareCheckout</td><td>Tiene il carrello mentre completi un pagamento online (funzione non ancora attiva).</td><td>Fino alla chiusura della scheda</td></tr>
<tr><td>pmPin</td><td>Solo per il personale: mantiene l’accesso alla pagina della cassa.</td><td>Fino alla chiusura della scheda</td></tr>
</table></div>
<p>Questi dati restano sul tuo dispositivo e non servono a seguirti su altri siti.</p>

<h2>Servizi di terze parti</h2>
<p>I caratteri tipografici e tutte le immagini sono ospitati sul nostro sito: aprendo le pagine il tuo browser non contatta Google o altri servizi esterni.</p>
<p>Alcuni pulsanti portano a servizi esterni solo se li tocchi: <b>WhatsApp</b> (per scriverci), <b>Google Maps</b> (per l’indirizzo) e, quando attivo, Google per lasciare una recensione. Da quel momento sei sul loro sito e valgono le loro regole sui cookie.</p>

<h2>Come cancellare i dati salvati</h2>
<p>Puoi eliminarli in qualsiasi momento dalle impostazioni del browser, alla voce che cancella i dati dei siti (per esempio “Cancella dati di navigazione” in Chrome o “Rimuovi tutti i dati dei siti web” in Safari). Se cancelli <i>pizzaMareClub</i>, la carta sparisce solo da questo dispositivo.</p>

<h2>Modifiche</h2>
<p>Se in futuro aggiungeremo strumenti che richiedono il consenso, per esempio statistiche o pagamenti online, aggiorneremo questa pagina e ti chiederemo il consenso prima di attivarli.</p>
<p>Per tutto il resto sul trattamento dei dati leggi l’<a href="/privacy.html">Informativa privacy</a>.</p>
"""


def main():
    out = ROOT / "public"
    (out / "privacy.html").write_text(page("privacy.html", "Informativa privacy", "Come Pizza & Mare a Terni tratta i dati personali di chi ordina online, aderisce al Club o ci contatta.", PRIVACY), encoding="utf-8")
    (out / "cookie.html").write_text(page("cookie.html", "Cookie policy", "Il sito di Pizza & Mare non usa cookie di profilazione o statistica: solo strumenti tecnici.", COOKIE), encoding="utf-8")
    print("Pagine legali aggiornate.", "Titolare:", TITOLARE["ragione_sociale"] or "(manca)", "P.IVA:", TITOLARE["piva"] or "(manca)")


if __name__ == "__main__":
    main()

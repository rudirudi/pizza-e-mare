# Pizza & Mare

Sito statico della pizzeria d'asporto Pizza & Mare.

- `public/index.html`: pagina unica con menù completo, offerte e carrello
- `public/assets/`: immagini
- `lib/catalog.js`: catalogo e prezzi autorizzati dal server per Stripe Checkout
- `api/`: creazione e verifica delle sessioni Stripe Checkout e webhook
- sezione `#club` in `public/index.html`: Club Pizza & Mare, carta fedeltà (iscrizione, carta digitale con QR, raccolta punti, regolamento e informativa privacy)
- `public/cassa.html`: pagina per il personale (PIN) per registrare ordini e consegnare i premi del Club
- `api/club.js` e `supabase/club.sql`: API e database del Club su Supabase
- `public/robots.txt` e `public/sitemap.xml`: indicizzazione e scoperta della pagina
- `vercel.json`: configurazione Vercel (nessuna build, cartella `public`)

Il pagamento online usa Stripe Checkout e richiede `STRIPE_SECRET_KEY` nelle variabili d'ambiente Vercel. Per il webhook serve anche `STRIPE_WEBHOOK_SECRET`.

Il sito è indicizzabile sull'URL canonico `https://pizza-e-mare.vercel.app/`. Quando sarà collegato il dominio definitivo, aggiornare in `public/index.html`, `public/robots.txt` e `public/sitemap.xml` l'URL canonico e gli URL dei dati strutturati/social.


Il Club Pizza & Mare richiede nelle variabili d'ambiente Vercel `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` e `CLUB_STAFF_PIN` (almeno 6 cifre), e lo schema `supabase/club.sql` applicato al database. Senza queste variabili la pagina funziona in modalità anteprima e le tessere non valgono in cassa.

## Ordini via email

Gli ordini con pagamento al ritiro passano da `api/order.js`: il server ricontrolla prodotti e prezzi su `lib/catalog.js` e manda il riepilogo a `pizzamare946@gmail.com` (si cambia con la variabile `ORDER_EMAIL` su Vercel).

- Invio predefinito: FormSubmit, gratuito e senza chiavi. La prima volta arriva una mail "Activate Form" da confermare; finché non è confermata il sito chiede al cliente di chiamare.
- In alternativa, impostando `RESEND_API_KEY` (e `ORDER_FROM`) su Vercel, l'invio passa a Resend.

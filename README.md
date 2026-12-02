# Client-Payment · ClientX Plan 2027

Landing page + payment funnel (landing, order form, calendar). Static site + one Cloudflare Pages Function. **Deploy it as Cloudflare *Pages*, not as a Worker.**

```
index.html  reserver.html  rdv.html  merci.html   pages
styles.css  app.js  env.js                         code (env.js = local defaults, regenerated at build time)
img/  fonts/  _headers  robots.txt                 assets
functions/api/notify.js                            Pages Function: Google Chat notification
scripts/build.mjs                                  build: copies the site to dist/ and writes dist/env.js from the variables
```

## Deploy on Cloudflare Pages (one time)

1. Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** tab → **Connect to Git** → pick `celbarrah/Client-Payment`, branch `main`.
2. Build settings:

| Field | Value |
|---|---|
| Framework preset | None |
| Build command | `npm run build` (same as `node scripts/build.mjs`) |
| Build output directory | `dist` |
| Root directory | *(empty)* |

   There is no "deploy command" with Pages: every push to `main` builds and deploys by itself.
3. **Settings → Variables and secrets** (add them for *Production*, and for *Preview* if you want):

| Name | Type | Example | Purpose |
|---|---|---|---|
| `META_PIXEL_ID` | Plaintext | `1234567890` (several: `111,222`) | Meta pixel |
| `GTM_ID` | Plaintext | `GTM-XXXXXXX` | Google Tag Manager |
| `GOOGLE_TAG_ID` | Plaintext | `G-XXXXXXXXXX` | Google tag (leave empty if Google runs inside GTM) |
| `WHATSAPP` | Plaintext | `2126XXXXXXXX` | Enables the "Une question ? WhatsApp" buttons |
| `SITE_URL` | Plaintext | `https://plan.clientx.ai` | Canonical link of the pages |
| `GHL_PIT` | **Secret** | the private integration token of the sub-account | The brief updates the CRM **directly through its API** (contact fields, note, opportunity fields): no n8n involved. Needs the scopes contacts (read + write) and opportunities (read + write). |
| `GHL_LOCATION_ID` | Plaintext | `sMBdtpAowNv22pz2kxma` | The sub-account the brief is written to. A contact id from another sub-account is refused. |
| `GOOGLE_CHAT_WEBHOOK_URL` | **Secret** | the Google Chat webhook link | Team notification when a brief is submitted (with the result of the CRM update) |

   Empty or missing variable = that feature is off. After any change: **Deployments → Retry deployment** (variables are read at build time), except `GOOGLE_CHAT_WEBHOOK_URL`, which is read at runtime.
4. **Custom domains → Set up a custom domain** → enter the subdomain (for example `plan.clientx.ai`). Cloudflare shows a CNAME to add at the DNS provider of `clientx.ai`: add only that one record.

## After the first deployment
- In both CRM payment links, set the redirect after payment to `https://<your-subdomain>/merci.html?offer=diag` (990 DH link) and `https://<your-subdomain>/merci.html?offer=plan` (2 490 DH link). The brief is reached only from the WhatsApp/e-mail template link, which carries the contact id: `https://<your-subdomain>/brief.html?cid={{contact.id}}&offer=diag&first_name={{contact.first_name}}&last_name={{contact.last_name}}&email={{contact.email}}&phone={{contact.phone}}` (use `offer=plan` in the 2 490 DH template).
- In GTM, create *Custom event* triggers named `generate_lead`, `begin_checkout`, `purchase`, `schedule`.
  If Meta runs inside GTM leave `META_PIXEL_ID` empty (otherwise events count twice).

## Local development
```
npm run build      # builds dist/ using the variables of your shell
npm run dev        # builds, then serves dist/ + the function on http://localhost:8788
```
Local secret for the function: create `.dev.vars` containing `GOOGLE_CHAT_WEBHOOK_URL=...` (it is git-ignored).
Manual deployment without Git: `npm run deploy` (needs `npx wrangler login`).

## Order page
- The page has no contact form: the client picks a formula, clicks **Payer**, and the payment page opens in a pop-up on the same page (an iframe of the CRM payment link, with a "open in a new tab" fallback). The client types name, e-mail and phone on the payment page itself.
- After payment, the redirect (`merci.html?offer=...`) loads inside the pop-up and immediately takes over the whole window.
- **Payzone logo:** `img/payzone.svg`, used in the order page header, under the pay button, in the payment pop-up and in the landing footer.
- Favicon: `favicon.png` and `apple-touch-icon.png` (the ClientX X).

## Ad tags (written in the code)
Meta Pixel `1250950373673981` and LinkedIn Insight `10832177` are written in the `<head>` of every page (their `<noscript>` images right after `<body>`). Keep `META_PIXEL_ID` **empty** in Cloudflare: the pixel is already in the page, and the code never starts a second one even if the variable is filled by mistake. The site sends: Lead + InitiateCheckout when "Payer" is clicked, Purchase on the brief / thank-you pages, Schedule on a booking. LinkedIn only has the base tag (no conversion IDs yet).

## Calendar version
`calendar-version/` is a copy of the landing page without payment: the booking calendar is on the page. It is not published by this project (the build only copies the root pages). See its own README.

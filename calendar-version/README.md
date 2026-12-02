# ClientX · Plan 2027 (calendar version)

Same landing page as the paid version, with **no payment**: the booking calendar sits on the page itself.

- `index.html` is the only live page. The booking calendar (CRM "Consultation 1 h") loads on the page when the visitor scrolls near it, and it receives the ad parameters (`utm_*`, `gclid`, `fbclid`) so the CRM keeps the source.
- `_disabled/` holds the pages that are switched off here: `reserver.html`, `brief.html`, `rdv.html`, `merci.html` and the brief server function (`functions/api/notify.js`). Nothing in that folder is published (the build only copies the root pages). To bring a page back, move it to the root.
- Conversion = a finished booking: Meta **Lead** + **Schedule**, Google/GTM `generate_lead` + `schedule`, and a confirmation message on the page. It relies on the calendar widget telling the page that the booking is done (message `booking-complete`): check it on the first real booking.

## Deploy (Cloudflare Pages)
Build command `npm run build`, output directory `dist`, no root directory.
Variables (all optional): `META_PIXEL_ID`, `GTM_ID`, `GOOGLE_TAG_ID`, `WHATSAPP`, `SITE_URL`. No secret and no server function are needed in this version.

```
npm run build   # builds dist/
npm run dev     # builds, then serves dist/ on http://localhost:8788
```

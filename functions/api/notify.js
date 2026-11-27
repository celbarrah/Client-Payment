// Cloudflare Pages Function: POST /api/notify
// Called by reserver.html right before the visitor is sent to the payment page.
// Posts one message to the team's Google Chat space. The Chat webhook URL (it contains a key and a token)
// lives ONLY in the environment variable GOOGLE_CHAT_WEBHOOK_URL, never in the page code.

const OFFERS = {
  diag: { n: 1, name: 'Diagnostic', price: 990 },
  plan: { n: 2, name: 'Diagnostic + Plan 90 jours', price: 2490 },
};

// Plain text only: no control characters, bounded length, nothing that could open a Chat card or ping everyone.
const t = (v, max = 120) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/[*_~`<>]/g, '').trim().slice(0, max) || '—';
const dh = n => n.toLocaleString('fr-FR').replace(/[  ]/g, ' ') + ' DH TTC';

const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export async function onRequestPost({ request, env }) {
  // Only our own pages may call this.
  const origin = request.headers.get('Origin');
  if (origin) { try { if (new URL(origin).host !== new URL(request.url).host) return json({ ok: false }, 403); } catch { return json({ ok: false }, 403); } }

  const url = (env.GOOGLE_CHAT_WEBHOOK_URL || '').trim();
  if (!url) return json({ ok: false, error: 'not_configured' }, 503);

  let b;
  try { b = JSON.parse(await request.text()); } catch { return json({ ok: false }, 400); }
  const offer = OFFERS[b && b.order && b.order.offer];
  if (!b || b.event !== 'checkout' || !offer) return json({ ok: false }, 400);

  const c = b.contact || {};
  const u = b.utm || {};
  const src = [u.utm_source, u.utm_medium, u.utm_campaign].filter(Boolean).map(x => t(x, 60)).join(' / ');
  const lines = [
    '*Nouveau lead Plan 2027 : formulaire envoyé, redirigé vers le paiement*',
    '',
    `*Formule :* Paiement ${offer.n} · ${offer.name}`,
    `*Total :* ${dh(offer.price)}`,
    '',
    `*Nom :* ${t(c.name)}`,
    `*Entreprise :* ${t(c.company)}`,
    `*WhatsApp :* ${t(c.whatsapp, 30)}`,
    `*E-mail :* ${t(c.email, 100)}`,
  ];
  if (src) lines.push(`*Source :* ${src}`);
  lines.push('', '_Le paiement n’est pas encore confirmé : il apparaîtra dans le CRM une fois réglé._');

  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8' }, body: JSON.stringify({ text: lines.join('\n') }) });
    return json({ ok: r.ok }, r.ok ? 200 : 502);
  } catch { return json({ ok: false }, 502); }
}

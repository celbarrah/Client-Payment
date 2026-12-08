/* ClientX · Funnel Plan 2027
   Les identifiants (pixel Meta, GTM, tag Google, webhook CRM, WhatsApp) se règlent dans env.js, pas ici.
   Ici : liens de paiement Payzone et calendrier (déjà renseignés). */
window.CX = (function () {
  const ENV = window.CX_ENV || {};
  const CONFIG = {
    whatsapp: String(ENV.WHATSAPP || '').replace(/\D/g, ''),
    notify: ENV.NOTIFY_URL === undefined ? 'api/notify' : String(ENV.NOTIFY_URL || ''),
    webhook: String(ENV.WEBHOOK_URL || '').trim(),
    sheet: 'https://script.google.com/macros/s/AKfycbzQAvMLQjKB6uM7WacBR6YXCtiVoYM-iBFH8zaEYaBCeC1g2W99fcBIyWSoVcHclpht/exec?key=CHANGE-ME', // Google Sheet "Brief Leads" (Apps Script)
    metaPixel: ENV.META_PIXEL_ID || '',
    gtm: ENV.GTM_ID || '',
    googleTag: ENV.GOOGLE_TAG_ID || '',
    paymentParams: {         // nom du paramètre lu par le lien de paiement du CRM : { champ du site: paramètre dans l'URL }
      first_name: 'firstName', last_name: 'lastName', email: 'email', phone: 'phone'
    },
    payment: {               // lien de paiement Payzone (CRM ClientX.ma > Paiements > Liens de paiement)
      plan: 'https://link.clientx.ai/payment-link/6b0990b221a48a3872d29ce7' // Plan de croissance 2027, 990 DH TTC
    },
    booking: 'https://link.clientx.ai/widget/booking/7RrLp1LUYbmUYBpxZ2dw' // calendrier « Consultation 1 h » (Reda et Younes)
  };

  /* Prix TTC (TVA 20 % comprise) : 990 TTC = 825 HT + 165 TVA. Une seule formule ; l'ancien code "diag" (liens WhatsApp / retour de paiement déjà envoyés) y mène aussi. */
  const OFFERS = {
    plan: { id: 'plan', name: 'Plan de croissance 2027', price: 990, listPrice: 2490, call: 'Séance de 90 min', delay: 'après 5 jours ouvrés d’analyse',
      items: ['Analyse de votre tunnel et coût par client', 'Vos priorités et votre stratégie d’acquisition pour 2027', 'Les agents IA à mettre en place, et dans quel ordre', 'Votre plan présenté en visio par votre consultant'] }
  };
  Object.defineProperty(OFFERS, 'diag', { value: OFFERS.plan, enumerable: false });
  Object.defineProperty(CONFIG.payment, 'diag', { value: CONFIG.payment.plan, enumerable: false });
  const TVA = 0.2;
  const ht = ttc => ttc / (1 + TVA);

  const mem = {};
  const store = {
    get(k) { try { const v = localStorage.getItem('cx_' + k); return v ? JSON.parse(v) : (mem[k] ?? null); } catch (e) { return mem[k] ?? null; } },
    set(k, v) { mem[k] = v; try { localStorage.setItem('cx_' + k, JSON.stringify(v)); } catch (e) {} }
  };

  /* true quand la page tourne dans un cadre (aperçu) : les liens externes s'ouvrent alors dans un nouvel onglet */
  const framed = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();

  /* Identifiant du contact passé par le CRM dans le lien du brief : brief.html?cid={{contact.id}}.
     Gardé en mémoire de session : il survit au passage brief → calendrier. */
  const params = (() => { try { return new URLSearchParams(location.search); } catch (e) { return new URLSearchParams(); } })();
  /* Valeur lisible d'un paramètre d'URL (plusieurs noms possibles). Les champs de fusion non remplacés par le CRM, du type {{contact.email}}, sont ignorés. */
  const qget = (...names) => { for (const k of names) { const v = (params.get(k) || '').trim(); if (v && v.indexOf('{{') < 0 && v.indexOf('%7B') < 0) return v.slice(0, 160); } return ''; };

  /* Coordonnées reçues dans l'URL (lien du CRM) : mémorisées, elles complètent ou remplacent celles saisies sur la page de commande */
  (function captureContact() {
    try {
      const first = qget('first_name', 'firstname', 'prenom', 'fname'), last = qget('last_name', 'lastname', 'nom', 'lname');
      const name = (first + ' ' + last).trim() || qget('name', 'full_name', 'fullname');
      const found = { name, email: qget('email', 'mail', 'e-mail'), whatsapp: qget('phone', 'whatsapp', 'tel', 'mobile'), company: qget('company', 'company_name', 'entreprise') };
      const cur = store.get('contact') || {}, next = Object.assign({}, cur);
      Object.keys(found).forEach(k => { if (found[k]) next[k] = found[k]; });
      if (JSON.stringify(next) !== JSON.stringify(cur)) store.set('contact', next);
      const of = qget('offer', 'formule');
      if (of === 'diag' || of === 'plan') { store.set('offer', 'plan'); store.set('offer_url', 'plan'); }
    } catch (e) {}
  })();

  /* Lien de paiement de la formule, avec les coordonnées du client déjà remplies */
  function payUrl(offerId, contact) {
    const base = CONFIG.payment[offerId]; if (!base) return '';
    const c = contact || {}, names = String(c.name || '').trim().split(/\s+/).filter(Boolean);
    const values = { first_name: names[0] || '', last_name: names.slice(1).join(' '), email: c.email || '', phone: c.whatsapp || '' };
    const q = new URLSearchParams();
    Object.keys(CONFIG.paymentParams).forEach(k => { if (CONFIG.paymentParams[k] && values[k]) q.set(CONFIG.paymentParams[k], values[k]); });
    const s = q.toString();
    return s ? base + (base.indexOf('?') >= 0 ? '&' : '?') + s : base;
  }

  const ref = () => {
    const fromUrl = qget('cid', 'contact_id', 'contactid', 'ref', 'id');
    try { if (fromUrl) sessionStorage.setItem('cx_cid', fromUrl); return fromUrl || sessionStorage.getItem('cx_cid') || ''; } catch (e) { return fromUrl; }
  };

  /* Identifiant de l'opportunité passé dans le lien du brief : brief.html?cid=...&oid=... (même principe que cid) */
  const oref = () => {
    const fromUrl = qget('oid', 'opportunity_id', 'opportunityid', 'opp');
    try { if (fromUrl) sessionStorage.setItem('cx_oid', fromUrl); return fromUrl || sessionStorage.getItem('cx_oid') || ''; } catch (e) { return fromUrl; }
  };

  /* Origine de la visite : TOUS les paramètres utm_* (utm_source, utm_medium, utm_campaign, utm_content, utm_term,
     utm_id, utm_asset, utm_source_platform, utm_creative_format, …) et les identifiants de clic des régies.
     Mémorisés dès la première page, gardés jusqu'à l'envoi du lead. utm = dernière visite avec paramètres (remplacée en bloc), utm_first = première visite. */
  const CLICK_IDS = ['gclid', 'gbraid', 'wbraid', 'gad_source', 'gad_campaignid', 'dclid', 'fbclid', 'msclkid', 'ttclid', 'twclid', 'li_fat_id', 'epik', 'sccid', 'rdt_cid', 'matchtype', 'network', 'campaignid', 'adgroupid', 'creative', 'keyword', 'placement', 'device', 'ref_source', 'src', 'sck'];
  const cookie = n => { try { const m = document.cookie.match(new RegExp('(?:^|; )' + n + '=([^;]*)')); return m ? decodeURIComponent(m[1]) : ''; } catch (e) { return ''; } };
  function captureAttribution() {
    try {
      const cur = {};
      params.forEach((v, k) => {
        const key = k.toLowerCase();
        if (!/^[a-z0-9_]{1,50}$/.test(key) || !v) return;
        if (key.indexOf('utm_') === 0 || CLICK_IDS.indexOf(key) >= 0) cur[key] = String(v).trim().slice(0, 300);
      });
      if (Object.keys(cur).length) {
        store.set('utm', cur); // une nouvelle visite avec des paramètres remplace l'ensemble : pas de mélange entre deux campagnes
        if (!store.get('utm_first')) store.set('utm_first', Object.assign({ landing_page: location.pathname }, cur));
      }
      if (!store.get('referrer') && document.referrer) { try { if (new URL(document.referrer).host !== location.host) store.set('referrer', document.referrer.slice(0, 300)); } catch (e) {} }
    } catch (e) {}
  }
  captureAttribution();
  /* Tout ce qui décrit l'origine du lead, prêt à être joint au webhook */
  const attribution = () => Object.assign({}, store.get('utm') || {}, { fbp: cookie('_fbp'), fbc: cookie('_fbc') || ((store.get('utm') || {}).fbclid ? 'fb.1.' + Date.now() + '.' + store.get('utm').fbclid : ''), _ga: cookie('_ga') });

  /* ---- Suivi : Google Tag Manager (GTM-WGJ3SDLL) est installé dans le <head> de chaque page. Meta, Google Ads et LinkedIn se règlent dans GTM. ---- */
  window.dataLayer = window.dataLayer || [];

  /* Événements du parcours (un seul appel : Meta, GTM/dataLayer et tag Google reçoivent chacun le leur) :
       checkout  = clic sur « Payer » (coordonnées saisies) → Meta Lead + InitiateCheckout ; GA4 generate_lead + begin_checkout
       purchase  = retour de paiement                       → Meta Purchase ; GA4 purchase
       booking   = créneau réservé                          → Meta Schedule ; GA4 schedule
     Dans GTM, déclencheurs « Événement personnalisé » portant ces noms ; les valeurs sont dans le dataLayer (value, currency, items…). */
  const GA_EVENTS = { checkout: ['generate_lead', 'begin_checkout'], purchase: ['purchase'], booking: ['schedule'], brief_complete: ['brief_complete'] };
  function track(event, o) {
    const order = o && typeof o === 'object' ? o : null;
    const value = order ? order.ttc : (typeof o === 'number' ? o : undefined);
    const base = value ? { value, currency: 'MAD' } : {};
    (GA_EVENTS[event] || []).forEach(name => {
      const p = Object.assign({}, base);
      if (order) { p.items = [{ item_id: order.offer, item_name: order.name, price: order.ttc, quantity: 1 }]; if (name === 'purchase' && order.id) p.transaction_id = order.id; }
      try { window.dataLayer.push(Object.assign({ event: name }, p)); } catch (e) {}
    });
  }

  /* Envoie un événement au webhook du CRM et, pour « checkout », une notification à l'équipe (Google Chat, via /api/notify :
     l'URL secrète du Chat reste côté serveur). Résout au plus après 1,8 s : la page peut ensuite changer sans attendre. */
  function send(event, data) {
    track(event, data && data.order ? data.order : undefined);
    const body = JSON.stringify(Object.assign({ event, source: 'clientx-plan-2027', at: new Date().toISOString(), page: location.href, referrer: store.get('referrer') || document.referrer || '', utm: attribution(), utm_first: store.get('utm_first') || {} }, data));
    const post = url => fetch(url, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body }).catch(() => ({ failed: true }));
    const jobs = [];
    if (CONFIG.webhook) jobs.push(post(CONFIG.webhook)); else { try { console.warn('[ClientX] webhook vide : "' + event + '" non envoyé au CRM'); } catch (e) {} }
    if (event === 'brief_complete' && CONFIG.notify) jobs.push(post(CONFIG.notify));
    /* Copie du brief dans le Google Sheet (Apps Script). text/plain + no-cors : pas de pré-requête ; la page n'attend pas la réponse. */
    if (event === 'brief_complete' && CONFIG.sheet) { try { fetch(CONFIG.sheet, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body }).catch(() => {}); } catch (e) {} }
    if (!jobs.length) return Promise.resolve({ skipped: true });
    return Promise.race([Promise.all(jobs), new Promise(r => setTimeout(() => r({ timeout: true }), 1800))]);
  }

  const dh = n => Math.round(n).toLocaleString('fr-FR').replace(/[  ]/g, ' ') + ' DH';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function boot() {
    document.querySelectorAll('[data-wa]').forEach(a => {
      if (!CONFIG.whatsapp) { a.hidden = true; a.style.display = 'none'; return; }
      const text = encodeURIComponent(a.dataset.wa || 'Bonjour ClientX, j’ai une question sur la séance Plan 2027.');
      a.href = 'https://wa.me/' + CONFIG.whatsapp + '?text=' + text;
      a.target = '_blank'; a.rel = 'noopener';
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();


  /* Paiement en fenêtre, depuis n'importe quelle page : un seul clic sur « Préparer mon plan » ouvre le paiement, sans page intermédiaire. */
  function pay() {
    const o = OFFERS.plan, ttc = o.price;
    const order = { id: 'CX' + Date.now().toString(36).toUpperCase(), offer: o.id, name: o.name, ht: Math.round(ht(ttc)), ttc, method: 'card', status: 'awaiting_payment', at: new Date().toISOString() };
    store.set('offer', o.id); store.set('order', order);
    const url = payUrl(o.id, {});
    if (!url) return false;
    track('checkout', order);
    let m = document.getElementById('pm');
    if (!m) {
      const st = document.createElement('style');
      st.textContent = '.modal{position:fixed;inset:0;z-index:100;display:grid;place-items:center;padding:16px}.modal[hidden]{display:none}.modal-bg{position:absolute;inset:0;background:rgb(10 10 10/.55)}'
        + '.modal-box{position:relative;display:flex;flex-direction:column;width:min(1080px,100%);height:min(94vh,1000px);background:#fff;border-radius:24px;overflow:hidden;box-shadow:0 40px 100px -20px rgb(0 0 0/.55)}'
        + '.modal-top{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 14px 14px 20px;border-bottom:1px solid var(--line);font-size:14px;font-weight:600}'
        + '.modal-top .lockt{display:inline-flex;align-items:center;gap:8px}.modal-top .lockt svg{width:15px;height:15px;color:var(--green2)}.modal-top .pz img{height:20px;width:auto;display:block}.modal-top .pz{display:inline-flex;align-items:center}'
        + '.modal-top .x{width:40px;height:40px;border-radius:50%;border:1px solid var(--line2);background:#fff;font-size:22px;line-height:1;cursor:pointer;color:var(--ink)}.modal-top .x:hover{background:var(--soft2)}'
        + '.modal-body{position:relative;flex:1;min-height:0;background:#fff}.modal-body iframe{position:absolute;inset:0;width:100%;height:100%;border:0;background:#fff}'
        + '.spin{position:absolute;inset:0;display:grid;place-items:center;align-content:center;justify-items:center;color:var(--mute);font-size:14px;pointer-events:none;z-index:1}'
        + '.spin::before{content:"";width:34px;height:34px;border-radius:50%;border:3px solid var(--line2);border-top-color:var(--green2);animation:sp .8s linear infinite;margin-bottom:12px}@keyframes sp{to{transform:rotate(360deg)}}'
        + '.modal-foot{padding:10px 16px;border-top:1px solid var(--line);font-size:13px;color:var(--mute);text-align:center}.modal-foot a{color:var(--green2);font-weight:600}'
        + '@media(max-width:900px){.modal-box{width:min(680px,100%)}}@media(max-width:600px){.modal{padding:0}.modal-box{width:100%;height:100vh;height:100dvh;border-radius:0}}'
        + '@media(max-width:700px){.modal-body{overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;touch-action:pan-y}.modal-body iframe{position:relative;inset:auto;display:block;width:100%;height:1040px;margin-top:-80px}.modal-body iframe.tall{height:1400px}.spin{inset:0 0 auto 0;height:60vh}}';
      document.head.appendChild(st);
      m = document.createElement('div'); m.className = 'modal'; m.id = 'pm'; m.hidden = true; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-labelledby', 'pm-t');
      m.innerHTML = '<div class="modal-bg" data-close></div><div class="modal-box"><div class="modal-top"><span class="lockt" id="pm-t"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 9V7a5 5 0 0 1 10 0v2h1v9H4V9zm2 0h6V7a3 3 0 0 0-6 0z" fill="currentColor"/></svg>Paiement sécurisé · <span class="pz"><img src="img/payzone.svg" alt="Payzone"></span></span><button type="button" class="x" data-close aria-label="Fermer">×</button></div>'
        + '<div class="modal-body"><div class="spin" id="pm-spin">Chargement du paiement…</div><iframe id="pm-frame" title="Paiement sécurisé" allow="payment *" referrerpolicy="strict-origin-when-cross-origin"></iframe></div>'
        + '<p class="modal-foot">Le paiement ne s’affiche pas ? <a id="pm-open" href="#" target="_blank" rel="noopener">Ouvrir dans un nouvel onglet</a></p></div>';
      document.body.appendChild(m);
      m.addEventListener('click', e => { if (e.target.closest('[data-close]')) closePay(); });
      addEventListener('keydown', e => { if (e.key === 'Escape' && !m.hidden) closePay(); });
    }
    const frame = document.getElementById('pm-frame'); let loads = 0;
    window.__cxFocus = document.activeElement;
    document.getElementById('pm-spin').hidden = false; document.getElementById('pm-open').href = url;
    frame.classList.remove('tall');
    frame.onload = () => { document.getElementById('pm-spin').hidden = true; if (++loads > 1) { frame.classList.add('tall'); frame.parentElement.scrollTop = 0; } };
    frame.src = url; m.hidden = false; document.documentElement.style.overflow = 'hidden';
    m.querySelector('.x').focus();
    return true;
  }
  function closePay() {
    const m = document.getElementById('pm'), frame = document.getElementById('pm-frame');
    m.hidden = true; frame.onload = null; frame.src = 'about:blank'; document.documentElement.style.overflow = '';
    if (window.__cxFocus && window.__cxFocus.focus) window.__cxFocus.focus();
  }
  /* Tout bouton portant data-pay ouvre le paiement ; son href (page de commande) reste le secours si le script ne tourne pas. */
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('[data-pay]');
    if (a && !e.metaKey && !e.ctrlKey && !e.shiftKey && pay()) e.preventDefault();
  });
  addEventListener('pageshow', e => { if (e.persisted) { const m = document.getElementById('pm'); if (m && !m.hidden) closePay(); } });

  return { CONFIG, OFFERS, pay, TVA, ht, store, send, track, dh, esc, framed, ref, oref, payUrl };
})();

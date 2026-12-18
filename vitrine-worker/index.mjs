import crm from './crm-commercial.mjs';
import { hasAccess } from './access.mjs';
const maxBytes = 195_000;
const reply = (data, status = 200) => Response.json(data, {
  status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }
});

async function readForm(request, limit = maxBytes) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error('Empty request');
  const chunks = [];
  let length = 0;
  for (;;) {
    const {value, done} = await reader.read();
    if (done) break;
    length += value.length;
    if (length > limit) {
      await reader.cancel();
      throw new Error('Request too large');
    }
    chunks.push(value);
  }
  return JSON.parse(await new Blob(chunks).text());
}

async function workspace(request, env, origin) {
  if (!await hasAccess(request, env)) return reply({error:'Accès réservé'}, 401);
  if (!env.CRM_DB) return reply({error:'Base CRM indisponible'}, 503);
  if (request.method === 'GET') {
    const row = await env.CRM_DB.prepare('SELECT revision, payload FROM crm_workspace WHERE id = 1').first();
    return row ? reply({revision:row.revision, ...JSON.parse(row.payload)}) : reply({error:'Base CRM à initialiser'}, 503);
  }
  if (request.method !== 'PUT') return reply({error:'Méthode non autorisée'}, 405);
  if (request.headers.get('origin') !== origin) return reply({error:'Origine non autorisée'}, 403);
  let input;
  try { input = await readForm(request, 900000); } catch { return reply({error:'Données illisibles ou trop volumineuses'}, 400); }
  const {revision, clubs, docs, seq} = input || {};
  if (!Number.isSafeInteger(revision) || revision < 0 ||
      !Number.isSafeInteger(seq) || seq < 0 ||
      !Array.isArray(clubs) || clubs.length > 2000 ||
      !Array.isArray(docs) || docs.length > 2000 ||
      clubs.some(club => !club || typeof club.club !== 'string' || !club.club.trim() ||
        !Number.isInteger(club.stage) || club.stage < 0 || club.stage > 3) ||
      docs.some(doc => !doc || typeof doc.ref !== 'string' || !['Devis','Bon de commande'].includes(doc.type))) {
    return reply({error:'Données CRM invalides'}, 400);
  }
  const result = await env.CRM_DB.prepare(
    'UPDATE crm_workspace SET revision = revision + 1, payload = ? WHERE id = 1 AND revision = ?'
  ).bind(JSON.stringify({clubs, docs, seq}), revision).run();
  if (result.meta.changes !== 1) return reply({error:'Le CRM a été modifié. Rechargez les données avant de recommencer.'}, 409);
  return reply({revision:revision+1});
}

async function readCalendar(env) {
  const { GOOGLE_CALENDAR_ID, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN } = env;
  if (!GOOGLE_CALENDAR_ID || !GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !GOOGLE_REFRESH_TOKEN) {
    return reply({ error: 'Le calendrier Google reste à connecter.' }, 503);
  }
  const credentials = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      client_id: GOOGLE_CLIENT_ID, client_secret: GOOGLE_CLIENT_SECRET,
      refresh_token: GOOGLE_REFRESH_TOKEN, grant_type: 'refresh_token'
    })
  });
  if (!credentials.ok) return reply({ error: 'Connexion Google Agenda indisponible.' }, 502);
  const { access_token } = await credentials.json();
  const url = new URL('https://www.googleapis.com/calendar/v3/calendars/' + encodeURIComponent(GOOGLE_CALENDAR_ID) + '/events');
  const now = new Date();
  for (const [k,v] of Object.entries({
    timeMin: now.toISOString(), timeMax: new Date(+now + 90 * 86400000).toISOString(),
    singleEvents: 'true', orderBy: 'startTime', maxResults: '100',
    fields: 'items(summary,start(date,dateTime),end(date,dateTime),htmlLink)'
  })) url.searchParams.set(k,v);
  const response = await fetch(url, { headers: { authorization: 'Bearer ' + access_token } });
  if (!response.ok) return reply({ error: 'Lecture du calendrier impossible.' }, 502);
  const { items } = await response.json();
  return reply({ appointments: items || [] });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (['/crm-commercial', '/crm-commercial/', '/crm-commercial.html'].includes(url.pathname)) {
      if (!await hasAccess(request, env)) return reply({error:'Accès réservé'}, 401);
      return new Response(crm,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store','x-robots-tag':'noindex'}});
    }
    if (url.pathname === '/api/crm/workspace') return workspace(request, env, url.origin);
    if (url.pathname === '/api/agenda') {
      if (request.method !== 'GET') return reply({ error: 'Méthode non autorisée' }, 405);
      if (!await hasAccess(request, env)) return reply({ error: 'Accès réservé' }, 401);
      try { return await readCalendar(env); }
      catch { return reply({ error: 'Connexion Google Agenda indisponible.' }, 502); }
    }
    if (!['/api/devis','/api/crm/devis'].includes(url.pathname)) return env.ASSETS.fetch(request);
    if (url.pathname === '/api/crm/devis' && request.method === 'GET') {
      if (!await hasAccess(request, env)) return reply({error:'Accès réservé'}, 401);
      if (!env.CRM_DB) return reply({error:'Service indisponible'}, 503);
      const {results} = await env.CRM_DB.prepare(
        'SELECT id, submitted_at, club, contact, email, coaches, profile, channel, preferred_contact, phone, logo FROM quote_requests ORDER BY submitted_at DESC, id DESC LIMIT 100'
      ).all();
      return reply({requests:results});
    }
    if (url.pathname !== '/api/devis' || request.method !== 'POST') return reply({error:'Méthode non autorisée'}, 405);
    if (request.headers.get('origin') !== url.origin) return reply({error:'Origine non autorisée'}, 403);
    if (!env.CRM_DB) return reply({error:'Service indisponible'}, 503);
    let data;
    try { data = await readForm(request); } catch { return reply({error:'Demande illisible ou trop volumineuse'}, 400); }
    const clean = key => typeof data?.[key] === 'string' ? data[key].trim() : '';
    const club = clean('club'), contact = clean('contact'), email = clean('email');
    const coaches = data?.coaches;
    const logo = clean('logo');
    const profile = clean('profile') || 'club';
    const preferred = clean('preferred_contact') || 'email';
    const phone = clean('phone');
    const channel = clean('channel') || 'vitrine';
    if (!['club','educateur'].includes(profile) || !['email','telephone','whatsapp'].includes(preferred) ||
        !['vitrine','instagram','facebook','linkedin','recommandation','autre'].includes(channel) ||
        (phone && !/^[+0-9 .()-]{7,24}$/.test(phone)) || (preferred !== 'email' && !phone)) {
      return reply({error:'Vérifiez votre canal de contact et votre numéro.'}, 400);
    }
    if (!club || club.length > 100 || !contact || contact.length > 100 ||
        email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        !Number.isInteger(coaches) || coaches < (profile === 'club' ? 3 : 1) || coaches > 200 || (profile === 'educateur' && coaches !== 1) ||
        (logo && (logo.length > 180000 || !/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+$/.test(logo)))) {
      return reply({error:'Vérifiez les coordonnées, le nombre d’éducateurs et le logo.'}, 400);
    }
    if (clean('website')) return reply({error:'Demande invalide'}, 400);
    const id = crypto.randomUUID();
    await env.CRM_DB.prepare(
      'INSERT INTO quote_requests (id, club, contact, email, coaches, profile, channel, preferred_contact, phone, logo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).bind(id, club, contact, email, coaches, profile, channel, preferred, phone || null, logo || null).run();
    return reply({id}, 201);
  }
};

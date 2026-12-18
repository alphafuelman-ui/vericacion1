/**
 * Webhook Oficial XPag Global (México)
 * POST /api/xpag-webhook (también accesible vía /api/webhook)
 * Recibe notificación instantánea de XPAG cuando la transferencia SPEI es liquidada en Banxico/STP.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const txStore = require('./tx-store.js');

try {
  const envPath = path.resolve(process.cwd(), '.env');
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, 'utf8').split('\n');
    lines.forEach(line => {
      const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
      if (match) {
        const k = match[1];
        let v = (match[2] || '').trim().replace(/^["']|["']$/g, '');
        if (!process.env[k]) process.env[k] = v;
      }
    });
  }
} catch (e) {}

const TIKTOK_PIXEL_ID = process.env.TIKTOK_PIXEL_ID || 'DBT4EU3C77UDJDVPBSH0';
const TIKTOK_ACCESS_TOKEN = process.env.TIKTOK_ACCESS_TOKEN || 'eecf271ca4e76c73573a6bdf3a944a9813056b9b';
const META_PIXEL_ID = process.env.META_PIXEL_ID || '1423178933137666';
const META_ACCESS_TOKEN = process.env.META_ACCESS_TOKEN || 'EAAk4y7rNQtwBTULLzrhAUA9M4JWSpsZA0RaJbhXpDTXM3jmLstyF93UM8P2p4hJqYylnN3wGVtUZBXTrpP7bPx5esODMjSjbVE2O1aPZBpf5I5nD2fZCIOW9HzDJpfgLLkWZCshricX4nHZCIg1Nb2nl5CN2Y3AnuQkow3huctwZBrNnUUaGl2DIPM0Yal3AQZDZD';

function sha256(str) {
  if (!str) return null;
  return crypto.createHash('sha256').update(String(str).trim().toLowerCase()).digest('hex');
}

function formatMexicoPhone(phone) {
  if (!phone) return null;
  const digits = String(phone).replace(/\D/g, '');
  if (!digits) return null;
  if (digits.length === 10) return '52' + digits;
  if (digits.length >= 11 && digits.startsWith('52')) return digits;
  return digits;
}

function formatEmail(email) {
  if (!email) return null;
  const clean = String(email).trim().toLowerCase();
  return clean.includes('@') ? clean : null;
}

async function dispararTikTokCapi(eventId, amount, email, phone) {
  if (!TIKTOK_ACCESS_TOKEN || !TIKTOK_PIXEL_ID) return;

  const val = Number(amount) || 49.00;
  // FILTRO ESTRITO: Solo enviar venta a TikTok Ads para compras de Front ($53 o Downsell $39).
  // Los Upsells ($79, $89, $119, $139, etc.) NO deben enviarse al pixel para no descalibrar el algoritmo.
  if (val > 60) {
    console.log(`[XPAG-Webhook] Upsell de $${val} detectado (eventId=${eventId}). No se envía al pixel (solo Front).`);
    return;
  }

  if (!txStore.markCapiSent(eventId)) {
    console.log(`[XPAG-Webhook] CAPI ya enviado previamente para eventId=${eventId}`);
    return;
  }

  try {
    const userObj = {};
    const em = formatEmail(email);
    if (em) userObj.email = sha256(em);
    const ph = formatMexicoPhone(phone);
    if (ph) userObj.phone = sha256(ph);

    const payload = {
      event_source: 'web',
      event_source_id: TIKTOK_PIXEL_ID,
      data: [
        {
          event: 'CompletePayment',
          event_time: Math.floor(Date.now() / 1000),
          event_id: String(eventId),
          user: userObj,
          properties: {
            currency: 'MXN',
            value: Number(amount) || 49.00
          }
        }
      ]
    };

    const res = await fetch('https://business-api.tiktok.com/open_api/v1.3/event/track/', {
      method: 'POST',
      headers: {
        'Access-Token': TIKTOK_ACCESS_TOKEN,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });
    const resData = await res.json().catch(() => ({}));
    console.log(`[XPAG-Webhook] TikTok CAPI enviado para eventId=${eventId}:`, res.status, JSON.stringify(resData));
  } catch (err) {
    console.error('[XPAG-Webhook] Error en TikTok CAPI:', err.message);
  }
}

async function dispararMetaCapi(eventId, amount, email, phone) {
  if (!META_ACCESS_TOKEN || !META_PIXEL_ID) return;

  const val = Number(amount) || 49.00;
  // FILTRO ESTRITO: Solo enviar compra aprobada (Purchase) a Facebook Ads para el Front (<= 60 MXN).
  if (val > 60) {
    console.log(`[XPAG-Webhook] Upsell de $${val} MXN detectado (eventId=${eventId}). No se envía a Meta Ads (solo Front).`);
    return;
  }

  if (!txStore.markCapiSent('meta_' + eventId)) {
    console.log(`[XPAG-Webhook] Meta CAPI ya enviado previamente para eventId=${eventId}`);
    return;
  }

  try {
    const userData = {};
    const em = formatEmail(email);
    if (em) userData.em = [sha256(em)];
    const ph = formatMexicoPhone(phone);
    if (ph) userData.ph = [sha256(ph)];

    const payload = {
      data: [
        {
          event_name: 'Purchase',
          event_time: Math.floor(Date.now() / 1000),
          event_id: String(eventId),
          action_source: 'website',
          user_data: userData,
          custom_data: {
            currency: 'BRL',
            value: 15.00
          }
        }
      ]
    };

    const res = await fetch(`https://graph.facebook.com/v21.0/${META_PIXEL_ID}/events?access_token=${encodeURIComponent(META_ACCESS_TOKEN)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const resData = await res.json().catch(() => ({}));
    console.log(`[XPAG-Webhook] Meta CAPI Purchase (R$15 BRL) enviado para eventId=${eventId}:`, res.status, JSON.stringify(resData));
  } catch (err) {
    console.error('[XPAG-Webhook] Error en Meta CAPI:', err.message);
  }
}

function leerBody(req) {
  if (req.body && typeof req.body === 'object') return Promise.resolve(req.body);
  if (typeof req.body === 'string') {
    try { return Promise.resolve(JSON.parse(req.body)); } catch (e) { return Promise.resolve({}); }
  }
  return new Promise((resolve) => {
    let data = '';
    req.on('data', chunk => { data += chunk; });
    req.on('end', () => {
      try { resolve(JSON.parse(data)); } catch (e) { resolve({}); }
    });
    req.on('error', () => resolve({}));
  });
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Client-Id, X-Client-Secret, Authorization');

  if (req.method === 'OPTIONS') return res.status(200).end();

  // Health check rápido en GET
  if (req.method === 'GET') {
    return res.status(200).json({
      status: 'active',
      gateway: 'XPAG Global México (SPEI)',
      endpoint: '/api/xpag-webhook',
      capi_configured: Boolean(TIKTOK_ACCESS_TOKEN && TIKTOK_PIXEL_ID),
      timestamp: new Date().toISOString()
    });
  }

  if (req.method !== 'POST') return res.status(405).json({ message: 'Method not allowed' });

  try {
    const rawBody = await leerBody(req);
    console.log('[XPAG-Webhook] Evento recibido:', JSON.stringify(rawBody));

    // Extrae campos soportando estructuras planas o anidadas (body.data, body.transaction, etc.)
    const d = (rawBody.payments && rawBody.payments.length > 0)
      ? rawBody.payments[0]
      : (rawBody.data || rawBody.transaction || rawBody.order || rawBody);

    const rawStatus = String(
      d.status || d.payment_status || rawBody.status || rawBody.event || rawBody.type || ''
    ).toLowerCase();

    const isPaid =
      rawStatus === 'paid' ||
      rawStatus === 'approved' ||
      rawStatus === 'completed' ||
      rawStatus === 'confirmed' ||
      rawStatus === 'success' ||
      rawStatus === 'succeeded' ||
      rawStatus === 'liquidated' ||
      rawStatus === 'settled' ||
      rawStatus === 'pago' ||
      rawStatus === 'aprovado' ||
      rawStatus.includes('paid') ||
      rawStatus.includes('approved') ||
      rawStatus.includes('success') ||
      rawStatus.includes('liquid') ||
      Boolean(d.paid_at && d.paid_at !== '' && d.paid_at !== 'null') ||
      Boolean(rawBody.paid_at && rawBody.paid_at !== '' && rawBody.paid_at !== 'null');

    const txId =
      d.transaction_id ||
      d.request_number ||
      d.external_id ||
      d.e2e ||
      d.id ||
      rawBody.transaction_id ||
      rawBody.request_number ||
      rawBody.external_id ||
      rawBody.id;

    const rawAmount = d.amount || rawBody.amount || d.value || rawBody.value || 49.00;
    let amount = Number(rawAmount);
    if (amount >= 1000 && !String(rawAmount).includes('.')) {
      amount = amount / 100;
    }

    const customer = d.customer || rawBody.customer || {};
    const email = customer.email || d.email || rawBody.email || '';
    const phone = customer.phone || customer.phone_number || d.phone || rawBody.phone || '';

    if (isPaid) {
      // Registra en el almacén local TODOS los identificadores para sincronización 100% con polling
      const allIds = [
        txId,
        d.transaction_id,
        d.request_number,
        d.external_id,
        d.e2e,
        d.clabe,
        rawBody.transaction_id,
        rawBody.request_number,
        rawBody.external_id,
        rawBody.clabe
      ].filter(Boolean);

      const payData = {
        amount: amount,
        customer: customer,
        email: email,
        phone: phone,
        paid_at: d.paid_at || Date.now()
      };

      allIds.forEach(id => txStore.markPaid(id, payData));

      // Dispara TikTok CAPI y Meta CAPI (solo Front)
      if (txId) {
        await Promise.all([
          dispararTikTokCapi(txId, amount, email, phone),
          dispararMetaCapi(txId, amount, email, phone)
        ]);
      }
      console.log(`✅ [XPAG-Webhook PAGO CONFIRMADO MÉXICO]: $${amount} MXN | IDs: ${allIds.join(', ')}`);
    }

    return res.status(200).json({
      success: true,
      received: true,
      processed: Boolean(isPaid),
      transaction_id: txId || null
    });
  } catch (error) {
    console.error('[XPAG-Webhook] Excepción:', error);
    return res.status(200).json({ success: false, error: error.message });
  }
};

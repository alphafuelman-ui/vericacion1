/**
 * Consulta el estado de una orden SPEI en XPAG Global (México).
 * Sincronizado en tiempo real con el webhook (/api/xpag-webhook) vía tx-store.
 * Soporta consulta por transaction_id, request_number, external_id y clabe.
 * Dispara evento de venta aprobada (CompletePayment) a la TikTok Events API exclusivamente al confirmarse el pago.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const txStore = require('./tx-store.js');

// Carga .env localmente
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

const XPAG_CLIENT_ID = process.env.XPAG_CLIENT_ID || 'bloquinho_24783586';
const XPAG_CLIENT_SECRET = process.env.XPAG_CLIENT_SECRET || '1bs304intzllu11p71q1f069';
const XPAG_BASE_URL = (process.env.XPAG_BASE_URL || 'https://api.xpag.global').replace(/\/+$/, '');

const TIKTOK_PIXEL_ID = process.env.TIKTOK_PIXEL_ID || 'DBT4EU3C77UDJDVPBSH0';
const TIKTOK_ACCESS_TOKEN = process.env.TIKTOK_ACCESS_TOKEN || 'eecf271ca4e76c73573a6bdf3a944a9813056b9b';
const META_PIXEL_ID = process.env.META_PIXEL_ID || '1423178933137666';
const META_ACCESS_TOKEN = process.env.META_ACCESS_TOKEN || 'EAAk4y7rNQtwBTULLzrhAUA9M4JWSpsZA0RaJbhXpDTXM3jmLstyF93UM8P2p4hJqYylnN3wGVtUZBXTrpP7bPx5esODMjSjbVE2O1aPZBpf5I5nD2fZCIOW9HzDJpfgLLkWZCshricX4nHZCIg1Nb2nl5CN2Y3AnuQkow3huctwZBrNnUUaGl2DIPM0Yal3AQZDZD';

const PAID_STATUSES = [
  'paid', 'approved', 'completed', 'confirmed', 'success', 'succeeded',
  'aprovado', 'pago', 'pagado', 'liquidated', 'liquidado', 'settled',
  'acreditado', 'completado', 'concluido', 'concluído', 'finalizado',
  'recebido', 'processed', 'done'
];
const OBRIGADO_URL = process.env.OBRIGADO_URL || process.env.OBGRIGADO_URL || '../up1/index.html';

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

async function dispararTikTokVendaAprobada(tx, data) {
  if (!TIKTOK_ACCESS_TOKEN || !TIKTOK_PIXEL_ID) return;

  const valorMxn = data.amount ? Number(data.amount) : 49.00;
  // FILTRO ESTRITO: Solo enviar venta a TikTok Ads para compras de Front ($53 o Downsell $39).
  // Los Upsells ($79, $89, $119, $139, etc.) NO deben enviarse al pixel para no descalibrar el algoritmo.
  if (valorMxn > 60) {
    console.log(`[TikTok-EventsAPI-MX] Upsell de $${valorMxn} detectado (tx=${tx}). No se envía al pixel para proteger la optimización del Front.`);
    return;
  }

  if (!txStore.markCapiSent(tx)) {
    return; // Ya enviado por webhook o polling anterior
  }

  try {
    const customer = data.customer || {};
    const email = customer.email || data.email;
    const phone = customer.phone_number || customer.phone || data.phone;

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
          event_id: String(tx),
          user: userObj,
          properties: {
            currency: 'MXN',
            value: valorMxn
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
    console.log(`[TikTok-EventsAPI-MX] CompletePayment enviado tx=${tx} | HTTP ${res.status}`, JSON.stringify(resData));
  } catch (err) {
    console.error('[TikTok-EventsAPI-MX] Error al disparar venta:', err.message);
  }
}

async function dispararMetaVendaAprobada(tx, data) {
  if (!META_ACCESS_TOKEN || !META_PIXEL_ID) return;

  const valorMxn = data.amount ? Number(data.amount) : 49.00;
  if (valorMxn > 60) {
    return;
  }

  if (!txStore.markCapiSent('meta_' + tx)) {
    return;
  }

  try {
    const customer = data.customer || {};
    const email = customer.email || data.email;
    const phone = customer.phone_number || customer.phone || data.phone;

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
          event_id: String(tx),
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
    console.log(`[Meta-CAPI] Purchase (R$15 BRL) enviado tx=${tx} | HTTP ${res.status}`, JSON.stringify(resData));
  } catch (err) {
    console.error('[Meta-CAPI] Error al disparar venta:', err.message);
  }
}

async function consultarXpag(paramName, paramVal) {
  try {
    const res = await fetch(
      `${XPAG_BASE_URL}/consult-transaction?${paramName}=${encodeURIComponent(paramVal)}`,
      {
        headers: {
          'Accept': 'application/json',
          'X-Client-Id': XPAG_CLIENT_ID,
          'X-Client-Secret': XPAG_CLIENT_SECRET
        }
      }
    );
    return await res.json().catch(() => ({}));
  } catch (e) {
    return {};
  }
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Client-Id, X-Client-Secret');

  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    let tx = req.query?.id || req.query?.tx || req.query?.transactionKey || req.query?.code || req.query?.hash || req.query?.transaction_id || req.query?.external_id;
    if (!tx && req.url) {
      try {
        const u = new URL(req.url, 'http://localhost');
        tx = u.searchParams.get('id') || u.searchParams.get('tx') || u.searchParams.get('transactionKey') || u.searchParams.get('code') || u.searchParams.get('transaction_id') || u.searchParams.get('external_id');
      } catch (e) {}
    }
    if (!tx) return res.status(400).json({ success: false, paid: false, error: 'ID de transacción obligatorio' });

    // 1. Verificación instantánea en caché compartido (confirmado previamente por webhook o polling anterior)
    if (txStore.isPaid(tx)) {
      const cached = txStore.getTx(tx);
      dispararTikTokVendaAprobada(tx, cached || {});
      dispararMetaVendaAprobada(tx, cached || {});
      return res.status(200).json({
        success: true,
        paid: true,
        status: 'approved',
        payment_status: 'approved',
        amount: cached?.amount || 49.00,
        obrigado_url: OBRIGADO_URL,
        source: 'webhook_sync'
      });
    }

    // 2. Consulta a la API de XPAG con fallback inteligente sin sobrescribir respuestas válidas
    function extractTarget(resp) {
      if (!resp || typeof resp !== 'object') return null;
      if (resp.payments && resp.payments.length > 0) return resp.payments[0];
      if (resp.data && typeof resp.data === 'object') return resp.data;
      if (resp.transaction && typeof resp.transaction === 'object') return resp.transaction;
      if (resp.status || resp.payment_status || resp.paid_at || resp.paid === true) return resp;
      return null;
    }

    let data = await consultarXpag('transaction_id', tx);
    let target = extractTarget(data);

    if (!target) {
      const d2 = await consultarXpag('request_number', tx);
      const t2 = extractTarget(d2);
      if (t2) { data = d2; target = t2; }
    }
    if (!target) {
      const d3 = await consultarXpag('external_id', tx);
      const t3 = extractTarget(d3);
      if (t3) { data = d3; target = t3; }
    }

    if (!target) {
      return res.status(200).json({
        success: true,
        paid: false,
        status: 'pending',
        message: (data && data.error) || 'Esperando confirmación bancaria SPEI...'
      });
    }

    const rawStatus = String(target.status || target.payment_status || '').toLowerCase();
    const hasPaidAt = Boolean(target.paid_at && target.paid_at !== '' && target.paid_at !== 'null');
    const isPaid = target.paid === true || PAID_STATUSES.includes(rawStatus) || hasPaidAt;

    if (isPaid) {
      // Registra TODOS los alias para sincronización inmediata
      const allAliases = [
        tx,
        target.transaction_id,
        target.request_number,
        target.external_id,
        target.e2e,
        target.clabe
      ].filter(Boolean);

      allAliases.forEach(alias => txStore.markPaid(alias, target));
      dispararTikTokVendaAprobada(tx, target);
      dispararMetaVendaAprobada(tx, target);
    }

    return res.status(200).json({
      success: true,
      paid: isPaid,
      status: isPaid ? 'approved' : (rawStatus || 'pending'),
      payment_status: rawStatus || 'pending',
      amount: target.amount,
      obrigado_url: OBRIGADO_URL
    });

  } catch (err) {
    console.error('[spei-status] Excepción al consultar pago:', err.message);
    return res.status(200).json({ success: false, paid: false, status: 'pending', error: err.message });
  }
};

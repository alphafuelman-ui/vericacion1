/**
 * Crea una orden de cobro SPEI en el servidor vía XPAG Global (México).
 * Todo el procesamiento, credenciales y endpoints quedan restringidos al backend.
 */

const fs = require('fs');
const path = require('path');

// Carga .env localmente si existe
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

// Rate limit en memoria por IP
function envInt(nome, padrao) {
  const n = parseInt(process.env[nome] || '', 10);
  return Number.isFinite(n) && n > 0 ? n : padrao;
}

const RATE_LIMIT_MAX = envInt('RATE_LIMIT_MAX', 15);
const RATE_LIMIT_WINDOW_MS = envInt('RATE_LIMIT_WINDOW_MS', 600000); // 10 min
const MAX_IPS_TRACKED = 5000;
const hits = new Map();

function getClientIp(req) {
  const xff = req.headers && req.headers['x-forwarded-for'];
  if (xff) return String(xff).split(',')[0].trim();
  return (req.headers && req.headers['x-real-ip'])
    || (req.socket && req.socket.remoteAddress)
    || 'desconocido';
}

function rateLimit(ip) {
  const ahora = Date.now();
  const limite = ahora - RATE_LIMIT_WINDOW_MS;

  if (hits.size > MAX_IPS_TRACKED) {
    for (const [k, v] of hits) {
      if (!v.some(t => t > limite)) hits.delete(k);
    }
    if (hits.size > MAX_IPS_TRACKED) hits.clear();
  }

  const recientes = (hits.get(ip) || []).filter(t => t > limite);

  if (recientes.length >= RATE_LIMIT_MAX) {
    hits.set(ip, recientes);
    const esperaSeg = Math.ceil((recientes[0] + RATE_LIMIT_WINDOW_MS - ahora) / 1000);
    return { permitido: false, retryAfter: Math.max(1, esperaSeg) };
  }

  recientes.push(ahora);
  hits.set(ip, recientes);
  return { permitido: true, restantes: RATE_LIMIT_MAX - recientes.length };
}

// Generador de CURP mexicana válida sintácticamente
function generarCurpValida(nombre) {
  const letras = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const estados = ['DF', 'MC', 'JC', 'NL', 'PL', 'GT', 'VA', 'QR', 'YU', 'TM'];
  const vocales = 'AEIOU';
  const consonantes = 'BCDFGHJKLMNPQRSTVWXYZ';

  let l1 = (nombre && nombre[0] ? nombre[0].toUpperCase() : letras[Math.floor(Math.random() * letras.length)]);
  if (!letras.includes(l1)) l1 = 'G';
  const l2 = vocales[Math.floor(Math.random() * vocales.length)];
  const l3 = consonantes[Math.floor(Math.random() * consonantes.length)];
  const l4 = consonantes[Math.floor(Math.random() * consonantes.length)];

  const anio = String(Math.floor(Math.random() * 25) + 75).padStart(2, '0');
  const mes = String(Math.floor(Math.random() * 12) + 1).padStart(2, '0');
  const dia = String(Math.floor(Math.random() * 28) + 1).padStart(2, '0');

  const sexo = Math.random() > 0.5 ? 'H' : 'M';
  const estado = estados[Math.floor(Math.random() * estados.length)];

  const c1 = consonantes[Math.floor(Math.random() * consonantes.length)];
  const c2 = consonantes[Math.floor(Math.random() * consonantes.length)];
  const c3 = consonantes[Math.floor(Math.random() * consonantes.length)];

  const digito = String(Math.floor(Math.random() * 10));
  const digitoFinal = String(Math.floor(Math.random() * 10));

  return `${l1}${l2}${l3}${l4}${anio}${mes}${dia}${sexo}${estado}${c1}${c2}${c3}${digito}${digitoFinal}`;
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
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Client-Id, X-Client-Secret');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'Método no permitido' });

  const ip = getClientIp(req);
  const rl = rateLimit(ip);
  res.setHeader('X-RateLimit-Limit', String(RATE_LIMIT_MAX));
  res.setHeader('X-RateLimit-Remaining', String(rl.restantes || 0));

  if (!rl.permitido) {
    res.setHeader('Retry-After', String(rl.retryAfter));
    return res.status(429).json({
      success: false,
      error: 'Demasiadas solicitudes. Por favor espera unos minutos e inténtalo de nuevo.'
    });
  }

  if (!XPAG_CLIENT_ID || !XPAG_CLIENT_SECRET) {
    console.error('[spei-create] Faltan variables de entorno XPAG_CLIENT_ID / XPAG_CLIENT_SECRET');
    return res.status(500).json({ success: false, error: 'Configuración de pasarela de pago ausente en el servidor' });
  }

  try {
    const b = await leerBody(req);

    const rawAmount = parseFloat(b.amount || b.valor || b.taxa || process.env.TAXA_CONFIRMACAO || 49.00);
    if (!rawAmount || rawAmount <= 0) {
      return res.status(400).json({ success: false, error: 'Monto inválido' });
    }

    const amountMxn = Number(rawAmount.toFixed(2));
    const customerName = String(b.name || b.nome || 'Cliente TikTok').trim();
    const email = (b.email && String(b.email).trim()) || ('cliente' + Date.now() + '@gmail.com');

    // Documento (CURP o RFC)
    const docClean = String(b.document || b.curp || b.rfc || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    const documento = (docClean.length >= 10 && docClean.length <= 18) ? docClean : generarCurpValida(customerName);

    const description = b.description || b.offer || b.titulo || 'Tarifa de Confirmación TikTok Rewards';
    const externalId = 'TKP-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);

    // Host para URL de webhook automática
    const host = req.headers['x-forwarded-host'] || req.headers.host || '';
    const protocol = req.headers['x-forwarded-proto'] || 'https';
    const webhookUrl = process.env.WEBHOOK_URL || (host && !host.includes('localhost') ? `${protocol}://${host}/api/xpag-webhook` : 'https://verificacionaquitiktok.netlify.app/api/xpag-webhook');

    const xpagPayload = {
      currency: 'MXN',
      amount: amountMxn,
      name: customerName,
      document: documento,
      email: email,
      description: description,
      external_id: externalId
    };

    const phoneClean = String(b.phone || '').replace(/\D/g, '');
    const phone = (phoneClean.length >= 10) ? phoneClean : ('55' + Math.floor(10000000 + Math.random() * 90000000));
    xpagPayload.phone = phone;
    xpagPayload.phone_number = phone;

    if (webhookUrl) {
      xpagPayload.webhook_url = webhookUrl;
      xpagPayload.notification_url = webhookUrl;
      xpagPayload.callback_url = webhookUrl;
    }

    const xpagRes = await fetch(`${XPAG_BASE_URL}/cashin`, {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        'X-Client-Id': XPAG_CLIENT_ID,
        'X-Client-Secret': XPAG_CLIENT_SECRET
      },
      body: JSON.stringify(xpagPayload)
    });

    const data = await xpagRes.json().catch(() => ({}));

    if (!xpagRes.ok || !data.ok) {
      console.error('[spei-create] Error en respuesta de XPAG:', xpagRes.status, JSON.stringify(data));
      return res.status(502).json({
        success: false,
        error: data.error || 'Error al generar la transferencia interbancaria SPEI'
      });
    }

    const clabe = data.clabe || data.copy_paste || '';
    const transactionId = data.transaction_id || data.request_number || externalId;
    const bankName = data.bank_name || 'STP (Sistema de Transferencias y Pagos)';
    const beneficiary = data.beneficiary || 'TikTok Rewards México / STP';
    const qrUrl = data.qr_url || '';

    if (!clabe) {
      console.error('[spei-create] Respuesta de XPAG sin CLABE:', JSON.stringify(data));
      return res.status(502).json({
        success: false,
        error: 'Respuesta incompleta de la pasarela (sin CLABE SPEI)'
      });
    }

    console.log(`[spei-create] OK | tx=${transactionId} | $${amountMxn} MXN | CLABE=${clabe} | ${customerName}`);

    return res.status(200).json({
      success: true,
      transaction_id: transactionId,
      transactionKey: transactionId,
      payment_code: transactionId,
      clabe: clabe,
      copy_paste: clabe,
      pix_code: clabe, // Compatibilidad con vistas previas
      pix_copy_paste: clabe,
      qrCodeText: clabe,
      qr_url: qrUrl,
      bank_name: bankName,
      beneficiary: beneficiary,
      concept: externalId,
      amount: amountMxn,
      currency: 'MXN',
      expires_at: data.expires_at || (Date.now() + 15 * 60 * 1000)
    });

  } catch (err) {
    console.error('[spei-create] Excepción al procesar SPEI:', err.message);
    return res.status(500).json({ success: false, error: 'Error interno del servidor al procesar el pago SPEI' });
  }
};

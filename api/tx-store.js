/**
 * Almacén en memoria y persistente en /tmp para estados de órdenes SPEI XPAG México.
 * Sincroniza instantáneamente el webhook con el polling del frontend.
 */

const fs = require('fs');
const path = require('path');

const CACHE_FILE = path.join('/tmp', 'xpag_paid_transactions.json');
const memoryStore = new Map();
const capiSentSet = new Set();

function loadCache() {
  try {
    if (fs.existsSync(CACHE_FILE)) {
      const data = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
      if (typeof data === 'object' && data !== null) {
        Object.keys(data).forEach(k => {
          memoryStore.set(k, data[k]);
          if (data[k].capi_sent) capiSentSet.add(k);
        });
      }
    }
  } catch (e) {}
}

function persistCache() {
  try {
    const obj = {};
    for (const [k, v] of memoryStore.entries()) {
      obj[k] = v;
    }
    fs.writeFileSync(CACHE_FILE, JSON.stringify(obj), 'utf8');
  } catch (e) {}
}

loadCache();

module.exports = {
  markPaid: function(txId, details) {
    if (!txId) return;
    const key = String(txId);
    const prev = memoryStore.get(key) || {};
    const item = {
      paid: true,
      status: 'approved',
      amount: (details && details.amount) || prev.amount || 49.00,
      customer: (details && details.customer) || prev.customer || {},
      email: (details && (details.email || (details.customer && details.customer.email))) || prev.email || '',
      phone: (details && (details.phone || (details.customer && details.customer.phone))) || prev.phone || '',
      paid_at: (details && details.paid_at) || prev.paid_at || Date.now(),
      capi_sent: prev.capi_sent || false,
      updated_at: Date.now()
    };
    memoryStore.set(key, item);
    persistCache();
    return item;
  },

  isPaid: function(txId) {
    if (!txId) return false;
    loadCache();
    const item = memoryStore.get(String(txId));
    return Boolean(item && item.paid);
  },

  getTx: function(txId) {
    if (!txId) return null;
    loadCache();
    return memoryStore.get(String(txId)) || null;
  },

  markCapiSent: function(eventId) {
    if (!eventId) return false;
    const key = String(eventId);
    if (capiSentSet.has(key)) return false;
    capiSentSet.add(key);

    const item = memoryStore.get(key);
    if (item) {
      item.capi_sent = true;
      persistCache();
    }
    return true; // recién marcado
  },

  isCapiSent: function(eventId) {
    return capiSentSet.has(String(eventId));
  }
};

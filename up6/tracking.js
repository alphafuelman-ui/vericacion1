/* ===================================================================
   TTKPay México — Tracking + Back-Redirect + Client SPEI Bridge
   1)   UTMify: script oficial de atribución de UTMs.
   1b)  Microsoft Clarity: heatmap + session replay.
   1c)  TikTok Pixel: Disparo de evento CompletePayment con MXN.
   1d)  Client SPEI Bridge: comunicación segura con /api/spei y /api/spei-status.
   2)   Back-Redirect: redirige al presionar regresar preservando UTMs.
   =================================================================== */
(function () {
  'use strict';

  // ── 0a) Bloqueio de Zoom (Double-Tap / Pinch) e Esticamento Horizontal ──
  try {
    var vp = document.querySelector('meta[name="viewport"]');
    var vpContent = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover';
    if (vp) {
      vp.setAttribute('content', vpContent);
    } else if (document.head) {
      var m = document.createElement('meta');
      m.name = 'viewport';
      m.content = vpContent;
      document.head.appendChild(m);
    }

    if (!document.getElementById('ttk-nozoom-style') && document.head) {
      var nz = document.createElement('style');
      nz.id = 'ttk-nozoom-style';
      nz.textContent = 'html,body{touch-action:manipulation;-ms-touch-action:manipulation;overscroll-behavior-x:none;overflow-x:hidden;max-width:100vw;}*,*::before,*::after,button,a,input,select,textarea,label{touch-action:manipulation;}';
      document.head.appendChild(nz);
    }

    document.addEventListener('gesturestart', function (e) { e.preventDefault(); }, { passive: false });
    document.addEventListener('gesturechange', function (e) { e.preventDefault(); }, { passive: false });
    document.addEventListener('gestureend', function (e) { e.preventDefault(); }, { passive: false });

    document.addEventListener('touchstart', function (e) {
      if (e.touches && e.touches.length > 1) e.preventDefault();
    }, { passive: false });
    document.addEventListener('touchmove', function (e) {
      if (e.touches && e.touches.length > 1) e.preventDefault();
    }, { passive: false });
  } catch (e) {}

  // ── 0) BotGuard Protection ──────────────────────────────────────
  if (window.location.pathname.indexOf('/cocina') === -1) {
    try {
      var _ua = (navigator.userAgent || '').toLowerCase();
      var _isBot = /bot|crawl|spider|crawling|googlebot|bingbot|tiktokbot|bytedance|bytespider|ttbot|facebookexternalhit|facebot|meta-externalagent|twitterbot|gptbot|chatgpt|claudebot|anthropic|perplexity|headless|puppeteer|selenium|webdriver|playwright|phantom|python|curl|wget|axios/i.test(_ua)
        || navigator.webdriver === true
        || Boolean(document.documentElement && document.documentElement.getAttribute('webdriver'))
        || Boolean(window._phantom || window.callPhantom || window.__nightmare);

      var _sp = new URLSearchParams(window.location.search);
      if (_isBot && !_sp.has('force_pass') && !_sp.has('admin_preview')) {
        window.location.replace(new URL('/cocina/index.html', window.location.origin).toString());
        return;
      }
    } catch(e) {}
  }

  // ── 1) Scalefy Tracking ──────────────────────────────────────────
  try {
    var scf = document.createElement('script');
    scf.src = 'https://appscalefy.net/api/px/MGY1MGFiZmItMWVhMC00NDM3LWE5N2MtMGVmMWE3OGM4OWZl.8dda3881ac8b41a917aa45b3';
    scf.async = true;
    (document.head || document.documentElement).appendChild(scf);
  } catch (e) {}

  // ── 1b) UTMify ───────────────────────────────────────────────────
  try {
    var utm = document.createElement('script');
    utm.src = 'https://cdn.utmify.com.br/scripts/utms/latest.js';
    utm.async = true;
    utm.defer = true;
    utm.setAttribute('data-utmify-prevent-xcod-sck', '');
    utm.setAttribute('data-utmify-prevent-subids', '');
    (document.head || document.documentElement).appendChild(utm);
  } catch (e) {}

  // ── 1c) TikTok Pixel ─────────────────────────────────────────────
  try {
    !function (w, d, t) {
      w.TiktokAnalyticsObject = t;
      var ttq = w[t] = w[t] || [];
      ttq.methods = [
        "page", "track", "identify", "instances", "debug", "on", "off", "once",
        "ready", "alias", "group", "enableCookie", "disableCookie", "holdConsent",
        "revokeConsent", "grantConsent"
      ];
      ttq.setAndDefer = function (t, e) {
        t[e] = function () {
          t.push([e].concat(Array.prototype.slice.call(arguments, 0)));
        };
      };
      for (var i = 0; i < ttq.methods.length; i++) ttq.setAndDefer(ttq, ttq.methods[i]);
      ttq.instance = function (t) {
        for (var e = ttq._i[t] || [], n = 0; n < ttq.methods.length; n++) ttq.setAndDefer(e, ttq.methods[n]);
        return e;
      };
      ttq.load = function (e, n) {
        var r = "https://analytics.tiktok.com/i18n/pixel/events.js";
        ttq._i = ttq._i || {};
        ttq._i[e] = [];
        ttq._i[e]._u = r;
        ttq._t = ttq._t || {};
        ttq._t[e] = +new Date();
        ttq._o = ttq._o || {};
        ttq._o[e] = n || {};
        var s = d.createElement("script");
        s.type = "text/javascript";
        s.async = !0;
        s.src = r + "?sdkid=" + e + "&lib=" + t;
        if (n && typeof n === 'string') s.setAttribute("data-access-token", n);
        var a = d.getElementsByTagName("script")[0];
        if (a && a.parentNode) a.parentNode.insertBefore(s, a);
      };

      ttq.load('DBT4EU3C77UDJDVPBSH0');
      ttq.page();
    }(window, document, 'ttq');

    window.trackTikTokInitiateCheckout = function (valor, currency) {
      if (typeof window.ttq !== 'undefined' && typeof window.ttq.track === 'function') {
        try {
          var val = parseFloat(valor) || 49.00;
          window.ttq.track('InitiateCheckout', {
            content_type: 'product',
            value: val,
            currency: currency || 'MXN'
          });
          console.log('[TikTok México] InitiateCheckout registrado:', val, currency || 'MXN');
        } catch (err) {}
      }
    };

    window.trackTikTokViewContent = function (contentName, valor, currency) {
      if (typeof window.ttq !== 'undefined' && typeof window.ttq.track === 'function') {
        try {
          window.ttq.track('ViewContent', {
            content_name: contentName || 'TikTok Rewards México',
            content_type: 'product',
            value: parseFloat(valor) || 4970.00,
            currency: currency || 'MXN'
          });
        } catch (err) {}
      }
    };

    window.trackTikTokSale = function (valor, currency, eventId) {
      if (typeof window.ttq !== 'undefined' && typeof window.ttq.track === 'function') {
        try {
          var val = parseFloat(valor) || 49.00;
          var opts = {
            content_type: 'product',
            value: val,
            currency: currency || 'MXN'
          };
          var extra = eventId ? { event_id: String(eventId) } : undefined;
          window.ttq.track('CompletePayment', opts, extra);
          console.log('[TikTok México] Venta SPEI aprobada registrada:', val, currency || 'MXN', eventId || '');
        } catch (err) {
          console.error('[TikTok México] Error al registrar venta:', err);
        }
      }
      if (typeof window.trackMetaPurchase === 'function') {
        window.trackMetaPurchase(eventId);
      }
    };
  } catch (e) {}

  // ── 1c-bis) Meta / Facebook Pixel (Solo Front · Evento Purchase R$ 15,00 BRL) ──
  try {
    !function(f,b,e,v,n,t,s)
    {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
    n.callMethod.apply(n,arguments):n.queue.push(arguments)};
    if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
    n.queue=[];t=b.createElement(e);t.async=!0;
    t.src=v;s=b.getElementsByTagName(e)[0];
    if(s&&s.parentNode)s.parentNode.insertBefore(t,s)}(window, document,'script',
    'https://connect.facebook.net/en_US/fbevents.js');
    window.fbq('init', '1423178933137666');

    window.trackMetaPurchase = function (eventId) {
      if (typeof window.fbq === 'function') {
        try {
          var extra = eventId ? { eventID: String(eventId) } : undefined;
          window.fbq('track', 'Purchase', { value: 15.00, currency: 'BRL' }, extra);
          console.log('[Meta Ads] Purchase (R$ 15.00 BRL) registrado:', eventId || '');
        } catch (err) {}
      }
    };
  } catch (e) {}

  // ── 1d) Client SPEI / PIX Bridge ──────────────────────────────────
  window.clientCreateSpei = window.clientCreatePix = function (payload) {
    return fetch('/api/spei', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
    .then(function (r) {
      if (r.ok) return r.json();
      return r.json().catch(function () { return {}; }).then(function (j) {
        var e = new Error((j && j.error) || ('/api/spei retornó ' + r.status));
        e.status = r.status;
        throw e;
      });
    });
  };

  window.clientCheckSpeiStatus = window.clientCheckPixStatus = function (tx) {
    return fetch('/api/spei-status?id=' + encodeURIComponent(tx))
      .then(function (r) { return r.json(); });
  };

  // ── 2) Back-Redirect desactivado para evitar saltos accidentales ──
  window.__TTK_HAS_BACKREDIRECT = true;
})();

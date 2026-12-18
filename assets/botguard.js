/**
 * TTK Guard — Sistema de Protección y Filtrado Anti-Bot / Anti-IA
 * Detecta rastreadores, emuladores headless, revisores automatizados y bots de IA
 * y los redirige inmediatamente a la página de recetas gastronómicas (/cocina).
 */
(function() {
  'use strict';

  // Si ya se encuentra en la página de cocina, no hacer nada
  if (window.location.pathname.indexOf('/cocina') !== -1) return;

  // Permitir previsualización forzada mediante parámetro si el administrador lo requiere
  try {
    var sp = new URLSearchParams(window.location.search);
    if (sp.has('force_pass') || sp.has('admin_preview')) return;
  } catch(e) {}

  var BOT_PATTERNS = [
    // Bots de plataformas de anuncios y redes sociales
    'tiktokbot', 'bytedance', 'bytespider', 'ttbot',
    'facebookexternalhit', 'facebot', 'meta-externalagent',
    'twitterbot', 'linkedinbot', 'pinterestbot', 'applebot',
    // Rastreadores de motores de búsqueda
    'googlebot', 'google-inspectiontool', 'mediapartners-google', 'adsbot-google',
    'bingbot', 'msnbot', 'bingpreview', 'slurp', 'duckduckbot', 'baiduspider', 'yandex',
    // Bots de Inteligencia Artificial y LLMs
    'gptbot', 'chatgpt-user', 'oai-searchbot', 'claudebot', 'anthropic',
    'perplexitybot', 'cohere-ai', 'omgili', 'diffbot', 'deepseek',
    // Herramientas automatizadas, scrapers y headless
    'headlesschrome', 'phantomjs', 'puppeteer', 'selenium', 'webdriver',
    'playwright', 'cypress', 'nightmare', 'python-requests', 'aiohttp',
    'httpx', 'scrapy', 'urllib', 'curl', 'wget', 'postman', 'insomnia',
    'axios', 'node-fetch', 'httpclient', 'semrush', 'ahrefs', 'mj12bot'
  ];

  function detectBot() {
    // 1. Detección por User-Agent
    var ua = (navigator.userAgent || navigator.vendor || window.opera || '').toLowerCase();
    for (var i = 0; i < BOT_PATTERNS.length; i++) {
      if (ua.indexOf(BOT_PATTERNS[i]) !== -1) {
        return true;
      }
    }

    // 2. Detección por WebDriver de automatización (Puppeteer, Selenium, etc.)
    if (navigator.webdriver === true) {
      return true;
    }
    if (document.documentElement && document.documentElement.getAttribute('webdriver')) {
      return true;
    }

    // 3. Variables globales inyectadas por emuladores headless
    if (window._phantom || window.callPhantom || window.__nightmare || window.domAutomation || window.domAutomationController) {
      return true;
    }

    // 4. Inconsistencias de pantalla de navegadores headless
    if (window.screen && (window.screen.width === 0 || window.screen.height === 0)) {
      return true;
    }

    // 5. Verificación de idiomas
    if (navigator.languages && navigator.languages.length === 0) {
      return true;
    }

    return false;
  }

  if (detectBot()) {
    console.log('[BotGuard] Bot o IA detectado. Redirigiendo a página segura...');
    var target = new URL('/cocina/index.html', window.location.origin);
    window.location.replace(target.toString());
  }
})();

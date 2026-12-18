// Servidor local de desenvolvimento para rodar os arquivos estaticos e as rotas /api/
// Uso: node server.js [porta] (padrao: 3000)

const http = require('http');
const fs = require('fs');
const path = require('path');

// Carrega .env automaticamente se existir
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  envContent.split(/\r?\n/).forEach(line => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx !== -1) {
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim();
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  });
}

let PORT = parseInt(process.argv[2] || process.env.PORT, 10) || 3000;
const ROOT = __dirname;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
};

const speiHandler = require('./api/spei.js');
const speiStatusHandler = require('./api/spei-status.js');
const webhookHandler = require('./api/xpag-webhook.js');

function parseBody(req) {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        resolve(JSON.parse(body));
      } catch (e) {
        resolve(body);
      }
    });
  });
}

function enhanceRes(res) {
  res.status = function(code) {
    res.statusCode = code;
    return res;
  };
  res.json = function(data) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(data));
    return res;
  };
  return res;
}

const server = http.createServer(async (req, res) => {
  enhanceRes(res);
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;

  req.query = Object.fromEntries(parsedUrl.searchParams.entries());

  if (pathname === '/api/spei' || pathname === '/api/pix' || pathname === '/api/generate_qr_gateway') {
    if (req.method === 'POST') {
      req.body = await parseBody(req);
    }
    return speiHandler(req, res);
  }

  if (pathname === '/api/spei-status' || pathname === '/api/pix-status' || pathname === '/api/payment-status') {
    return speiStatusHandler(req, res);
  }

  if (pathname === '/api/xpag-webhook' || pathname === '/api/webhook' || pathname === '/webhook') {
    if (req.method === 'POST') {
      req.body = await parseBody(req);
    }
    return webhookHandler(req, res);
  }

  if (pathname === '/recetas') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return fs.createReadStream(path.join(ROOT, 'cocina', 'index.html')).pipe(res);
  }
  if (pathname === '/botguard.js') {
    res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
    return fs.createReadStream(path.join(ROOT, 'assets', 'botguard.js')).pipe(res);
  }
  if (pathname === '/up-checkout.js') {
    res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
    return fs.createReadStream(path.join(ROOT, 'checkout', 'up-checkout.js')).pipe(res);
  }
  if (pathname === '/qrcode.min.js') {
    res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
    return fs.createReadStream(path.join(ROOT, 'checkout', 'qrcode.min.js')).pipe(res);
  }
  if (pathname === '/tracking.js') {
    res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
    return fs.createReadStream(path.join(ROOT, 'assets', 'tracking.js')).pipe(res);
  }

  const lowerPath = pathname.toLowerCase();
  if (
    lowerPath.includes('..') ||
    lowerPath.startsWith('/.env') ||
    lowerPath.startsWith('/.git') ||
    lowerPath.startsWith('/api/') ||
    lowerPath.startsWith('/netlify/') ||
    lowerPath === '/server.js' ||
    lowerPath === '/package.json'
  ) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  let filePath = path.join(ROOT, decodeURIComponent(pathname));
  
  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, 'index.html');
  }

  if (!fs.existsSync(filePath) && fs.existsSync(filePath + '.html')) {
    filePath = filePath + '.html';
  }

  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const ext = path.extname(filePath).toLowerCase();
    const proxyKey = process.env.PROXY_KEY || 'klivo-mx-2026';
    if (ext === '.html' && req.headers['x-proxy-key'] !== proxyKey) {
      res.writeHead(302, { Location: 'https://ads.tiktok.com/affiliate/login?language=pt-MX' });
      return res.end();
    }
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType });
    return fs.createReadStream(filePath).pipe(res);
  }

  if (!pathname.startsWith('/api/') && fs.existsSync(path.join(ROOT, '404.html'))) {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    return fs.createReadStream(path.join(ROOT, '404.html')).pipe(res);
  }

  res.status(404).json({ error: 'Not found' });
});

function startServer(p) {
  server.listen(p, '0.0.0.0', () => {
    console.log(`\n🚀 Servidor TikTok Pay México (XPAG SPEI) corriendo en http://localhost:${p}`);
    console.log(`- Inicio:      http://localhost:${p}/1/`);
    console.log(`- Checkout:    http://localhost:${p}/5/`);
    console.log(`- API SPEI:    http://localhost:${p}/api/spei\n`);
  });
}

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.log(`Porta ${PORT} em uso, tentando porta ${PORT + 1}...`);
    PORT++;
    startServer(PORT);
  } else {
    console.error(err);
  }
});

startServer(PORT);

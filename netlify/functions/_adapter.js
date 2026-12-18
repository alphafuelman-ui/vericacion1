/**
 * Adaptador para rodar os handlers Express/Vercel (req, res) dentro de Netlify Functions (event, context).
 */
module.exports = function adapt(handler) {
  return async function (event) {
    let rawBody = event.body || '';
    if (rawBody && event.isBase64Encoded) {
      rawBody = Buffer.from(rawBody, 'base64').toString('utf8');
    }

    let parsedBody = rawBody;
    if (typeof rawBody === 'string' && rawBody.trim().startsWith('{')) {
      try {
        parsedBody = JSON.parse(rawBody);
      } catch (e) {}
    }

    const headers = {};
    if (event.headers) {
      Object.keys(event.headers).forEach((k) => {
        headers[k.toLowerCase()] = event.headers[k];
      });
    }

    const req = {
      method: event.httpMethod || 'GET',
      headers,
      query: event.queryStringParameters || {},
      url: event.rawUrl || event.path || '/',
      body: parsedBody,
      socket: { remoteAddress: headers['x-nf-client-connection-ip'] || headers['client-ip'] || 'desconocido' },
      on: function () {}
    };

    return new Promise((resolve) => {
      let statusCode = 200;
      const resHeaders = {};
      let finished = false;

      const finish = (bodyStr) => {
        if (finished) return;
        finished = true;
        resolve({
          statusCode,
          headers: resHeaders,
          body: bodyStr || ''
        });
      };

      const res = {
        setHeader(k, v) {
          resHeaders[k] = v;
          return res;
        },
        status(code) {
          statusCode = code;
          return res;
        },
        json(data) {
          if (!resHeaders['Content-Type'] && !resHeaders['content-type']) {
            resHeaders['Content-Type'] = 'application/json; charset=utf-8';
          }
          finish(JSON.stringify(data));
          return res;
        },
        end(data) {
          finish(typeof data === 'string' ? data : (data ? String(data) : ''));
          return res;
        }
      };

      Promise.resolve(handler(req, res)).catch((err) => {
        console.error('[Netlify Adapter Error]:', err);
        statusCode = 500;
        resHeaders['Content-Type'] = 'application/json; charset=utf-8';
        finish(JSON.stringify({ success: false, error: 'Error interno del servidor' }));
      });
    });
  };
};

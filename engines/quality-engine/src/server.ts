import http from 'node:http';

const ENGINE_ID = 'quality';
const PORT = parseInt(process.env['QUALITY_ENGINE_PORT'] ?? '8006', 10);
const HOST = process.env['ENGINE_HOST'] ?? '127.0.0.1';
const START = Date.now();

const CAPABILITIES = {
  engine: ENGINE_ID,
  version: '0.1.0',
  status: 'degraded',
  features: [],
  languages: ['he', 'en'],
  note: 'Stub engine — returns placeholder responses. Real implementation pending.',
};

function respond(res: http.ServerResponse, status: number, body: unknown) {
  const json = JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(json);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://${HOST}`);

  if (req.method === 'GET' && url.pathname === '/health') {
    return respond(res, 200, {
      status: 'degraded',
      version: '0.1.0',
      engine: ENGINE_ID,
      uptime: Math.floor((Date.now() - START) / 1000),
      checked_at: new Date().toISOString(),
    });
  }

  if (req.method === 'GET' && url.pathname === '/capabilities') {
    return respond(res, 200, CAPABILITIES);
  }

  if (req.method === 'POST' && url.pathname === '/process') {
    return respond(res, 501, {
      error: 'ENGINE_NOT_IMPLEMENTED',
      engine: ENGINE_ID,
      message: 'This engine is a placeholder and does not accept production jobs yet.',
    });
  }

  respond(res, 404, { error: 'Not found' });
});

server.listen(PORT, HOST, () => {
  console.log(`[zula-engine:quality] http://${HOST}:${PORT}`);
});

import http from 'node:http';

const ENGINE_ID = 'editing';
const PORT = parseInt(process.env['EDITING_ENGINE_PORT'] ?? '8005', 10);
const HOST = process.env['ENGINE_HOST'] ?? '127.0.0.1';
const START = Date.now();

const CAPABILITIES = {
  engine: ENGINE_ID,
  version: '0.1.0',
  status: 'stub',
  features: ['cut','merge','subtitle','color-grade','audio-mix'.split(',')].flat(),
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
      status: 'ok',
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
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      const input = JSON.parse(body || '{}') as Record<string, unknown>;
      return respond(res, 202, {
        job_id: `stub_${Date.now()}`,
        engine: ENGINE_ID,
        status: 'pending',
        input,
        message: 'Stub engine — not yet implemented',
      });
    });
    return;
  }

  respond(res, 404, { error: 'Not found' });
});

server.listen(PORT, HOST, () => {
  console.log(`[zula-engine:editing] http://${HOST}:${PORT}`);
});

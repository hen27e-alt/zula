import type { FastifyInstance, FastifyReply } from 'fastify';

type Listener = (event: string, data: unknown) => void;
const listeners = new Set<Listener>();

export function emitJobEvent(jobId: string, status: string, data: unknown): void {
  const payload = { jobId, status, data, ts: new Date().toISOString() };
  for (const fn of listeners) fn('job.update', payload);
}

export async function eventsRouter(app: FastifyInstance): Promise<void> {
  app.get('/stream', async (_req, reply: FastifyReply) => {
    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    reply.raw.write('data: {"type":"connected"}\n\n');

    const send: Listener = (event, data) => {
      reply.raw.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    listeners.add(send);
    reply.raw.on('close', () => listeners.delete(send));

    // keep-alive every 25s
    const ping = setInterval(() => reply.raw.write(': ping\n\n'), 25_000);
    reply.raw.on('close', () => clearInterval(ping));

    await new Promise<void>((resolve) => reply.raw.on('close', resolve));
  });
}

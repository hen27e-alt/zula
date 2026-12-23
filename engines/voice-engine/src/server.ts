/**
 * ZOULA Voice Engine — TypeScript/Node.js
 * Synthesizes speech from text via ElevenLabs, Google TTS, or stub mode.
 */
import http from 'node:http';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { writeFile } from 'node:fs/promises';

const ENGINE_ID = 'voice';
const PORT = parseInt(process.env['VOICE_ENGINE_PORT'] ?? '8003', 10);
const HOST = process.env['ENGINE_HOST'] ?? '127.0.0.1';
const ELEVENLABS_API_KEY = process.env['ELEVENLABS_API_KEY'] ?? '';
const ELEVENLABS_DEFAULT_VOICE = process.env['ELEVENLABS_VOICE_ID'] ?? 'EXAVITQu4vr4xnSDxMaL';
const GOOGLE_TTS_API_KEY = process.env['GOOGLE_TTS_API_KEY'] ?? '';
const BASE_URL = process.env['VOICE_ENGINE_BASE_URL'] ?? `http://${HOST}:${PORT}`;
const START = Date.now();

type JobStatus = 'pending' | 'running' | 'done' | 'failed';
interface VoiceJob {
  id: string;
  status: JobStatus;
  input: { text: string; language: string; voice_id?: string };
  output?: { audio_url: string; provider: string; duration_seconds?: number };
  error?: string;
  created_at: string;
}

export const jobs = new Map<string, VoiceJob>();

export function detectProvider(): 'elevenlabs' | 'google' | 'stub' {
  if (ELEVENLABS_API_KEY) return 'elevenlabs';
  if (GOOGLE_TTS_API_KEY) return 'google';
  return 'stub';
}

async function synthesizeElevenLabs(text: string, voiceId: string): Promise<Buffer> {
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`, {
    method: 'POST',
    headers: { 'xi-api-key': ELEVENLABS_API_KEY, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({ text, model_id: 'eleven_multilingual_v2', voice_settings: { stability: 0.5, similarity_boost: 0.75 } }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${(await res.text().catch(() => '')).slice(0, 200)}`);
  return Buffer.from(await res.arrayBuffer());
}

async function synthesizeGoogleTTS(text: string, language: string): Promise<Buffer> {
  const langCode = language === 'he' || language.toLowerCase().includes('hebrew') ? 'he-IL' : 'en-US';
  const res = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${GOOGLE_TTS_API_KEY}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ input: { text }, voice: { languageCode: langCode, ssmlGender: 'NEUTRAL' }, audioConfig: { audioEncoding: 'MP3' } }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`Google TTS ${res.status}`);
  const data = await res.json() as { audioContent: string };
  return Buffer.from(data.audioContent, 'base64');
}

export async function processJob(job: VoiceJob): Promise<void> {
  job.status = 'running';
  const provider = detectProvider();
  try {
    let audioBuffer: Buffer | null = null;
    if (provider === 'elevenlabs') audioBuffer = await synthesizeElevenLabs(job.input.text, job.input.voice_id ?? ELEVENLABS_DEFAULT_VOICE);
    else if (provider === 'google') audioBuffer = await synthesizeGoogleTTS(job.input.text, job.input.language);

    if (audioBuffer) {
      const path = join(tmpdir(), `zula-voice-${job.id}.mp3`);
      await writeFile(path, audioBuffer);
    }
    job.output = { audio_url: `${BASE_URL}/audio/${job.id}`, provider, ...(provider === 'stub' ? { duration_seconds: 0 } : {}) };
    job.status = 'done';
  } catch (err) {
    job.status = 'failed';
    job.error = err instanceof Error ? err.message : String(err);
  }
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString()));
    req.on('error', reject);
  });
}

export function respond(res: http.ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

export const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://${HOST}`);

  if (req.method === 'GET' && url.pathname === '/health') {
    const provider = detectProvider();
    return respond(res, 200, { status: provider === 'stub' ? 'degraded' : 'ok', version: '0.2.0', engine: ENGINE_ID, provider, configured: provider !== 'stub', uptime: Math.floor((Date.now() - START) / 1000) });
  }

  if (req.method === 'GET' && url.pathname === '/capabilities') {
    const provider = detectProvider();
    return respond(res, 200, { engine: ENGINE_ID, version: '0.2.0', provider, configured: provider !== 'stub', languages: ['he', 'en'], features: provider !== 'stub' ? ['tts', 'multilingual'] : [] });
  }

  if (req.method === 'POST' && url.pathname === '/process') {
    let body: { input?: { text?: string; language?: string; voice_id?: string } };
    try { body = JSON.parse(await readBody(req)) as typeof body; }
    catch { return respond(res, 400, { error: 'Invalid JSON' }); }
    const { text, language = 'he', voice_id } = body.input ?? {};
    if (!text || typeof text !== 'string' || text.trim().length === 0) return respond(res, 422, { error: 'input.text is required' });
    const job: VoiceJob = { id: randomUUID(), status: 'pending', input: { text: text.trim(), language, voice_id }, created_at: new Date().toISOString() };
    jobs.set(job.id, job);
    void processJob(job);
    return respond(res, 202, { id: job.id, status: job.status });
  }

  const jobMatch = url.pathname.match(/^\/jobs\/([^/]+)$/);
  if (req.method === 'GET' && jobMatch) {
    const job = jobs.get(jobMatch[1] ?? '');
    if (!job) return respond(res, 404, { error: 'Job not found' });
    return respond(res, 200, { status: job.status, ...(job.error ? { error: job.error } : {}) });
  }

  const resultMatch = url.pathname.match(/^\/jobs\/([^/]+)\/result$/);
  if (req.method === 'GET' && resultMatch) {
    const job = jobs.get(resultMatch[1] ?? '');
    if (!job) return respond(res, 404, { error: 'Job not found' });
    if (job.status !== 'done') return respond(res, 409, { error: 'Job not done yet', status: job.status });
    return respond(res, 200, job.output);
  }

  respond(res, 404, { error: 'Not found' });
});

if (process.env['NODE_ENV'] !== 'test') {
  server.listen(PORT, HOST, () => console.log(`[zula-engine:voice] http://${HOST}:${PORT} provider=${detectProvider()}`));
}

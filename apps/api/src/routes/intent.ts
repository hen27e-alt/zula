import type { FastifyInstance } from 'fastify';

interface IntentBody { prompt: string; }

const PRODUCTION_TYPES: Record<string, { genre: string; language: string; format: string }> = {
  music_video: { genre: 'music_video',  language: 'he', format: 'vertical_9_16' },
  series:      { genre: 'series',       language: 'he', format: 'horizontal_16_9' },
  short_film:  { genre: 'short_film',   language: 'he', format: 'horizontal_16_9' },
  social:      { genre: 'social',       language: 'he', format: 'vertical_9_16' },
  commercial:  { genre: 'commercial',   language: 'he', format: 'horizontal_16_9' },
};

function detectType(prompt: string): string {
  const p = prompt.toLowerCase();
  if (p.match(/קליפ|שיר|מוזיק|music|clip/)) return 'music_video';
  if (p.match(/סדרה|פרקים|series/)) return 'series';
  if (p.match(/פרסומת|מסחרי|commercial|ad/)) return 'commercial';
  if (p.match(/ריל|טיקטוק|סושיאל|tiktok|reel|stories|סטוריז/)) return 'social';
  return 'short_film';
}

export async function intentRoutes(app: FastifyInstance) {
  app.post<{ Body: IntentBody }>('/api/v1/intent/parse', {
    schema: {
      body: {
        type: 'object',
        required: ['prompt'],
        properties: { prompt: { type: 'string', minLength: 3, maxLength: 1000 } },
      },
    },
  }, async (req) => {
    const { prompt } = req.body;
    const type = detectType(prompt);
    const meta = PRODUCTION_TYPES[type] ?? PRODUCTION_TYPES['short_film']!;
    return {
      detected_type: type,
      suggested_title: prompt.slice(0, 60),
      suggested_logline: prompt,
      suggested_genre: meta?.genre ?? 'short_film',
      suggested_language: meta?.language ?? 'he',
      suggested_format: meta?.format ?? 'horizontal_16_9',
      confidence: 0.8,
      production_steps: [
        { step: 1, label: 'כתיבת תסריט', engine: 'story',    duration_estimate: '2–5 דק' },
        { step: 2, label: 'תכנון שוטים',  engine: 'director', duration_estimate: '1–2 דק' },
        { step: 3, label: 'יצירת תמונות', engine: 'comfyui',  duration_estimate: '5–15 דק' },
        { step: 4, label: 'עריכת וידאו',  engine: 'leonidas', duration_estimate: '10–30 דק' },
      ],
    };
  });
}

import type { FastifyInstance } from 'fastify';

interface IntentBody { prompt: string; }

const PRODUCTION_TYPES: Record<string, { genre: string; language: string; format: string }> = {
  music_video: { genre: 'music_video',  language: 'he', format: 'vertical_9_16' },
  series:      { genre: 'series',       language: 'he', format: 'horizontal_16_9' },
  short_film:  { genre: 'short_film',   language: 'he', format: 'horizontal_16_9' },
  social:      { genre: 'social',       language: 'he', format: 'vertical_9_16' },
  commercial:  { genre: 'commercial',   language: 'he', format: 'horizontal_16_9' },
};

function detectTypeLocally(prompt: string): string {
  const p = prompt.toLowerCase();
  if (p.match(/קליפ|שיר|מוזיק|music|clip/)) return 'music_video';
  if (p.match(/סדרה|פרקים|series/)) return 'series';
  if (p.match(/פרסומת|מסחרי|commercial|ad\b/)) return 'commercial';
  if (p.match(/ריל|טיקטוק|סושיאל|tiktok|reel|stories|סטוריז/)) return 'social';
  return 'short_film';
}

async function parseWithOpenAI(prompt: string): Promise<Record<string, unknown> | null> {
  const key = process.env.OPENAI_API_KEY;
  if (!key || key.startsWith('sk-...') || key.length < 20) return null;

  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        max_tokens: 400,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: `You are a creative production director. Analyze the user's creative request and return JSON with:
{
  "detected_type": "music_video|series|short_film|social|commercial",
  "suggested_title": "short title (max 60 chars)",
  "suggested_logline": "one-sentence logline",
  "suggested_genre": "same as detected_type",
  "suggested_language": "he|en",
  "suggested_format": "vertical_9_16|horizontal_16_9|square_1_1",
  "confidence": 0.0-1.0,
  "creative_notes": "2-3 sentences of creative direction in the same language as the prompt",
  "production_steps": [
    {"step":1,"label":"כתיבת תסריט","engine":"story","duration_estimate":"2-5 דק"},
    {"step":2,"label":"תכנון שוטים","engine":"director","duration_estimate":"1-2 דק"},
    {"step":3,"label":"יצירת תמונות","engine":"comfyui","duration_estimate":"5-15 דק"},
    {"step":4,"label":"עריכת וידאו","engine":"leonidas","duration_estimate":"10-30 דק"}
  ]
}`,
          },
          { role: 'user', content: prompt },
        ],
      }),
    });

    if (!res.ok) return null;
    const data = await res.json() as { choices?: Array<{ message?: { content?: string } }> };
    const content = data.choices?.[0]?.message?.content;
    if (!content) return null;
    return JSON.parse(content) as Record<string, unknown>;
  } catch {
    return null;
  }
}

async function parseWithGemini(prompt: string): Promise<Record<string, unknown> | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key || key.startsWith('AIza...') || key.length < 20) return null;

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${key}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        generationConfig: { responseMimeType: 'application/json' },
        contents: [{
          parts: [{
            text: `You are a creative production director. Analyze this creative request and return JSON:
Request: "${prompt}"

Return JSON:
{
  "detected_type": "music_video|series|short_film|social|commercial",
  "suggested_title": "short title max 60 chars",
  "suggested_logline": "one sentence logline",
  "suggested_genre": "same as detected_type",
  "suggested_language": "he|en",
  "suggested_format": "vertical_9_16|horizontal_16_9|square_1_1",
  "confidence": 0.0,
  "creative_notes": "2-3 sentences creative direction",
  "production_steps": [
    {"step":1,"label":"כתיבת תסריט","engine":"story","duration_estimate":"2-5 דק"},
    {"step":2,"label":"תכנון שוטים","engine":"director","duration_estimate":"1-2 דק"},
    {"step":3,"label":"יצירת תמונות","engine":"comfyui","duration_estimate":"5-15 דק"},
    {"step":4,"label":"עריכת וידאו","engine":"leonidas","duration_estimate":"10-30 דק"}
  ]
}`,
          }],
        }],
      }),
    });

    if (!res.ok) return null;
    const data = await res.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
    const content = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!content) return null;
    return JSON.parse(content) as Record<string, unknown>;
  } catch {
    return null;
  }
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

    // Try AI providers in order
    let aiResult = await parseWithOpenAI(prompt);
    if (!aiResult) aiResult = await parseWithGemini(prompt);

    if (aiResult) {
      return { ...aiResult, ai_powered: true };
    }

    // Fallback: local heuristic
    const type = detectTypeLocally(prompt);
    const meta = PRODUCTION_TYPES[type] ?? PRODUCTION_TYPES['short_film']!;
    return {
      detected_type: type,
      suggested_title: prompt.slice(0, 60),
      suggested_logline: prompt,
      suggested_genre: meta?.genre ?? 'short_film',
      suggested_language: meta?.language ?? 'he',
      suggested_format: meta?.format ?? 'horizontal_16_9',
      confidence: 0.6,
      creative_notes: null,
      ai_powered: false,
      production_steps: [
        { step: 1, label: 'כתיבת תסריט', engine: 'story',    duration_estimate: '2–5 דק' },
        { step: 2, label: 'תכנון שוטים',  engine: 'director', duration_estimate: '1–2 דק' },
        { step: 3, label: 'יצירת תמונות', engine: 'comfyui',  duration_estimate: '5–15 דק' },
        { step: 4, label: 'עריכת וידאו',  engine: 'leonidas', duration_estimate: '10–30 דק' },
      ],
    };
  });
}

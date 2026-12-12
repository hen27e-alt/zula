/**
 * ZULA AI Film Production Agents
 * Uses Groq (free, OpenAI-compatible) for text generation.
 * Routes: /api/v1/agents/*
 */
import type { FastifyInstance } from 'fastify';
import {
  getFilmProject, listCharacters, listScenes, getScene,
  createCharacter, createScene, createStoryboardFrame,
} from '../db/store.js';
import type {
  AgentScreenplayRequest, AgentCharacterRequest,
  AgentStoryboardRequest, AgentPromptsRequest, AgentResponse,
} from '@zula/contracts';

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODEL = process.env['GROQ_MODEL'] ?? 'llama-3.3-70b-versatile';

async function groqChat(systemPrompt: string, userMessage: string): Promise<{ content: string; tokens: number }> {
  const apiKey = process.env['GROQ_API_KEY'];
  if (!apiKey) throw new Error('GROQ_API_KEY not configured');

  const res = await fetch(GROQ_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage },
      ],
      temperature: 0.8,
      max_tokens: 4096,
    }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Groq error ${res.status}: ${err}`);
  }
  const data = await res.json() as {
    choices: { message: { content: string } }[];
    usage: { total_tokens: number };
  };
  return {
    content: data.choices[0]?.message?.content ?? '',
    tokens: data.usage?.total_tokens ?? 0,
  };
}

function tryParseJson(text: string): unknown {
  const match = text.match(/```json\n?([\s\S]*?)```/) ?? text.match(/\{[\s\S]*\}/) ?? text.match(/\[[\s\S]*\]/);
  try {
    return JSON.parse(match ? match[1] ?? match[0] : text);
  } catch {
    return { raw: text };
  }
}

export async function agentsRouter(app: FastifyInstance): Promise<void> {

  // ---- Screenplay Generator ----------------------------------------
  app.post<{ Body: AgentScreenplayRequest }>('/screenplay', async (req, reply) => {
    const { concept, genre, target_duration_min = 10, language = 'he', style_notes, project_id } = req.body ?? {};
    if (!concept || !genre) return reply.code(400).send({ error: 'concept and genre required' });

    const t0 = Date.now();
    const langInstruction = language === 'he'
      ? 'כתוב את התסריט בעברית. שמות דמויות בעברית. דיאלוגים בעברית.'
      : 'Write the screenplay in English.';

    const system = `אתה כותב תסריטים מקצועי עם ניסיון של 20 שנה בתעשיית הקולנוע הבינלאומית.
    ${langInstruction}
    תבנה תסריטים לפי מבנה Act 1 / Act 2 / Act 3.
    תחזיר JSON בלבד בפורמט הבא:
    {
      "title": "...",
      "logline": "...",
      "synopsis": "...",
      "theme": "...",
      "characters": [{"name":"...","role":"protagonist|antagonist|supporting","description":"..."}],
      "acts": [
        {
          "act": 1,
          "scenes": [
            {
              "scene_number": 1,
              "location": "...",
              "interior_exterior": "INT|EXT",
              "time_of_day": "morning|afternoon|evening|night",
              "characters_present": ["..."],
              "action": "...",
              "dialogue": [{"character":"...","line":"..."}]
            }
          ]
        }
      ]
    }`;

    const user = `ז'אנר: ${genre}
קונספט: ${concept}
משך יעד: ${target_duration_min} דקות (כ-${Math.round(target_duration_min * 1.5)} סצינות)
${style_notes ? `הערות סגנון: ${style_notes}` : ''}
צור תסריט מלא.`;

    try {
      const { content, tokens } = await groqChat(system, user);
      const result = tryParseJson(content);

      // Auto-create scenes in DB if project_id provided
      if (project_id && typeof result === 'object' && result !== null) {
        const screenplay = result as {
          acts?: Array<{ act: number; scenes: Array<{ scene_number: number; location: string; interior_exterior?: string; time_of_day?: string; characters_present?: string[]; action: string; dialogue?: Array<{ character: string; line: string }> }> }>;
        };
        if (screenplay.acts) {
          let saved = 0;
          for (const act of screenplay.acts) {
            for (const s of act.scenes ?? []) {
              try {
                createScene({
                  project_id,
                  act_number: act.act as 1 | 2 | 3,
                  scene_number: s.scene_number,
                  location: s.location,
                  interior_exterior: (s.interior_exterior as 'INT' | 'EXT' | 'INT/EXT') ?? 'INT',
                  time_of_day: (s.time_of_day as 'morning') ?? 'morning',
                  action: s.action,
                  dialogue: s.dialogue?.map(d => ({ character: d.character, line: d.line })) ?? [],
                  characters_present: s.characters_present ?? [],
                });
                saved++;
              } catch { /* skip invalid scenes */ }
            }
          }
          app.log.info(`[agents] screenplay saved ${saved} scenes to project ${project_id}`);
        }
      }

      const response: AgentResponse = {
        agent: 'AI Screenwriter',
        model: GROQ_MODEL,
        result,
        tokens_used: tokens,
        duration_ms: Date.now() - t0,
      };
      return reply.code(201).send(response);
    } catch (err) {
      return reply.code(503).send({ error: (err as Error).message });
    }
  });

  // ---- Character Generator -----------------------------------------
  app.post<{ Body: AgentCharacterRequest }>('/characters', async (req, reply) => {
    const { project_id, screenplay_summary, character_names, genre } = req.body ?? {};
    if (!screenplay_summary && !character_names) {
      return reply.code(400).send({ error: 'screenplay_summary or character_names required' });
    }

    const t0 = Date.now();
    const system = `אתה מנהל אמנותי ומעצב דמויות מנוסה. תיצור פרופילי דמויות מפורטים לסרט.
    תחזיר JSON בלבד:
    {
      "characters": [
        {
          "name": "...",
          "role": "protagonist|antagonist|supporting|extra",
          "age": 30,
          "description": "תיאור כללי",
          "appearance": "תיאור מראה חזותי מפורט לצורך יצירת תמונות AI",
          "personality": "תיאור אישיות ומניעים",
          "backstory": "רקע",
          "voice_profile": "אופן הדיבור",
          "comfy_prompt": "פרומפט לComfyUI ליצירת תמונה עקבית של הדמות: (photorealistic), [appearance], [style], best quality"
        }
      ]
    }`;

    const user = `${genre ? `ז'אנר: ${genre}\n` : ''}${screenplay_summary ? `תקציר: ${screenplay_summary}\n` : ''}${character_names ? `דמויות לפתח: ${character_names.join(', ')}\n` : ''}
    צור פרופילים מפורטים.`;

    try {
      const { content, tokens } = await groqChat(system, user);
      const result = tryParseJson(content) as { characters?: Array<{ name: string; role: string; description: string; appearance: string; personality: string; backstory?: string; voice_profile?: string; comfy_prompt?: string; age?: number }> };

      if (project_id && typeof result === 'object' && Array.isArray(result.characters)) {
        for (const c of result.characters) {
          try {
            createCharacter({
              project_id,
              name: c.name,
              role: c.role as 'protagonist',
              age: c.age,
              description: c.description,
              appearance: c.appearance,
              personality: c.personality,
              backstory: c.backstory,
              voice_profile: c.voice_profile,
            });
          } catch { /* skip */ }
        }
      }

      return reply.code(201).send({ agent: 'AI Character Designer', model: GROQ_MODEL, result, tokens_used: tokens, duration_ms: Date.now() - t0 } as AgentResponse);
    } catch (err) {
      return reply.code(503).send({ error: (err as Error).message });
    }
  });

  // ---- Storyboard Generator ----------------------------------------
  app.post<{ Body: AgentStoryboardRequest }>('/storyboard', async (req, reply) => {
    const { scene_id, scene_text, style = 'cinematic', characters } = req.body ?? {};
    if (!scene_id || !scene_text) return reply.code(400).send({ error: 'scene_id and scene_text required' });

    const t0 = Date.now();
    const scene = getScene(scene_id);
    if (!scene) return reply.code(404).send({ error: 'Scene not found' });

    const system = `אתה במאי קולנוע ומנהל צילום מנוסה. תפרק סצינות לפריימים ויזואליים מפורטים.
    תחזיר JSON בלבד:
    {
      "frames": [
        {
          "shot_number": 1,
          "shot_type": "establishing|reaction|action|dialogue|insert|cutaway",
          "camera_angle": "extreme_wide|wide|medium|close_up|extreme_close_up|overhead|low_angle|high_angle|dutch_angle|pov",
          "camera_movement": "static|pan_left|pan_right|tilt_up|tilt_down|dolly_in|dolly_out|tracking|crane|handheld|drone",
          "lens": "24mm|35mm|50mm|85mm|135mm",
          "duration_seconds": 3.5,
          "description": "תיאור הצילום",
          "action": "מה קורה בפריים",
          "dialogue": "דיאלוג אם יש",
          "comfy_prompt": "פרומפט מקצועי לComfyUI: cinematic, [angle], [lighting], [style], [characters], best quality, 8k"
        }
      ]
    }`;

    const user = `סגנון: ${style}
${characters?.length ? `דמויות: ${characters.join(', ')}\n` : ''}
סצינה מספר ${scene.scene_number}: ${scene.interior_exterior}. ${scene.location} - ${scene.time_of_day}
${scene_text}
צור 4-8 פריימים לסצינה זו.`;

    try {
      const { content, tokens } = await groqChat(system, user);
      const result = tryParseJson(content) as { frames?: Array<{ shot_number: number; shot_type: string; camera_angle: string; camera_movement: string; lens?: string; duration_seconds?: number; description: string; action: string; dialogue?: string; comfy_prompt?: string }> };

      const savedFrames = [];
      if (typeof result === 'object' && Array.isArray(result.frames)) {
        for (const f of result.frames) {
          try {
            const frame = createStoryboardFrame({
              project_id: scene.project_id,
              scene_id,
              shot_number: f.shot_number,
              shot_type: f.shot_type as 'action',
              camera_angle: f.camera_angle as 'medium',
              camera_movement: f.camera_movement as 'static',
              lens: f.lens,
              duration_seconds: f.duration_seconds,
              description: f.description,
              action: f.action,
              dialogue: f.dialogue,
              comfy_prompt: f.comfy_prompt,
            });
            savedFrames.push(frame);
          } catch { /* skip */ }
        }
      }

      return reply.code(201).send({ agent: 'AI Director / DOP', model: GROQ_MODEL, result: { ...result, saved_frames: savedFrames }, tokens_used: tokens, duration_ms: Date.now() - t0 } as AgentResponse);
    } catch (err) {
      return reply.code(503).send({ error: (err as Error).message });
    }
  });

  // ---- Prompt Engineer ---------------------------------------------
  app.post<{ Body: AgentPromptsRequest }>('/prompts', async (req, reply) => {
    const { description, characters, style, camera_angle, frame_id } = req.body ?? {};
    if (!description) return reply.code(400).send({ error: 'description required' });

    const t0 = Date.now();
    const system = `אתה מהנדס פרומפטים מקצועי לComfyUI. תיצור פרומפטים מקצועיים לייצור תמונות וסרטונים.
    תחזיר JSON בלבד:
    {
      "positive": "..., cinematic, professional lighting, best quality, 8k, masterpiece",
      "negative": "blurry, bad anatomy, bad hands, text, watermark, low quality, worst quality",
      "style_tags": ["cinematic", "..."],
      "workflow_recommendation": "txt2img_sdxl|txt2img_sd15|animatediff_txt2vid|video_wan22_5b|i2v_wan22_14b"
    }`;

    const user = `תיאור: ${description}
${camera_angle ? `זווית מצלמה: ${camera_angle}\n` : ''}${style ? `סגנון: ${style}\n` : ''}${characters?.length ? `דמויות: ${characters.join(', ')}\n` : ''}
צור פרומפט מקצועי.`;

    try {
      const { content, tokens } = await groqChat(system, user);
      const result = tryParseJson(content);
      return reply.code(200).send({ agent: 'AI Prompt Engineer', model: GROQ_MODEL, result, tokens_used: tokens, duration_ms: Date.now() - t0 } as AgentResponse);
    } catch (err) {
      return reply.code(503).send({ error: (err as Error).message });
    }
  });

  // ---- Full Film Pipeline ------------------------------------------
  app.post<{ Body: { project_id: string; style?: string } }>('/pipeline/storyboard-all', async (req, reply) => {
    const { project_id, style = 'cinematic' } = req.body ?? {};
    if (!project_id) return reply.code(400).send({ error: 'project_id required' });

    const project = getFilmProject(project_id);
    if (!project) return reply.code(404).send({ error: 'Project not found' });

    const scenes = listScenes(project_id);
    if (!scenes.length) return reply.code(400).send({ error: 'No scenes found — generate screenplay first' });

    const characters = listCharacters(project_id).map(c => c.name);
    const results = [];

    for (const scene of scenes.slice(0, 10)) {
      const sceneText = `פעולה: ${scene.action}\n${scene.dialogue.map(d => `${d.character}: "${d.line}"`).join('\n')}`;
      try {
        const system = `אתה במאי מנוסה. צור 3 פריימים לסצינה. החזר JSON בלבד: {"frames": [{shot_number,shot_type,camera_angle,camera_movement,description,action,comfy_prompt}]}`;
        const user = `סצינה ${scene.scene_number}: ${scene.interior_exterior}. ${scene.location} - ${scene.time_of_day}\n${sceneText}`;
        const { content } = await groqChat(system, user);
        const parsed = tryParseJson(content) as { frames?: Array<{ shot_number: number; shot_type: string; camera_angle: string; camera_movement: string; description: string; action: string; comfy_prompt?: string }> };
        const frames = [];
        for (const f of parsed.frames ?? []) {
          try {
            frames.push(createStoryboardFrame({ project_id, scene_id: scene.id, shot_number: f.shot_number, shot_type: f.shot_type as 'action', camera_angle: f.camera_angle as 'medium', camera_movement: f.camera_movement as 'static', description: f.description, action: f.action, comfy_prompt: f.comfy_prompt }));
          } catch { /* skip */ }
        }
        results.push({ scene_id: scene.id, scene_number: scene.scene_number, frames_created: frames.length });
      } catch (err) {
        results.push({ scene_id: scene.id, scene_number: scene.scene_number, error: (err as Error).message });
      }
    }

    return { pipeline: 'storyboard-all', project_id, scenes_processed: results.length, results };
  });

  // ---- Agent Status ------------------------------------------------
  app.get('/status', async () => ({
    agents: [
      { id: 'screenwriter', name: 'AI Screenwriter', department: 'screenwriting', model: GROQ_MODEL, status: process.env['GROQ_API_KEY'] ? 'ready' : 'needs_api_key' },
      { id: 'character_designer', name: 'AI Character Designer', department: 'art', model: GROQ_MODEL, status: process.env['GROQ_API_KEY'] ? 'ready' : 'needs_api_key' },
      { id: 'director_dop', name: 'AI Director / DOP', department: 'directing', model: GROQ_MODEL, status: process.env['GROQ_API_KEY'] ? 'ready' : 'needs_api_key' },
      { id: 'prompt_engineer', name: 'AI Prompt Engineer', department: 'vfx', model: GROQ_MODEL, status: process.env['GROQ_API_KEY'] ? 'ready' : 'needs_api_key' },
    ],
    groq_configured: !!process.env['GROQ_API_KEY'],
    groq_model: GROQ_MODEL,
  }));
}

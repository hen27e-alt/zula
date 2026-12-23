import type { FastifyInstance } from 'fastify';
import type { CreateShotRequest } from '@zula/contracts';
import { createShot, listShots, getShot, updateShot, deleteShot, getProject, createJob, updateShot as _updateShot } from '../db/store.js';
import { enqueueJob } from '../queue.js';

export async function shotsRouter(app: FastifyInstance): Promise<void> {
  // List shots for a project
  app.get<{ Params: { project_id: string } }>('/projects/:project_id/shots', async (req, reply) => {
    const project = getProject(req.params.project_id);
    if (!project) return reply.code(404).send({ error: 'Project not found' });
    return listShots(req.params.project_id);
  });

  // Create a shot
  app.post<{ Params: { project_id: string }; Body: Omit<CreateShotRequest, 'project_id'> }>(
    '/projects/:project_id/shots',
    async (req, reply) => {
      const project = getProject(req.params.project_id);
      if (!project) return reply.code(404).send({ error: 'Project not found' });
      const { shot_number, action, shot_type } = req.body ?? {};
      if (!shot_number || !action || !shot_type) return reply.code(400).send({ error: 'shot_number, action and shot_type are required' });
      return reply.code(201).send(createShot({ ...req.body, project_id: req.params.project_id }));
    }
  );

  // Get a shot
  app.get<{ Params: { id: string } }>('/shots/:id', async (req, reply) => {
    const s = getShot(req.params.id);
    return s ? s : reply.code(404).send({ error: 'Shot not found' });
  });

  // Update a shot
  app.patch<{ Params: { id: string }; Body: Parameters<typeof updateShot>[1] }>(
    '/shots/:id',
    async (req, reply) => {
      const s = updateShot(req.params.id, req.body ?? {});
      return s ? s : reply.code(404).send({ error: 'Shot not found' });
    }
  );

  // Delete a shot
  app.delete<{ Params: { id: string } }>('/shots/:id', async (req, reply) => {
    return deleteShot(req.params.id)
      ? reply.code(204).send()
      : reply.code(404).send({ error: 'Shot not found' });
  });

  // Generate storyboard frame for a shot via ComfyUI
  app.post<{ Params: { id: string }; Body: { prompt?: string; workflow?: string; ref_image?: string } }>(
    '/shots/:id/generate-frame',
    async (req, reply) => {
      const shot = getShot(req.params.id);
      if (!shot) return reply.code(404).send({ error: 'Shot not found' });

      const prompt = req.body?.prompt ?? shot.action;
      const workflow = req.body?.workflow ?? 'txt2img_sdxl';

      const job = createJob({
        engine: 'image',
        input: {
          task: 'storyboard_frame',
          workflow,
          prompt: `${prompt}, ${shot.shot_type} shot, ${shot.camera_movement}, cinematic storyboard`,
          negative: 'low quality, blurry, cropped',
          width: 832,
          height: 480,
          _shot_id: shot.id,
          _project_id: shot.project_id,
          ...(req.body?.ref_image ? { ref_image: req.body.ref_image, ip_weight: 0.7 } : {}),
        },
      });

      try {
        await enqueueJob(job, 'normal');
      } catch {
        return reply.code(503).send({ error: 'Job queue unavailable' });
      }

      _updateShot(shot.id, { generation_job_id: job.id, status: 'generated' });
      return reply.code(202).send({ job_id: job.id, shot_id: shot.id });
    }
  );

  // Export shots as OTIO-compatible JSON timeline
  app.get<{ Params: { project_id: string } }>(
    '/projects/:project_id/shots/export/otio',
    async (req, reply) => {
      const project = getProject(req.params.project_id);
      if (!project) return reply.code(404).send({ error: 'Project not found' });
      const shots = listShots(req.params.project_id);
      const fps = 24;

      const clips = shots.map((s, i) => {
        const durationFrames = Math.round((s.duration_seconds ?? 3) * fps);
        const startFrame = shots.slice(0, i).reduce((acc, prev) => acc + Math.round((prev.duration_seconds ?? 3) * fps), 0);
        return {
          OTIO_SCHEMA: 'Clip.1',
          name: `Shot ${s.slug || s.shot_number} — ${s.action.slice(0, 60)}`,
          source_range: {
            OTIO_SCHEMA: 'TimeRange.1',
            start_time: { OTIO_SCHEMA: 'RationalTime.1', value: startFrame, rate: fps },
            duration: { OTIO_SCHEMA: 'RationalTime.1', value: durationFrames, rate: fps },
          },
          metadata: {
            zoula: {
              shot_id: s.id, shot_type: s.shot_type, camera_movement: s.camera_movement,
              lens_mm: s.lens_mm, dialogue: s.dialogue, vfx_notes: s.vfx_notes,
              frame_url: s.frame_url,
            },
          },
        };
      });

      const otio = {
        OTIO_SCHEMA: 'Timeline.1',
        name: project.title,
        metadata: { zoula: { project_id: project.id, exported_at: new Date().toISOString() } },
        tracks: {
          OTIO_SCHEMA: 'Stack.1',
          children: [{
            OTIO_SCHEMA: 'Track.1',
            name: 'Video',
            kind: 'Video',
            children: clips,
          }],
        },
      };

      reply.header('Content-Disposition', `attachment; filename="${project.title.replace(/[^a-z0-9]/gi, '_')}_timeline.otio"`);
      reply.header('Content-Type', 'application/json');
      return otio;
    }
  );
}

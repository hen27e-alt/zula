import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

process.env['ZULA_DB_PATH'] = ':memory:';

const store = await import('../dist/db/store.js');
const userId = randomUUID();
const now = new Date().toISOString();

try {
  const owner = store.createLocalOwner({
    id: userId,
    email: 'foundation-owner@example.test',
    display_name: 'Foundation Owner',
    password_salt: 'test-salt',
    password_hash: 'test-hash',
  }, 'Foundation Workspace');

  assert.equal(owner.user_id, userId);
  assert.equal(owner.workspace_memberships.length, 1);

  const tokenHash = 'a'.repeat(64);
  const csrfHash = 'b'.repeat(64);
  store.createAuthSession({
    id: randomUUID(),
    user_id: userId,
    token_hash: tokenHash,
    csrf_hash: csrfHash,
    expires_at: new Date(Date.now() + 60_000).toISOString(),
  });
  const principal = store.getAuthPrincipalByTokenHash(tokenHash);
  assert.equal(principal?.user_id, userId);
  assert.equal(principal?.workspace_memberships[0]?.role, 'owner');

  const workspaceId = owner.workspace_memberships[0].workspace_id;
  const project = store.createCreativeProject({
    workspace_id: workspaceId,
    title: 'Foundation Story Project',
    kind: 'series',
    primary_language: 'he',
    languages: ['he', 'en'],
  }, userId);
  assert.equal(store.getCreativeProjectForUser(project.id, userId)?.title, project.title);

  const createdDocument = store.createCreativeDocument(project.id, userId, {
    kind: 'logline',
    title: 'Logline',
    language: 'he',
    content: { logline: 'A first version' },
    content_text: 'A first version',
    source: 'ai',
  });
  const revisedVersion = store.createCreativeDocumentVersion(project.id, createdDocument.document.id, userId, {
    content: { logline: 'A revised version' },
    content_text: 'A revised version',
    source: 'ai',
  });
  assert.equal(revisedVersion.version, 2);
  const documents = store.listCreativeDocumentsForUser(project.id, userId);
  assert.equal(documents[0]?.current_version?.version, 2);

  const request = {
    project_id: project.id,
    engine: 'story',
    operation: 'creative.story',
    input: { task: 'story', brief: 'A city disappears overnight', language: 'he' },
    idempotency_key: 'foundation-integration-test-1',
  };
  const submission = store.submitProductionJob(request, userId);
  assert.equal(submission.job.status, 'queued');
  assert.equal(store.submitProductionJob(request, userId).reused, true);

  const claim = store.claimProductionJob(submission.job.id, 'foundation-test-worker', 30_000);
  assert.ok(claim);
  assert.equal(store.startProductionJobAttempt(
    submission.job.id, claim.attempt.id, claim.lease_token, claim.attempt.lease_epoch,
  ), true);
  assert.equal(store.completeProductionJobAttempt(
    submission.job.id,
    claim.attempt.id,
    claim.lease_token,
    claim.attempt.lease_epoch,
    [],
    { structured: { title: 'Foundation Story' } },
  ), true);

  const completed = store.getProductionJobForUser(submission.job.id, userId);
  assert.equal(completed?.status, 'completed');
  assert.equal(completed?.result?.['structured'] && typeof completed.result['structured'], 'object');
  assert.equal(store.getProductionJobAttempts(submission.job.id)[0]?.status, 'succeeded');
  assert.equal(store.listPendingProductionOutbox().length, 1);

  console.log('ZOULA foundation integration checks passed: identity, workspace, project, document versions, idempotent jobs, leases and completion.');
} finally {
  store.closeDb();
}

import { mkdtemp, mkdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LocalArtifactStorage } from '../local-artifact-storage.js';

let root: string;
let storage: LocalArtifactStorage;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'zoula-artifacts-'));
  storage = new LocalArtifactStorage(root);
  await storage.initialize();
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

describe('LocalArtifactStorage', () => {
  it('stores immutable bytes and verifies metadata', async () => {
    const data = Buffer.from('ZOULA artifact test');
    const stored = await storage.put('projects/p1/artifacts/a1.bin', data);
    expect(stored.byte_size).toBe(data.byteLength);
    expect(stored.sha256).toBeTruthy();
    expect(await storage.get(stored.storage_key)).toEqual(data);
  });

  it('rejects traversal, absolute and platform-specific paths', async () => {
    await expect(storage.put('../outside.bin', Buffer.from('x'))).rejects.toThrow('INVALID_STORAGE_KEY');
    await expect(storage.put('/tmp/outside.bin', Buffer.from('x'))).rejects.toThrow('INVALID_STORAGE_KEY');
    await expect(storage.put('folder\\outside.bin', Buffer.from('x'))).rejects.toThrow('INVALID_STORAGE_KEY');
    await expect(storage.put('C:/outside.bin', Buffer.from('x'))).rejects.toThrow('INVALID_STORAGE_KEY');
  });

  it('does not overwrite an existing immutable artifact', async () => {
    await storage.put('project/a.bin', Buffer.from('first'));
    await expect(storage.put('project/a.bin', Buffer.from('second'))).rejects.toThrow();
    expect(await storage.get('project/a.bin')).toEqual(Buffer.from('first'));
  });

  it('rejects a parent symlink that escapes the storage root', async () => {
    const outside = await mkdtemp(join(tmpdir(), 'zoula-outside-'));
    try {
      await symlink(outside, join(root, 'escape'), 'dir');
      await expect(storage.put('escape/payload.bin', Buffer.from('unsafe'))).rejects.toThrow('STORAGE_PATH_ESCAPE');
    } finally {
      await rm(outside, { recursive: true, force: true });
    }
  });

  it('rejects reading a symlink as an artifact', async () => {
    const outsideFile = join(tmpdir(), `zoula-outside-${Date.now()}.bin`);
    try {
      await writeFile(outsideFile, 'outside');
      await symlink(outsideFile, join(root, 'linked.bin'));
      await expect(storage.get('linked.bin')).rejects.toThrow('UNSAFE_STORAGE_OBJECT');
    } finally {
      await rm(outsideFile, { force: true });
    }
  });

  it('deletes an artifact without following links', async () => {
    await storage.put('project/a.bin', Buffer.from('remove'));
    expect(await storage.delete('project/a.bin')).toBe(true);
    expect(await storage.delete('project/a.bin')).toBe(false);
  });
});

import { createHash, randomUUID } from 'node:crypto';
import { link, lstat, mkdir, open, realpath, unlink, readFile } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

export interface StoredArtifact {
  storage_key: string;
  sha256: string;
  byte_size: number;
}

export class LocalArtifactStorage {
  private rootPath: string;
  private rootRealPath?: string;

  constructor(rootPath: string) {
    this.rootPath = resolve(rootPath);
  }

  async initialize(): Promise<void> {
    await mkdir(this.rootPath, { recursive: true, mode: 0o700 });
    this.rootRealPath = await realpath(this.rootPath);
  }

  private async safePath(storageKey: string, createParent = false): Promise<string> {
    if (!this.rootRealPath) await this.initialize();
    if (
      !storageKey ||
      storageKey.includes('\0') ||
      storageKey.includes('\\') ||
      storageKey.startsWith('/') ||
      isAbsolute(storageKey) ||
      /^[A-Za-z]:/.test(storageKey)
    ) {
      throw new Error('INVALID_STORAGE_KEY');
    }

    const segments = storageKey.split('/');
    if (segments.some(segment => !segment || segment === '.' || segment === '..')) {
      throw new Error('INVALID_STORAGE_KEY');
    }

    const target = join(this.rootRealPath!, ...segments);
    const relativeTarget = relative(this.rootRealPath!, target);
    if (!relativeTarget || relativeTarget === '..' || relativeTarget.startsWith(`..${sep}`) || isAbsolute(relativeTarget)) {
      throw new Error('STORAGE_PATH_ESCAPE');
    }

    const parent = dirname(target);
    if (createParent) await mkdir(parent, { recursive: true, mode: 0o700 });
    const parentReal = await realpath(parent).catch(() => null);
    if (!parentReal) throw new Error('STORAGE_PARENT_NOT_FOUND');
    const relativeParent = relative(this.rootRealPath!, parentReal);
    if (relativeParent === '..' || relativeParent.startsWith(`..${sep}`) || isAbsolute(relativeParent)) {
      throw new Error('STORAGE_PATH_ESCAPE');
    }

    return target;
  }

  async put(storageKey: string, bytes: Uint8Array): Promise<StoredArtifact> {
    const target = await this.safePath(storageKey, true);
    const temporary = join(dirname(target), `.${basename(target)}.${randomUUID()}.tmp`);
    const data = Buffer.from(bytes);
    const handle = await open(temporary, 'wx', 0o600);
    try {
      await handle.writeFile(data);
      await handle.sync();
    } finally {
      await handle.close();
    }

    try {
      // link() is atomic and fails if the immutable destination already exists.
      await link(temporary, target);
    } catch (error) {
      await unlink(temporary).catch(() => {});
      throw error;
    }
    await unlink(temporary);

    return {
      storage_key: storageKey,
      sha256: createHash('sha256').update(data).digest('hex'),
      byte_size: data.byteLength,
    };
  }

  async get(storageKey: string): Promise<Buffer> {
    const target = await this.safePath(storageKey);
    const metadata = await lstat(target);
    if (metadata.isSymbolicLink() || !metadata.isFile()) throw new Error('UNSAFE_STORAGE_OBJECT');
    const actual = await realpath(target);
    const relativeTarget = relative(this.rootRealPath!, actual);
    if (relativeTarget === '..' || relativeTarget.startsWith(`..${sep}`) || isAbsolute(relativeTarget)) {
      throw new Error('STORAGE_PATH_ESCAPE');
    }
    return readFile(target);
  }

  async delete(storageKey: string): Promise<boolean> {
    const target = await this.safePath(storageKey);
    const metadata = await lstat(target).catch(() => null);
    if (!metadata) return false;
    if (metadata.isSymbolicLink() || !metadata.isFile()) throw new Error('UNSAFE_STORAGE_OBJECT');
    await unlink(target);
    return true;
  }
}

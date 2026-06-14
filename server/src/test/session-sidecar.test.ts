import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fsp from 'node:fs/promises';
import {
  createEmptySessionSidecar,
  getProjectSessionSidecarPath,
  markSessionViewed,
  patchSessionSidecar,
  readSessionSidecar,
  recordSessionLineage,
} from '../sessions/session-sidecar.js';

test('session sidecar patch/read preserves metadata and lineage', async () => {
  const cwd = await fsp.mkdtemp(path.join(os.tmpdir(), 'pi-sidecar-project-'));
  const sessionPath = path.join(cwd, 'sample.jsonl');

  const empty = createEmptySessionSidecar(sessionPath, cwd);
  assert.equal(empty.sessionPath, sessionPath);
  assert.equal(empty.cwd, cwd);

  await patchSessionSidecar(sessionPath, cwd, {
    sessionId: 'session-123',
    ui: { pinned: true },
  });

  await recordSessionLineage(sessionPath, cwd, {
    parentSessionPath: 'parent.jsonl',
    forkedFromSessionPath: 'parent.jsonl',
  });

  const viewed = await markSessionViewed(sessionPath, cwd);
  const loaded = await readSessionSidecar(sessionPath, cwd);

  assert.equal(loaded.sessionId, 'session-123');
  assert.equal(loaded.ui?.pinned, true);
  assert.equal(loaded.lineage?.parentSessionPath, 'parent.jsonl');
  assert.equal(loaded.lineage?.forkedFromSessionPath, 'parent.jsonl');
  assert.equal(typeof viewed.ui?.lastViewedAt, 'string');
  assert.equal(typeof loaded.timestamps.updatedAt, 'string');

  const filePath = getProjectSessionSidecarPath(cwd, sessionPath);
  const written = JSON.parse(await fsp.readFile(filePath, 'utf8')) as { sessionId: string };
  assert.equal(written.sessionId, 'session-123');
});

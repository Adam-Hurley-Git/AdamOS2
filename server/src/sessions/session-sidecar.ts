import crypto from 'node:crypto';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { SessionLineageSummary, SessionSidecarMetadata } from '../types.js';

function sessionHash(sessionPath: string): string {
  return crypto.createHash('sha1').update(sessionPath).digest('hex');
}

export function getGlobalControlPlaneRoot(): string {
  return path.join(os.homedir(), '.pi', 'control-plane');
}

export function getProjectControlPlaneRoot(cwd: string): string {
  return path.join(cwd, '.pi', 'control-plane');
}

export function getGlobalSessionSidecarPath(sessionPath: string): string {
  return path.join(getGlobalControlPlaneRoot(), 'sessions', `${sessionHash(sessionPath)}.json`);
}

export function getProjectSessionSidecarPath(cwd: string, sessionPath: string): string {
  return path.join(getProjectControlPlaneRoot(cwd), 'sessions', `${sessionHash(sessionPath)}.json`);
}

export function createEmptySessionSidecar(sessionPath: string, cwd?: string): SessionSidecarMetadata {
  const now = new Date().toISOString();
  return {
    sessionPath,
    cwd,
    timestamps: {
      createdAt: now,
      updatedAt: now,
    },
  };
}

function mergeSidecars(
  base: SessionSidecarMetadata,
  patch: Partial<SessionSidecarMetadata>,
): SessionSidecarMetadata {
  return {
    ...base,
    ...patch,
    assignments: {
      ...base.assignments,
      ...patch.assignments,
    },
    lineage: {
      ...base.lineage,
      ...patch.lineage,
    },
    orchestration: {
      ...base.orchestration,
      ...patch.orchestration,
    },
    ui: {
      ...base.ui,
      ...patch.ui,
    },
    timestamps: {
      ...base.timestamps,
      ...patch.timestamps,
    },
  };
}

async function safeReadJson(filePath: string): Promise<SessionSidecarMetadata | null> {
  try {
    return JSON.parse(await fsp.readFile(filePath, 'utf8')) as SessionSidecarMetadata;
  } catch {
    return null;
  }
}

function resolveWriteTarget(sessionPath: string, cwd?: string): string {
  return cwd
    ? getProjectSessionSidecarPath(cwd, sessionPath)
    : getGlobalSessionSidecarPath(sessionPath);
}

export async function readSessionSidecar(sessionPath: string, cwd?: string): Promise<SessionSidecarMetadata> {
  const projectSidecar = cwd ? await safeReadJson(getProjectSessionSidecarPath(cwd, sessionPath)) : null;
  const globalSidecar = await safeReadJson(getGlobalSessionSidecarPath(sessionPath));
  return mergeSidecars(
    mergeSidecars(createEmptySessionSidecar(sessionPath, cwd), globalSidecar ?? {}),
    projectSidecar ?? {},
  );
}

export async function writeSessionSidecar(metadata: SessionSidecarMetadata, cwd?: string): Promise<void> {
  const filePath = resolveWriteTarget(metadata.sessionPath, cwd ?? metadata.cwd);
  await fsp.mkdir(path.dirname(filePath), { recursive: true });
  await fsp.writeFile(filePath, `${JSON.stringify(metadata, null, 2)}\n`, 'utf8');
}

export async function patchSessionSidecar(
  sessionPath: string,
  cwd: string | undefined,
  patch: Partial<Omit<SessionSidecarMetadata, 'timestamps'>> & {
    timestamps?: Partial<SessionSidecarMetadata['timestamps']>;
  },
): Promise<SessionSidecarMetadata> {
  const current = await readSessionSidecar(sessionPath, cwd);
  const next = mergeSidecars(current, {
    ...patch,
    sessionPath,
    cwd: cwd ?? current.cwd,
    timestamps: {
      ...current.timestamps,
      ...patch.timestamps,
      updatedAt: new Date().toISOString(),
    },
  });
  await writeSessionSidecar(next, cwd);
  return next;
}

export async function markSessionViewed(sessionPath: string, cwd?: string): Promise<SessionSidecarMetadata> {
  return patchSessionSidecar(sessionPath, cwd, {
    ui: {
      lastViewedAt: new Date().toISOString(),
    },
  });
}

export async function recordSessionLineage(
  sessionPath: string,
  cwd: string | undefined,
  lineage: SessionLineageSummary,
): Promise<SessionSidecarMetadata> {
  return patchSessionSidecar(sessionPath, cwd, { lineage });
}

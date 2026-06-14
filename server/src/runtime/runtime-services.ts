import {
  createAgentSessionFromServices,
  createAgentSessionServices,
  getAgentDir,
  type CreateAgentSessionRuntimeFactory,
} from '@earendil-works/pi-coding-agent';

export function getControlPlaneAgentDir(): string {
  return getAgentDir();
}

export async function createControlPlaneSessionServices(cwd: string) {
  return createAgentSessionServices({ cwd });
}

export function createControlPlaneRuntimeFactory(): CreateAgentSessionRuntimeFactory {
  return async ({ cwd, sessionManager, sessionStartEvent }) => {
    const services = await createControlPlaneSessionServices(cwd);
    return {
      ...(await createAgentSessionFromServices({
        services,
        sessionManager,
        sessionStartEvent,
      })),
      services,
      diagnostics: services.diagnostics,
    };
  };
}

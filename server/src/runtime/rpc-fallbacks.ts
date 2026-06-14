import type { RuntimeOwnershipRecord } from '../types.js';

export const RUNTIME_OWNERSHIP: RuntimeOwnershipRecord[] = [
  {
    capability: 'session_lifecycle',
    owner: 'server/src/runtime/sdk-runtime-manager.ts',
    primaryPath: 'sdk_runtime',
  },
  {
    capability: 'prompt_streaming',
    owner: 'server/src/runtime/sdk-runtime-manager.ts',
    primaryPath: 'sdk_runtime',
  },
  {
    capability: 'model_inventory',
    owner: 'server/src/runtime/sdk-runtime-manager.ts',
    primaryPath: 'sdk_runtime',
  },
  {
    capability: 'session_disk_index',
    owner: 'server/src/session-manager.ts',
    primaryPath: 'rpc_legacy',
    exitCondition: 'Retain as read-model only after runtime-first session service exists.',
  },
];

export function getRuntimeTransport(): 'sdk_runtime' {
  return 'sdk_runtime';
}

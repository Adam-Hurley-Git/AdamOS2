import type { ContextPolicyRecord } from '../../../shared/control-plane-schema.js';

export class ContextPolicyService {
  private readonly policies = new Map<string, ContextPolicyRecord>();

  constructor() {
    // CEO Orchestrator context policy
    this.register({
      id: 'ceo_context',
      name: 'CEO Orchestrator Context',
      includedContextSources: ['workspace', 'recent_files', 'agent_instructions'],
      excludedContextSources: [],
      compactionPreference: 'auto',
      autoCompaction: true,
    });

    // Default fallback
    this.register({
      id: 'default',
      name: 'Default Context Policy',
      includedContextSources: ['workspace', 'recent_files'],
      compactionPreference: 'auto',
      autoCompaction: true,
    });
  }

  register(record: ContextPolicyRecord) {
    this.policies.set(record.id, record);
  }

  get(id: string): ContextPolicyRecord | undefined {
    return this.policies.get(id);
  }

  list(): ContextPolicyRecord[] {
    return Array.from(this.policies.values());
  }

  delete(id: string): void {
    this.policies.delete(id);
  }
}

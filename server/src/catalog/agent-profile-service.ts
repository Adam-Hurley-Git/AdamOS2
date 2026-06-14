import type { AgentProfileRecord } from '../../../shared/control-plane-schema.js';

export class AgentProfileService {
  private readonly profiles = new Map<string, AgentProfileRecord>();

  constructor() {
    // CEO Orchestrator - main personal assistant that delegates to subagents
    this.register({
      id: 'ceo_orchestrator',
      name: 'CEO Orchestrator',
      role: 'orchestrator',
      personalityId: 'ceo',
      modelWorkflowPolicyId: 'ceo_policy',
      contextPolicyId: 'ceo_context',
      workspaceScope: 'full',
    });

    // Default fallback
    this.register({
      id: 'default_orchestrator',
      name: 'Default Orchestrator',
      role: 'orchestrator',
      personalityId: 'default',
      modelWorkflowPolicyId: 'default',
      contextPolicyId: 'default',
      workspaceScope: 'full',
    });
  }

  register(record: AgentProfileRecord) {
    this.profiles.set(record.id, record);
  }

  get(id: string): AgentProfileRecord | undefined {
    return this.profiles.get(id);
  }

  list(): AgentProfileRecord[] {
    return Array.from(this.profiles.values());
  }

  delete(id: string): void {
    this.profiles.delete(id);
  }
}

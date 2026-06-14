import { EventEmitter } from 'node:events';
import { randomUUID } from 'node:crypto';
import type { PendingDecision, RunRecord, RunResult, RunState } from './types.js';

export interface RunGraphEvents {
  run_created: (run: RunRecord) => void;
  run_updated: (run: RunRecord) => void;
  run_completed: (run: RunRecord) => void;
}

const VALID_TRANSITIONS: Record<RunState, RunState[]> = {
  queued: ['active', 'cancelled'],
  active: ['waiting_for_input', 'waiting_for_parent', 'completed', 'failed', 'cancelled'],
  waiting_for_input: ['active', 'cancelled'],
  waiting_for_parent: ['active', 'cancelled'],
  completed: [],
  failed: [],
  cancelled: [],
};

const TERMINAL_STATES: RunState[] = ['completed', 'failed', 'cancelled'];

export interface CreateRunInput {
  runId?: string;
  parentRunId?: string;
  sessionId: string;
  agentId: string;
  role: string;
  objective: string;
  modelPolicy: string;
  evidence?: string[];
}

export interface UpdateRunOpts {
  result?: RunResult;
  evidence?: string[];
}

function cloneRun(run: RunRecord): RunRecord {
  return {
    ...run,
    timestamps: { ...run.timestamps },
    result: run.result
      ? { ...run.result, ...(run.result.artifacts ? { artifacts: [...run.result.artifacts] } : {}) }
      : undefined,
    evidence: run.evidence ? [...run.evidence] : undefined,
    decisions: run.decisions
      ? run.decisions.map((decision) => ({
          ...decision,
          ...(decision.options ? { options: [...decision.options] } : {}),
        }))
      : undefined,
  };
}

export class RunGraph extends EventEmitter {
  private runs = new Map<string, RunRecord>();
  private order: string[] = [];

  createRun(input: CreateRunInput): RunRecord {
    if (input.parentRunId && !this.runs.has(input.parentRunId)) {
      throw new Error(`Cannot create run: parent run "${input.parentRunId}" does not exist`);
    }

    const runId = input.runId ?? randomUUID();
    const run: RunRecord = {
      runId,
      parentRunId: input.parentRunId,
      sessionId: input.sessionId,
      agentId: input.agentId,
      role: input.role,
      objective: input.objective,
      modelPolicy: input.modelPolicy,
      state: 'queued',
      timestamps: { created: Date.now() },
      evidence: input.evidence,
    };

    this.runs.set(runId, run);
    this.order.push(runId);
    this.emit('run_created', cloneRun(run));
    return cloneRun(run);
  }

  getRun(runId: string): RunRecord | undefined {
    const run = this.runs.get(runId);
    return run ? cloneRun(run) : undefined;
  }

  listRuns(): RunRecord[] {
    return this.order.map((id) => cloneRun(this.runs.get(id)!));
  }

  getChildren(parentRunId: string): RunRecord[] {
    return this.order
      .filter((id) => this.runs.get(id)!.parentRunId === parentRunId)
      .map((id) => cloneRun(this.runs.get(id)!));
  }

  getDescendants(runId: string): RunRecord[] {
    const result: RunRecord[] = [];
    const queue: string[] = [runId];

    while (queue.length > 0) {
      const current = queue.shift()!;
      for (const id of this.order) {
        const run = this.runs.get(id)!;
        if (run.parentRunId === current) {
          result.push(cloneRun(run));
          queue.push(id);
        }
      }
    }

    return result;
  }

  getRoots(): RunRecord[] {
    return this.order
      .filter((id) => !this.runs.get(id)!.parentRunId)
      .map((id) => cloneRun(this.runs.get(id)!));
  }

  transition(runId: string, newState: RunState, opts: UpdateRunOpts = {}): RunRecord {
    const run = this.runs.get(runId);
    if (!run) {
      throw new Error(`Cannot transition run "${runId}": run not found`);
    }

    const allowed = VALID_TRANSITIONS[run.state];
    if (!allowed.includes(newState)) {
      throw new Error(`Invalid transition for run "${runId}": "${run.state}" -> "${newState}"`);
    }

    run.state = newState;

    if (newState === 'active' && run.timestamps.started === undefined) {
      run.timestamps.started = Date.now();
    }

    if (TERMINAL_STATES.includes(newState)) {
      run.timestamps.ended = Date.now();
      if (opts.result) {
        run.result = opts.result;
      }
    }

    if (opts.evidence) {
      run.evidence = opts.evidence;
    }

    this.emit('run_updated', cloneRun(run));
    if (TERMINAL_STATES.includes(newState)) {
      this.emit('run_completed', cloneRun(run));
    }

    return cloneRun(run);
  }

  updateRun(runId: string, patch: Partial<Omit<RunRecord, 'runId' | 'timestamps'>>): RunRecord {
    const run = this.runs.get(runId);
    if (!run) {
      throw new Error(`Cannot update run "${runId}": run not found`);
    }

    if (patch.state) {
      return this.transition(runId, patch.state, { result: patch.result, evidence: patch.evidence });
    }

    Object.assign(run, patch);
    this.emit('run_updated', cloneRun(run));
    return cloneRun(run);
  }

  addDecision(runId: string, decision: { prompt: string; options?: string[] }): PendingDecision {
    const run = this.runs.get(runId);
    if (!run) {
      throw new Error(`Cannot add decision to run "${runId}": run not found`);
    }

    const pending: PendingDecision = {
      id: randomUUID(),
      runId,
      prompt: decision.prompt,
      options: decision.options,
      createdAt: Date.now(),
    };

    run.decisions = run.decisions ? [...run.decisions, pending] : [pending];

    // Only drive the state machine when leaving 'active'; if already
    // waiting_for_input, appending another decision shouldn't re-fire a transition.
    if (run.state === 'active') {
      this.transition(runId, 'waiting_for_input');
    } else {
      this.emit('run_updated', cloneRun(run));
    }

    return { ...pending, options: pending.options ? [...pending.options] : undefined };
  }

  resolveDecision(runId: string, decisionId: string): RunRecord {
    const run = this.runs.get(runId);
    if (!run) {
      throw new Error(`Cannot resolve decision on run "${runId}": run not found`);
    }

    const decisions = run.decisions ?? [];
    const index = decisions.findIndex((decision) => decision.id === decisionId);
    if (index === -1) {
      throw new Error(`Cannot resolve decision "${decisionId}": not found on run "${runId}"`);
    }

    run.decisions = [...decisions.slice(0, index), ...decisions.slice(index + 1)];

    // Resolving a decision doesn't imply readiness to resume; the caller
    // decides whether/when to transition the run back to 'active'.
    this.emit('run_updated', cloneRun(run));
    return cloneRun(run);
  }
}

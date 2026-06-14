import { Bot, Box } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useCatalogStore } from "@/store/catalogStore";
import { wsAdapter } from "@/lib/wsAdapter";
import { Link } from "react-router-dom";

interface AgentsPanelProps {
  workspacePath: string;
}

// Builtin Pi SDK subagents — discovered at runtime, not user-defined
const BUILTIN_AGENTS = [
  { id: 'context-builder', name: 'Context Builder', role: 'builtin', description: 'Analyzes requirements and codebase, generates context and meta-prompt' },
  { id: 'delegate', name: 'Delegate', role: 'builtin', description: 'Lightweight subagent that inherits the parent model with no default reads' },
  { id: 'oracle', name: 'Oracle', role: 'builtin', description: 'High-context decision-consistency oracle that protects inherited state' },
  { id: 'planner', name: 'Planner', role: 'builtin', description: 'Creates implementation plans from context and requirements' },
  { id: 'researcher', name: 'Researcher', role: 'builtin', description: 'Autonomous web researcher — searches, evaluates, and synthesizes research' },
  { id: 'reviewer', name: 'Reviewer', role: 'builtin', description: 'Versatile review specialist for code diffs, plans, and validation' },
  { id: 'scout', name: 'Scout', role: 'builtin', description: 'Fast codebase recon that returns compressed context for handoff' },
  { id: 'worker', name: 'Worker', role: 'builtin', description: 'Implementation agent for normal tasks and approved oracle handoffs' },
];

export function AgentsPanel({ workspacePath }: AgentsPanelProps) {
  const snapshot = useCatalogStore((state) => state.snapshot);
  const status = useCatalogStore((state) => state.status);
  const note = useCatalogStore((state) => state.note);

  function handleCreateAgent() {
    const id = prompt("Agent ID (e.g. frontend-expert):");
    if (!id) return;
    const name = prompt("Agent Name (e.g. Frontend Expert):");
    if (!name) return;

    // Generate unique 1-to-1 dependencies
    const personalityId = `${id}-personality`;
    const contextPolicyId = `${id}-context`;

    wsAdapter.upsertPersonality({
      id: personalityId,
      name: `${name} Personality`,
      description: `Auto-generated personality for ${name}`,
      systemPromptLayers: [],
      recommendedSkillIds: [],
      promptTemplateIds: [],
      packageDependencyIds: [],
    });

    wsAdapter.upsertContextPolicy({
      id: contextPolicyId,
      name: `${name} Context Policy`,
      includedContextSources: [],
      excludedContextSources: [],
      compactionPreference: "auto",
    });

    wsAdapter.upsertAgentProfile({
      id,
      name,
      role: "worker",
      workspaceScope: "full",
      modelWorkflowPolicyId: "default",
      personalityId,
      contextPolicyId,
    });
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="rounded-3xl border border-border/70 bg-card/90 p-4 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold">All Agents</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Builtin Pi subagents and your custom agent profiles.
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              className="h-8 rounded-full px-3 text-xs"
              onClick={() => wsAdapter.requestCatalog(workspacePath)}
            >
              Refresh
            </Button>
            <Button
              size="sm"
              className="h-8 rounded-full px-3 text-xs"
              onClick={handleCreateAgent}
            >
              + Create Custom Agent
            </Button>
          </div>
        </div>
      </section>

      {/* Builtin Agents Section */}
      <section>
        <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
          Builtin Pi Subagents
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {BUILTIN_AGENTS.map((agent) => (
            <div
              key={agent.id}
              className="rounded-2xl border border-border/70 bg-card/80 p-4 shadow-sm"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary/20 text-secondary-foreground">
                  <Box className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold">{agent.name}</p>
                  <p className="text-xs text-muted-foreground">{agent.id}</p>
                </div>
              </div>
              <p className="mt-2 text-xs text-muted-foreground line-clamp-2">
                {agent.description}
              </p>
              <div className="mt-2">
                <Badge variant="outline" className="rounded-full px-2 py-0.5 text-[10px]">
                  Builtin
                </Badge>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Custom Agent Profiles Section */}
      <section>
        <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
          Your Custom Agents
        </h3>
        {!snapshot ? (
          <p className="rounded-2xl border border-dashed border-border/70 px-4 py-5 text-xs text-muted-foreground">
            {status === "unavailable" ? note : "Agent configurations have not been loaded yet."}
          </p>
        ) : null}

        {snapshot ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {snapshot.agentProfiles?.map((profile) => (
              <Link
                key={profile.id}
                to={`/agents/${profile.id}`}
                className="block rounded-2xl border border-border/70 bg-card/80 p-5 shadow-sm transition-all hover:border-primary/40 hover:shadow-md cursor-pointer"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Bot className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold">{profile.name}</p>
                      <p className="text-xs text-muted-foreground">{profile.id}</p>
                    </div>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Badge variant="secondary" className="rounded-full px-2 py-0.5 text-[10px]">
                    Role: {profile.role}
                  </Badge>
                  <Badge variant="outline" className="rounded-full px-2 py-0.5 text-[10px]">
                    Scope: {profile.workspaceScope}
                  </Badge>
                </div>
              </Link>
            ))}
            {snapshot.agentProfiles?.length === 0 && (
              <div className="col-span-full rounded-2xl border border-dashed border-border/70 px-4 py-8 text-center text-xs text-muted-foreground">
                No custom agents configured. Click "Create Custom Agent" to get started.
              </div>
            )}
          </div>
        ) : null}
      </section>
    </div>
  );
}

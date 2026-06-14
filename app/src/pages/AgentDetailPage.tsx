import { useParams, Link } from "react-router-dom";
import { ArrowLeft, Trash2, Bot, Info, BrainCircuit, FileSearch } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCatalogStore } from "@/store/catalogStore";
import { wsAdapter } from "@/lib/wsAdapter";
import { useState, useEffect } from "react";
import type { AgentProfileRecord, PersonalityRecord, ContextPolicyRecord } from "../../../shared/control-plane-schema.ts";

export function AgentDetailPage() {
  const { agentId } = useParams<{ agentId: string }>();
  const snapshot = useCatalogStore((state) => state.snapshot);
  
  const [profile, setProfile] = useState<AgentProfileRecord | null>(null);
  const [personality, setPersonality] = useState<PersonalityRecord | null>(null);
  const [contextPolicy, setContextPolicy] = useState<ContextPolicyRecord | null>(null);

  // Sync state with store snapshot
  useEffect(() => {
    if (!snapshot) return;
    const foundProfile = snapshot.agentProfiles?.find((p) => p.id === agentId);
    if (foundProfile) {
      setProfile(foundProfile);
      setPersonality(snapshot.personalities?.find((p) => p.id === foundProfile.personalityId) || null);
      setContextPolicy(snapshot.contextPolicies?.find((p) => p.id === foundProfile.contextPolicyId) || null);
    }
  }, [snapshot, agentId]);

  if (!snapshot) {
    return <div className="p-6 text-sm text-muted-foreground">Loading catalog data...</div>;
  }

  if (!profile) {
    return <div className="p-6 text-sm text-muted-foreground">Agent not found.</div>;
  }

  function handleSaveProfile(updates: Partial<AgentProfileRecord>) {
    if (!profile) return;
    const updated = { ...profile, ...updates };
    setProfile(updated);
    wsAdapter.upsertAgentProfile(updated);
  }

  function handleSavePersonality(updates: Partial<PersonalityRecord>) {
    if (!personality) return;
    const updated = { ...personality, ...updates };
    setPersonality(updated);
    wsAdapter.upsertPersonality(updated);
  }

  function handleSaveContextPolicy(updates: Partial<ContextPolicyRecord>) {
    if (!contextPolicy) return;
    const updated = { ...contextPolicy, ...updates };
    setContextPolicy(updated);
    wsAdapter.upsertContextPolicy(updated);
  }

  function handleDelete() {
    if (confirm(`Are you sure you want to delete ${profile?.name}?`)) {
      if (profile) wsAdapter.deleteAgentProfile(profile.id);
      if (personality) wsAdapter.deletePersonality(personality.id);
      if (contextPolicy) wsAdapter.deleteContextPolicy(contextPolicy.id);
      // Let the user navigate back themselves or use a hook, but Link is safer for now.
      window.history.back();
    }
  }

  return (
    <div className="flex-1 overflow-y-auto p-6 bg-background">
      <div className="mx-auto max-w-4xl space-y-8">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-4">
            <Link to="/agents" className="text-muted-foreground hover:text-foreground">
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Bot className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">{profile.name}</h1>
              <p className="text-sm text-muted-foreground">{profile.id}</p>
            </div>
          </div>
          <Button variant="ghost" className="text-destructive hover:bg-destructive/10" onClick={handleDelete}>
            <Trash2 className="h-4 w-4 mr-2" /> Delete Agent
          </Button>
        </div>

        {/* Identity & Scope */}
        <section className="space-y-4 rounded-2xl border border-border/70 bg-card/50 p-6">
          <div className="flex items-center gap-2 border-b pb-3">
            <Info className="h-4 w-4 text-muted-foreground" />
            <h2 className="font-semibold text-sm">Identity & Scope</h2>
          </div>
          <div className="grid grid-cols-2 gap-6">
            <div className="space-y-1.5">
              <label className="text-[10px] font-semibold uppercase text-muted-foreground">Name</label>
              <Input
                className="h-8 text-xs"
                value={profile.name}
                onChange={(e) => handleSaveProfile({ name: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-semibold uppercase text-muted-foreground">Role</label>
              <Input
                className="h-8 text-xs"
                value={profile.role}
                onChange={(e) => handleSaveProfile({ role: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-semibold uppercase text-muted-foreground">Workspace Scope</label>
              <select
                className="flex h-8 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-sm"
                value={profile.workspaceScope}
                onChange={(e) => handleSaveProfile({ workspaceScope: e.target.value as any })}
              >
                <option value="full">Full (Read/Write)</option>
                <option value="read_only">Read Only</option>
                <option value="worktree">Worktree (Isolated)</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-semibold uppercase text-muted-foreground">Model Workflow Policy</label>
              <Input
                className="h-8 text-xs"
                value={profile.modelWorkflowPolicyId}
                onChange={(e) => handleSaveProfile({ modelWorkflowPolicyId: e.target.value })}
              />
            </div>
          </div>
        </section>

        {/* Personality */}
        {personality && (
          <section className="space-y-4 rounded-2xl border border-border/70 bg-card/50 p-6">
            <div className="flex items-center gap-2 border-b pb-3">
              <BrainCircuit className="h-4 w-4 text-muted-foreground" />
              <h2 className="font-semibold text-sm">Personality & Behavior</h2>
            </div>
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-semibold uppercase text-muted-foreground">Description</label>
                <Input
                  className="h-8 text-xs"
                  value={personality.description || ""}
                  onChange={(e) => handleSavePersonality({ description: e.target.value })}
                  placeholder="What does this agent do?"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-semibold uppercase text-muted-foreground">System Prompt (Layers)</label>
                <textarea
                  className="w-full min-h-[120px] rounded-md border border-input bg-background p-3 text-xs shadow-sm"
                  value={personality.systemPromptLayers?.join("\n\n") || ""}
                  onChange={(e) => handleSavePersonality({ systemPromptLayers: e.target.value.split("\n\n") })}
                  placeholder="Enter system prompt instructions..."
                />
              </div>
            </div>
          </section>
        )}

        {/* Context Policy */}
        {contextPolicy && (
          <section className="space-y-4 rounded-2xl border border-border/70 bg-card/50 p-6">
            <div className="flex items-center gap-2 border-b pb-3">
              <FileSearch className="h-4 w-4 text-muted-foreground" />
              <h2 className="font-semibold text-sm">Context Policy</h2>
            </div>
            <div className="grid grid-cols-2 gap-6">
              <div className="space-y-1.5">
                <label className="text-[10px] font-semibold uppercase text-muted-foreground">Included Sources (Comma separated)</label>
                <Input
                  className="h-8 text-xs"
                  value={contextPolicy.includedContextSources?.join(", ") || ""}
                  onChange={(e) => handleSaveContextPolicy({ includedContextSources: e.target.value.split(",").map(s => s.trim()).filter(Boolean) })}
                  placeholder="src/**/*.ts, docs/"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-semibold uppercase text-muted-foreground">Excluded Sources (Comma separated)</label>
                <Input
                  className="h-8 text-xs"
                  value={contextPolicy.excludedContextSources?.join(", ") || ""}
                  onChange={(e) => handleSaveContextPolicy({ excludedContextSources: e.target.value.split(",").map(s => s.trim()).filter(Boolean) })}
                  placeholder="node_modules/, dist/"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-semibold uppercase text-muted-foreground">Compaction Preference</label>
                <select
                  className="flex h-8 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-sm"
                  value={contextPolicy.compactionPreference || "auto"}
                  onChange={(e) => handleSaveContextPolicy({ compactionPreference: e.target.value })}
                >
                  <option value="auto">Auto</option>
                  <option value="aggressive">Aggressive</option>
                  <option value="minimal">Minimal</option>
                </select>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

import { useMemo, useState } from "react";
import { Blocks, FileCode2, Package2, ScrollText, UserCog, Briefcase, FileSignature } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useCatalogStore } from "@/store/catalogStore";
import { wsAdapter } from "@/lib/wsAdapter";
import { PersonalityEditor } from "./PersonalityEditor";
import { ContextPolicyEditor } from "./ContextPolicyEditor";
import { AgentProfileEditor } from "./AgentProfileEditor";

type CatalogTab = "skills" | "prompts" | "extensions" | "packages" | "personalities" | "context_policies" | "agent_profiles";

interface CatalogPanelProps {
  workspacePath: string;
}

function previewPath(input: string): string {
  const segments = input.split(/[/\\]/);
  return segments.slice(Math.max(segments.length - 3, 0)).join("/");
}

export function CatalogPanel({ workspacePath }: CatalogPanelProps) {
  const snapshot = useCatalogStore((state) => state.snapshot);
  const status = useCatalogStore((state) => state.status);
  const note = useCatalogStore((state) => state.note);
  const [tab, setTab] = useState<CatalogTab>("skills");
  const [editingId, setEditingId] = useState<string | null>(null);

  const tabs = useMemo(
    () =>
      [
        { value: "skills", label: "Skills", icon: ScrollText, count: snapshot?.skills.length ?? 0 },
        { value: "prompts", label: "Prompts", icon: FileCode2, count: snapshot?.promptTemplates.length ?? 0 },
        { value: "extensions", label: "Extensions", icon: Blocks, count: snapshot?.extensions.length ?? 0 },
        { value: "packages", label: "Packages", icon: Package2, count: snapshot?.packages.length ?? 0 },
        { value: "personalities", label: "Personalities", icon: UserCog, count: snapshot?.personalities.length ?? 0 },
        { value: "context_policies", label: "Context Policies", icon: FileSignature, count: snapshot?.contextPolicies.length ?? 0 },
        { value: "agent_profiles", label: "Agent Profiles", icon: Briefcase, count: snapshot?.agentProfiles.length ?? 0 },
      ] as const,
    [snapshot],
  );

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-border/70 bg-card/90 p-4 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold">Resource catalog</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Real Pi-discovered skills, prompts, extensions, packages, and context files for this workspace.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="h-8 rounded-full px-3 text-xs"
            onClick={() => wsAdapter.requestCatalog(workspacePath)}
          >
            Refresh
          </Button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => setTab(item.value)}
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition-colors ${
                  active
                    ? "border-primary/40 bg-primary/10 text-primary"
                    : "border-border/70 bg-background text-muted-foreground hover:border-primary/20 hover:text-foreground"
                }`}
              >
                <Icon className="size-3.5" />
                {item.label}
                <Badge variant="secondary" className="rounded-full px-2 py-0 text-[10px]">
                  {item.count}
                </Badge>
              </button>
            );
          })}
        </div>
      </section>

      {!snapshot ? (
        <p className="rounded-2xl border border-dashed border-border/70 px-4 py-5 text-xs text-muted-foreground">
          {status === "unavailable" ? note : "Catalog snapshot has not been loaded yet."}
        </p>
      ) : null}

      {snapshot && tab === "skills" ? (
        <section className="space-y-3">
          {snapshot.skills.map((skill) => (
            <article key={skill.id} className="rounded-2xl border border-border/70 bg-card/80 p-3 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">{skill.name}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{skill.description}</p>
                </div>
                <div className="flex flex-wrap justify-end gap-2">
                  <Badge variant="secondary" className="rounded-full px-2 py-0.5 text-[10px]">
                    {skill.sourceInfo.scope}
                  </Badge>
                  {skill.disableModelInvocation ? (
                    <Badge variant="outline" className="rounded-full px-2 py-0.5 text-[10px]">
                      explicit only
                    </Badge>
                  ) : null}
                </div>
              </div>
              <p className="mt-3 text-[11px] text-muted-foreground">{previewPath(skill.filePath)}</p>
            </article>
          ))}
        </section>
      ) : null}

      {snapshot && tab === "prompts" ? (
        <section className="space-y-3">
          {snapshot.promptTemplates.map((prompt) => (
            <article key={prompt.id} className="rounded-2xl border border-border/70 bg-card/80 p-3 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">/{prompt.name}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{prompt.description}</p>
                </div>
                <Badge variant="secondary" className="rounded-full px-2 py-0.5 text-[10px]">
                  {prompt.sourceInfo.scope}
                </Badge>
              </div>
              {prompt.argumentHint ? (
                <p className="mt-2 text-xs text-foreground/75">Args: {prompt.argumentHint}</p>
              ) : null}
              <p className="mt-3 text-[11px] text-muted-foreground">{previewPath(prompt.filePath)}</p>
            </article>
          ))}
        </section>
      ) : null}

      {snapshot && tab === "extensions" ? (
        <section className="space-y-3">
          {snapshot.extensions.map((extension) => (
            <article key={extension.id} className="rounded-2xl border border-border/70 bg-card/80 p-3 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">{previewPath(extension.path)}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{extension.sourceInfo.source}</p>
                </div>
                <Badge variant="secondary" className="rounded-full px-2 py-0.5 text-[10px]">
                  {extension.sourceInfo.scope}
                </Badge>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Badge variant="outline" className="rounded-full px-2 py-0.5 text-[10px]">
                  tools {extension.toolNames.length}
                </Badge>
                <Badge variant="outline" className="rounded-full px-2 py-0.5 text-[10px]">
                  commands {extension.commandNames.length}
                </Badge>
                <Badge variant="outline" className="rounded-full px-2 py-0.5 text-[10px]">
                  flags {extension.flagNames.length}
                </Badge>
              </div>
            </article>
          ))}
        </section>
      ) : null}

      {snapshot && tab === "packages" ? (
        <section className="space-y-3">
          {snapshot.packages.map((pkg) => (
            <article key={pkg.id} className="rounded-2xl border border-border/70 bg-card/80 p-3 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">{pkg.source}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {pkg.installedPath ? previewPath(pkg.installedPath) : "Not installed locally"}
                  </p>
                </div>
                <div className="flex flex-wrap justify-end gap-2">
                  <Badge variant="secondary" className="rounded-full px-2 py-0.5 text-[10px]">
                    {pkg.scope}
                  </Badge>
                  {pkg.filtered ? (
                    <Badge variant="outline" className="rounded-full px-2 py-0.5 text-[10px]">
                      filtered
                    </Badge>
                  ) : null}
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Badge variant="outline" className="rounded-full px-2 py-0.5 text-[10px]">
                  ext {pkg.resourceCounts.extensions}
                </Badge>
                <Badge variant="outline" className="rounded-full px-2 py-0.5 text-[10px]">
                  skills {pkg.resourceCounts.skills}
                </Badge>
                <Badge variant="outline" className="rounded-full px-2 py-0.5 text-[10px]">
                  prompts {pkg.resourceCounts.prompts}
                </Badge>
                <Badge variant="outline" className="rounded-full px-2 py-0.5 text-[10px]">
                  themes {pkg.resourceCounts.themes}
                </Badge>
              </div>
            </article>
          ))}
        </section>
      ) : null}
      {snapshot && tab === "personalities" ? (
        <section className="space-y-3">
          <div className="flex justify-end">
            <Button size="sm" onClick={() => setEditingId("new_personality")} className="h-8 text-xs">New Personality</Button>
          </div>
          {editingId === "new_personality" && (
            <PersonalityEditor personality={{}} onClose={() => setEditingId(null)} />
          )}
          {snapshot.personalities.map((personality) => (
            <article key={personality.id} className="rounded-2xl border border-border/70 bg-card/80 p-3 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">{personality.name}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{personality.description}</p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setEditingId(editingId === personality.id ? null : personality.id)} className="text-xs text-muted-foreground hover:text-foreground">
                    {editingId === personality.id ? "Cancel" : "Edit"}
                  </button>
                  <button onClick={() => wsAdapter.deletePersonality(personality.id)} className="text-xs text-destructive hover:text-destructive/80">Delete</button>
                </div>
              </div>
              {editingId === personality.id && (
                <PersonalityEditor personality={personality} onClose={() => setEditingId(null)} />
              )}
            </article>
          ))}
        </section>
      ) : null}

      {snapshot && tab === "context_policies" ? (
        <section className="space-y-3">
          <div className="flex justify-end">
            <Button size="sm" onClick={() => setEditingId("new_policy")} className="h-8 text-xs">New Context Policy</Button>
          </div>
          {editingId === "new_policy" && (
            <ContextPolicyEditor policy={{}} onClose={() => setEditingId(null)} />
          )}
          {snapshot.contextPolicies.map((policy) => (
            <article key={policy.id} className="rounded-2xl border border-border/70 bg-card/80 p-3 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">{policy.name}</p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setEditingId(editingId === policy.id ? null : policy.id)} className="text-xs text-muted-foreground hover:text-foreground">
                    {editingId === policy.id ? "Cancel" : "Edit"}
                  </button>
                  <button onClick={() => wsAdapter.deleteContextPolicy(policy.id)} className="text-xs text-destructive hover:text-destructive/80">Delete</button>
                </div>
              </div>
              {editingId === policy.id && (
                <ContextPolicyEditor policy={policy} onClose={() => setEditingId(null)} />
              )}
            </article>
          ))}
        </section>
      ) : null}

      {snapshot && tab === "agent_profiles" ? (
        <section className="space-y-3">
          <div className="flex justify-end">
            <Button size="sm" onClick={() => setEditingId("new_profile")} className="h-8 text-xs">New Agent Profile</Button>
          </div>
          {editingId === "new_profile" && (
            <AgentProfileEditor profile={{}} onClose={() => setEditingId(null)} />
          )}
          {snapshot.agentProfiles.map((profile) => (
            <article key={profile.id} className="rounded-2xl border border-border/70 bg-card/80 p-3 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">{profile.name} <Badge variant="outline" className="ml-2 text-[10px]">{profile.role}</Badge></p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setEditingId(editingId === profile.id ? null : profile.id)} className="text-xs text-muted-foreground hover:text-foreground">
                    {editingId === profile.id ? "Cancel" : "Edit"}
                  </button>
                  <button onClick={() => wsAdapter.deleteAgentProfile(profile.id)} className="text-xs text-destructive hover:text-destructive/80">Delete</button>
                </div>
              </div>
              {editingId === profile.id && (
                <AgentProfileEditor profile={profile} onClose={() => setEditingId(null)} />
              )}
            </article>
          ))}
        </section>
      ) : null}


      {snapshot?.contextFiles.length ? (
        <section className="space-y-3">
          <p className="text-sm font-semibold">Context files</p>
          {snapshot.contextFiles.map((file) => (
            <article key={file.path} className="rounded-2xl border border-border/70 bg-card/80 p-3 shadow-sm">
              <p className="text-xs font-semibold">{previewPath(file.path)}</p>
              <pre className="mt-2 overflow-x-auto rounded-xl bg-muted/40 px-3 py-2 text-[11px] whitespace-pre-wrap text-foreground/80">
                {file.contentPreview}
              </pre>
            </article>
          ))}
        </section>
      ) : null}
    </div>
  );
}

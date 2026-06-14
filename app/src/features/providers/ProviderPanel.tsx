import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { useProviderStore } from "@/store/providerStore";
import { usePiStore } from "@/store/piStore";
import { PolicyEditor } from "./PolicyEditor";

export function ProviderPanel() {
  const policies = useProviderStore((state) => state.policies);
  const health = useProviderStore((state) => state.health);
  const resolutions = useProviderStore((state) => state.resolutions);
  const models = usePiStore((state) => state.models);
  const [editingPolicyId, setEditingPolicyId] = useState<string | null>(null);

  return (
    <div className="space-y-5">
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold">Model inventory</p>
          <span className="text-xs text-muted-foreground">{models.length} models</span>
        </div>
        {models.length > 0 ? (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {models.map((model) => (
              <div key={model.key} className="rounded-2xl border border-border/60 bg-card/80 p-3">
                <p className="text-sm font-semibold">{model.name}</p>
                <div className="mt-2 flex gap-2">
                  <Badge variant="secondary" className="rounded-full px-2 py-0.5 text-[10px]">
                    {model.provider}
                  </Badge>
                  <Badge variant="outline" className="rounded-full px-2 py-0.5 text-[10px]">
                    {model.id}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-border/70 px-4 py-5 text-xs text-muted-foreground">
            No models discovered. Check your provider configurations.
          </p>
        )}
      </section>

      <section className="rounded-3xl border border-border/70 bg-card/90 p-4 shadow-sm">
        <p className="text-sm font-semibold">Model workflow policies</p>
        <div className="mt-4 space-y-4">
          {policies.map((policy) => (
            <article key={policy.id} className="rounded-2xl border border-border/60 bg-background/80 p-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">{policy.name}</p>
                  <p className="text-xs text-muted-foreground">{policy.id}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="rounded-full px-2 py-0.5 text-[10px]">
                    fail after {policy.circuitBreaker.failureThreshold}
                  </Badge>
                  <button
                    onClick={() => setEditingPolicyId(editingPolicyId === policy.id ? null : policy.id)}
                    className="rounded-lg px-2 py-1 text-xs text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                  >
                    {editingPolicyId === policy.id ? "Cancel" : "Edit"}
                  </button>
                </div>
              </div>

              {editingPolicyId === policy.id ? (
                <PolicyEditor policy={policy} onClose={() => setEditingPolicyId(null)} />
              ) : (
                <>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {Object.entries(policy.roleDefaults).map(([role, preference]) => (
                      <div key={`${policy.id}-${role}`} className="rounded-xl bg-muted/40 px-2.5 py-2 text-xs">
                        <p className="font-semibold">{role}</p>
                        <p className="mt-1 text-muted-foreground">
                          {preference.providerId}/{preference.modelId}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {policy.fallbackChain.map((preference, index) => (
                      <Badge key={`${policy.id}-fallback-${index}`} variant="secondary" className="rounded-full px-2 py-0.5 text-[10px]">
                        fallback {index + 1}: {preference.providerId}/{preference.modelId}
                      </Badge>
                    ))}
                  </div>
                </>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold">Provider health</p>
          <span className="text-xs text-muted-foreground">{health.length} tracked circuits</span>
        </div>
        {health.length > 0 ? (
          <div className="space-y-2">
            {health.map((entry) => (
              <div key={`${entry.providerId}-${entry.modelId}`} className="rounded-2xl border border-border/60 bg-card/80 p-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold">
                      {entry.providerId}/{entry.modelId}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      failures {entry.consecutiveFailures}
                    </p>
                  </div>
                  <Badge variant="outline" className="rounded-full px-2 py-0.5 text-[10px]">
                    {entry.state}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-border/70 px-4 py-5 text-xs text-muted-foreground">
            No provider failures recorded yet. Circuits will appear here when a model falls back or trips open.
          </p>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold">Recent resolutions</p>
          <span className="text-xs text-muted-foreground">{resolutions.length} runs</span>
        </div>
        {resolutions.length > 0 ? (
          <div className="space-y-2">
            {resolutions.map((entry) => (
              <div key={entry.runId} className="rounded-2xl border border-border/60 bg-card/80 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary" className="rounded-full px-2 py-0.5 text-[10px]">
                    {entry.resolution.role}
                  </Badge>
                  <Badge variant="secondary" className="rounded-full px-2 py-0.5 text-[10px]">
                    {entry.resolution.selected.providerId}/{entry.resolution.selected.modelId}
                  </Badge>
                </div>
                <p className="mt-2 text-xs leading-5 text-foreground/85">{entry.resolution.reason}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-border/70 px-4 py-5 text-xs text-muted-foreground">
            Model routing evidence will appear here as orchestrated runs start.
          </p>
        )}
      </section>
    </div>
  );
}

import { createHash } from 'node:crypto';
import { DefaultPackageManager, type AgentSessionServices } from '@earendil-works/pi-coding-agent';
import type {
  CatalogSnapshot,
  CatalogSourceInfoRecord,
  ExtensionRecord,
  PackageRecord,
  PromptTemplateRecord,
  SkillRecord,
} from '../../../shared/control-plane-schema.js';

function stableId(parts: string[]): string {
  return createHash('sha1').update(parts.join('::')).digest('hex');
}

function toSourceInfoRecord(input: {
  source: string;
  scope: 'user' | 'project' | 'temporary';
  origin: 'package' | 'top-level';
  baseDir?: string;
}): CatalogSourceInfoRecord {
  return {
    source: input.source,
    scope: input.scope,
    origin: input.origin,
    baseDir: input.baseDir,
  };
}

import { PersonalityService } from './personality-service.js';
import { ContextPolicyService } from './context-policy-service.js';
import { AgentProfileService } from './agent-profile-service.js';

export class CatalogService {
  constructor(
    private readonly personalityService: PersonalityService,
    private readonly contextPolicyService: ContextPolicyService,
    private readonly agentProfileService: AgentProfileService,
    private readonly createPackageManager: (
      services: AgentSessionServices,
    ) => Pick<DefaultPackageManager, 'resolve' | 'listConfiguredPackages'> = (services) =>
      new DefaultPackageManager({
        cwd: services.cwd,
        agentDir: services.agentDir,
        settingsManager: services.settingsManager,
      }),
  ) {}

  async getSnapshot(services: AgentSessionServices): Promise<CatalogSnapshot> {
    const { cwd, resourceLoader } = services;
    const packageManager = this.createPackageManager(services);
    const resolvedPackages = await packageManager.resolve();
    const configuredPackages = packageManager.listConfiguredPackages();

    const extensions = resourceLoader.getExtensions().extensions.map<ExtensionRecord>((extension) => ({
      id: stableId(['extension', extension.resolvedPath]),
      path: extension.path,
      resolvedPath: extension.resolvedPath,
      sourceInfo: toSourceInfoRecord(extension.sourceInfo),
      toolNames: [...extension.tools.keys()].sort(),
      commandNames: [...extension.commands.keys()].sort(),
      flagNames: [...extension.flags.keys()].sort(),
      shortcutCount: extension.shortcuts.size,
    }));

    const skills = resourceLoader.getSkills().skills.map<SkillRecord>((skill) => ({
      id: stableId(['skill', skill.filePath]),
      name: skill.name,
      description: skill.description,
      filePath: skill.filePath,
      baseDir: skill.baseDir,
      sourceInfo: toSourceInfoRecord(skill.sourceInfo),
      disableModelInvocation: skill.disableModelInvocation,
    }));

    const promptTemplates = resourceLoader.getPrompts().prompts.map<PromptTemplateRecord>((prompt) => ({
      id: stableId(['prompt', prompt.filePath]),
      name: prompt.name,
      description: prompt.description,
      argumentHint: prompt.argumentHint,
      filePath: prompt.filePath,
      sourceInfo: toSourceInfoRecord(prompt.sourceInfo),
    }));

    const resourceCountsBySource = new Map<string, PackageRecord['resourceCounts']>();
    for (const resource of resolvedPackages.extensions) {
      const counts = resourceCountsBySource.get(resource.metadata.source) ?? {
        extensions: 0,
        skills: 0,
        prompts: 0,
        themes: 0,
      };
      counts.extensions += 1;
      resourceCountsBySource.set(resource.metadata.source, counts);
    }
    for (const resource of resolvedPackages.skills) {
      const counts = resourceCountsBySource.get(resource.metadata.source) ?? {
        extensions: 0,
        skills: 0,
        prompts: 0,
        themes: 0,
      };
      counts.skills += 1;
      resourceCountsBySource.set(resource.metadata.source, counts);
    }
    for (const resource of resolvedPackages.prompts) {
      const counts = resourceCountsBySource.get(resource.metadata.source) ?? {
        extensions: 0,
        skills: 0,
        prompts: 0,
        themes: 0,
      };
      counts.prompts += 1;
      resourceCountsBySource.set(resource.metadata.source, counts);
    }
    for (const resource of resolvedPackages.themes) {
      const counts = resourceCountsBySource.get(resource.metadata.source) ?? {
        extensions: 0,
        skills: 0,
        prompts: 0,
        themes: 0,
      };
      counts.themes += 1;
      resourceCountsBySource.set(resource.metadata.source, counts);
    }

    const packages = configuredPackages.map<PackageRecord>((pkg) => ({
      id: stableId(['package', pkg.scope, pkg.source]),
      source: pkg.source,
      scope: pkg.scope,
      filtered: pkg.filtered,
      installedPath: pkg.installedPath,
      resourceCounts: resourceCountsBySource.get(pkg.source) ?? {
        extensions: 0,
        skills: 0,
        prompts: 0,
        themes: 0,
      },
    }));

    const contextFiles = resourceLoader.getAgentsFiles().agentsFiles.map((file) => ({
      path: file.path,
      contentPreview: file.content.slice(0, 240),
    }));

    return {
      cwd,
      extensions,
      skills,
      promptTemplates,
      packages,
      personalities: this.personalityService.list(),
      contextPolicies: this.contextPolicyService.list(),
      agentProfiles: this.agentProfileService.list(),
      contextFiles,
    };
  }
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { CatalogService } from '../catalog/catalog-service.js';
import { PersonalityService } from '../catalog/personality-service.js';
import { ContextPolicyService } from '../catalog/context-policy-service.js';
import { AgentProfileService } from '../catalog/agent-profile-service.js';
import type { AgentSessionServices } from '@earendil-works/pi-coding-agent';

test('CatalogService maps Pi resources into a catalog snapshot', async () => {
  const service = new CatalogService(new PersonalityService(), new ContextPolicyService(), new AgentProfileService(), () => ({
    async resolve() {
      return {
        extensions: [
          {
            path: '/pkg/extensions/demo.ts',
            enabled: true,
            metadata: { source: 'demo-pkg', scope: 'project', origin: 'package', baseDir: '/pkg' },
          },
        ],
        skills: [
          {
            path: '/pkg/skills/demo/SKILL.md',
            enabled: true,
            metadata: { source: 'demo-pkg', scope: 'project', origin: 'package', baseDir: '/pkg' },
          },
        ],
        prompts: [
          {
            path: '/pkg/prompts/review.md',
            enabled: true,
            metadata: { source: 'demo-pkg', scope: 'project', origin: 'package', baseDir: '/pkg' },
          },
        ],
        themes: [],
      };
    },
    listConfiguredPackages() {
      return [{ source: 'demo-pkg', scope: 'project', filtered: false, installedPath: '/pkg' }];
    },
  }));

  const snapshot = await service.getSnapshot({
    cwd: '/repo',
    agentDir: '/agent',
    settingsManager: {} as AgentSessionServices['settingsManager'],
    authStorage: {} as AgentSessionServices['authStorage'],
    modelRegistry: {} as AgentSessionServices['modelRegistry'],
    diagnostics: [],
    resourceLoader: {
      getExtensions() {
        return {
          errors: [],
          runtime: {} as never,
          extensions: [
            {
              path: '/repo/.pi/extensions/demo.ts',
              resolvedPath: '/repo/.pi/extensions/demo.ts',
              sourceInfo: {
                path: '/repo/.pi/extensions/demo.ts',
                source: 'project',
                scope: 'project',
                origin: 'top-level',
              },
              handlers: new Map(),
              tools: new Map([['catalog_tool', {} as never]]),
              messageRenderers: new Map(),
              commands: new Map([['/catalog', {} as never]]),
              flags: new Map([['catalog-flag', {} as never]]),
              shortcuts: new Map(),
            },
          ],
        };
      },
      getSkills() {
        return {
          diagnostics: [],
          skills: [
            {
              name: 'catalog-skill',
              description: 'Inspect the control-plane catalog.',
              filePath: '/repo/.agents/skills/catalog/SKILL.md',
              baseDir: '/repo/.agents/skills/catalog',
              sourceInfo: {
                path: '/repo/.agents/skills/catalog/SKILL.md',
                source: 'project',
                scope: 'project',
                origin: 'top-level',
              },
              disableModelInvocation: false,
            },
          ],
        };
      },
      getPrompts() {
        return {
          diagnostics: [],
          prompts: [
            {
              name: 'review',
              description: 'Review the current changes.',
              argumentHint: '<scope>',
              content: 'Review $1',
              filePath: '/repo/.pi/prompts/review.md',
              sourceInfo: {
                path: '/repo/.pi/prompts/review.md',
                source: 'project',
                scope: 'project',
                origin: 'top-level',
              },
            },
          ],
        };
      },
      getThemes() {
        return { diagnostics: [], themes: [] };
      },
      getAgentsFiles() {
        return {
          agentsFiles: [
            {
              path: '/repo/AGENTS.md',
              content: 'Operator instructions for the project.',
            },
          ],
        };
      },
      getSystemPrompt() {
        return undefined;
      },
      getAppendSystemPrompt() {
        return [];
      },
      extendResources() {},
      async reload() {},
    },
  } as AgentSessionServices);

  assert.equal(snapshot.cwd, '/repo');
  assert.equal(snapshot.extensions.length, 1);
  assert.equal(snapshot.extensions[0]?.toolNames[0], 'catalog_tool');
  assert.equal(snapshot.skills.length, 1);
  assert.equal(snapshot.promptTemplates[0]?.argumentHint, '<scope>');
  assert.equal(snapshot.packages[0]?.resourceCounts.extensions, 1);
  assert.equal(snapshot.packages[0]?.resourceCounts.skills, 1);
  assert.equal(snapshot.contextFiles[0]?.path, '/repo/AGENTS.md');
});

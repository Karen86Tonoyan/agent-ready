/**
 * Internal tests for scanner module
 */

import { describe, it } from 'node:test';
import * as assert from 'node:assert';
import { internal } from '../src/scanner.js';
import type { CheckConfig, ScanContext } from '../src/types.js';

const { getTemplateForCheck, calculatePriority, filterChecksByProjectType } = internal;

describe('Scanner internal functions', () => {
  describe('getTemplateForCheck', () => {
    it('should return correct template for known check IDs', () => {
      const checks: [string, string][] = [
        ['docs.agents_md', 'AGENTS.md'],
        ['docs.contributing', 'CONTRIBUTING.md'],
        ['env.dotenv_example', '.env.example'],
        ['security.gitignore', '.gitignore'],
        ['build.github_workflow', '.github/workflows/ci.yml'],
        ['env.devcontainer', '.devcontainer/devcontainer.json'],
        ['security.codeowners', '.github/CODEOWNERS'],
        ['task_discovery.issue_templates', '.github/ISSUE_TEMPLATE/bug_report.md'],
        ['task_discovery.pr_template', '.github/PULL_REQUEST_TEMPLATE.md'],
        ['env.docker_compose', 'docker-compose.yml'],
        ['agent_config.agents_md', 'AGENTS.md'],
        ['agent_config.claude_settings', '.claude/settings.json'],
        ['agent_config.cursorrules', '.cursorrules'],
        ['agent_config.copilot_config', '.github/copilot-instructions.md'],
      ];

      for (const [id, expected] of checks) {
        assert.strictEqual(
          getTemplateForCheck({ id } as CheckConfig),
          expected,
          `Check ID ${id} should map to ${expected}`
        );
      }
    });

    it('should return undefined for unknown check IDs', () => {
      assert.strictEqual(getTemplateForCheck({ id: 'unknown.check' } as CheckConfig), undefined);
    });
  });

  describe('calculatePriority', () => {
    it('should return critical for L1 required checks', () => {
      assert.strictEqual(
        calculatePriority({ level: 'L1', required: true } as CheckConfig),
        'critical'
      );
    });

    it('should return high for other required checks', () => {
      assert.strictEqual(
        calculatePriority({ level: 'L2', required: true } as CheckConfig),
        'high'
      );
      assert.strictEqual(
        calculatePriority({ level: 'L3', required: true } as CheckConfig),
        'high'
      );
    });

    it('should return medium for L1 or L2 non-required checks', () => {
      assert.strictEqual(
        calculatePriority({ level: 'L1', required: false } as CheckConfig),
        'medium'
      );
      assert.strictEqual(
        calculatePriority({ level: 'L2', required: false } as CheckConfig),
        'medium'
      );
    });

    it('should return low for other non-required checks', () => {
      assert.strictEqual(
        calculatePriority({ level: 'L3', required: false } as CheckConfig),
        'low'
      );
      assert.strictEqual(
        calculatePriority({ level: 'L4', required: false } as CheckConfig),
        'low'
      );
      assert.strictEqual(
        calculatePriority({ level: 'L5', required: false } as CheckConfig),
        'low'
      );
    });
  });

  describe('filterChecksByProjectType', () => {
    const mockChecks: CheckConfig[] = [
      { id: 'check1', applicableTo: ['cli'] } as any,
      { id: 'check2', applicableTo: ['web-service'] } as any,
      { id: 'check3', applicableTo: [] } as any,
      { id: 'check4' } as any,
    ];

    it('should filter checks by project type', () => {
      const context = { project_type: { type: 'cli' } } as ScanContext;
      const filtered = filterChecksByProjectType(mockChecks, context);

      assert.strictEqual(filtered.length, 3);
      assert.ok(filtered.find(c => c.id === 'check1'));
      assert.ok(filtered.find(c => c.id === 'check3'));
      assert.ok(filtered.find(c => c.id === 'check4'));
      assert.ok(!filtered.find(c => c.id === 'check2'));
    });

    it('should return all checks if they all apply', () => {
      const context = { project_type: { type: 'web-service' } } as ScanContext;
      const filtered = filterChecksByProjectType(mockChecks, context);

      assert.strictEqual(filtered.length, 3);
      assert.ok(filtered.find(c => c.id === 'check2'));
    });
  });
});

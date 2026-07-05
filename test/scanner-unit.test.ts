import { describe, it } from 'node:test';
import * as assert from 'node:assert';
import { internal } from '../src/scanner.js';
import type { CheckConfig, ScanContext, ProjectType } from '../src/types.js';

const { filterChecksByProjectType } = internal;

describe('Scanner internal functions', () => {
  describe('filterChecksByProjectType', () => {
    const mockContext = (type: ProjectType): ScanContext => ({
      root_path: '.',
      repo_name: 'test-repo',
      commit_sha: '123',
      file_cache: new Map(),
      glob_cache: new Map(),
      is_monorepo: false,
      monorepo_apps: [],
      project_type: {
        type,
        confidence: 'high',
        indicators: []
      }
    });

    const mockCheck = (id: string, applicableTo?: ProjectType[]): CheckConfig => ({
      id,
      name: id,
      description: id,
      pillar: 'docs',
      level: 'L1',
      required: false,
      type: 'file_exists',
      path: 'README.md',
      applicableTo
    });

    it('should include checks with no applicableTo specified', () => {
      const checks = [mockCheck('c1')];
      const context = mockContext('cli');
      const result = filterChecksByProjectType(checks, context);
      assert.strictEqual(result.length, 1);
      assert.strictEqual(result[0].id, 'c1');
    });

    it('should include checks with empty applicableTo array', () => {
      const checks = [mockCheck('c1', [])];
      const context = mockContext('web-service');
      const result = filterChecksByProjectType(checks, context);
      assert.strictEqual(result.length, 1);
      assert.strictEqual(result[0].id, 'c1');
    });

    it('should include checks matching current project type', () => {
      const checks = [mockCheck('c1', ['cli', 'library'])];
      const context = mockContext('cli');
      const result = filterChecksByProjectType(checks, context);
      assert.strictEqual(result.length, 1);
      assert.strictEqual(result[0].id, 'c1');
    });

    it('should exclude checks not matching current project type', () => {
      const checks = [mockCheck('c1', ['web-service'])];
      const context = mockContext('cli');
      const result = filterChecksByProjectType(checks, context);
      assert.strictEqual(result.length, 0);
    });

    it('should correctly filter a mixed list of checks', () => {
      const checks = [
        mockCheck('universal'),
        mockCheck('cli-only', ['cli']),
        mockCheck('web-only', ['web-service']),
        mockCheck('cli-lib', ['cli', 'library'])
      ];

      const cliContext = mockContext('cli');
      const cliResult = filterChecksByProjectType(checks, cliContext);
      assert.strictEqual(cliResult.length, 3);
      assert.ok(cliResult.find(c => c.id === 'universal'));
      assert.ok(cliResult.find(c => c.id === 'cli-only'));
      assert.ok(cliResult.find(c => c.id === 'cli-lib'));

      const webContext = mockContext('web-service');
      const webResult = filterChecksByProjectType(checks, webContext);
      assert.strictEqual(webResult.length, 2);
      assert.ok(webResult.find(c => c.id === 'universal'));
      assert.ok(webResult.find(c => c.id === 'web-only'));
    });
  });
});

/**
 * Tests for scan context building
 */

import { describe, it, mock } from 'node:test';
import * as assert from 'node:assert';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildScanContext, internal } from '../src/engine/context.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FIXTURES_DIR = path.join(__dirname, 'fixtures');

describe('context building', () => {
  describe('loadPackageJson', () => {
    it('should load valid package.json', async () => {
      const rootPath = path.join(FIXTURES_DIR, 'standard-repo');
      const pkg = await internal.loadPackageJson(rootPath);
      assert.ok(pkg);
      assert.strictEqual(pkg?.name, 'standard-test-repo');
    });

    it('should return undefined for missing package.json', async () => {
      const rootPath = path.join(FIXTURES_DIR, 'empty-repo');
      const pkg = await internal.loadPackageJson(rootPath);
      assert.strictEqual(pkg, undefined);
    });

    it('should return undefined for invalid JSON', async () => {
      // Mock readFile to return invalid JSON
      const readFileMock = mock.method(internal, 'readFile', async () => '{ invalid json }');

      const rootPath = '/fake/path';
      const pkg = await internal.loadPackageJson(rootPath);
      assert.strictEqual(pkg, undefined);

      readFileMock.mock.restore();
    });
  });

  describe('detectMonorepo', () => {
    it('should detect non-monorepo', async () => {
      const rootPath = path.join(FIXTURES_DIR, 'minimal-repo');
      const result = await internal.detectMonorepo(rootPath);
      assert.strictEqual(result.isMonorepo, false);
      assert.strictEqual(result.apps.length, 0);
    });

    it('should detect monorepo from workspaces', async () => {
      const rootPath = path.join(FIXTURES_DIR, 'monorepo');
      const pkg = { workspaces: ['packages/*'] };
      const result = await internal.detectMonorepo(rootPath, pkg);
      assert.strictEqual(result.isMonorepo, true);
      assert.ok(result.apps.length >= 2);
      assert.ok(result.apps.includes('packages/app-a'));
      assert.ok(result.apps.includes('packages/app-b'));
    });

    it('should detect monorepo from markers (lerna)', async () => {
      const rootPath = '/fake/monorepo';

      const fileExistsMock = mock.method(internal, 'fileExists', async (p: string) => {
        return p.endsWith('lerna.json');
      });
      const directoryExistsMock = mock.method(internal, 'directoryExists', async (p: string) => {
        return p.endsWith('packages');
      });
      const findFilesMock = mock.method(internal, 'findFiles', async () => {
        return ['/fake/monorepo/packages/app1/package.json'];
      });

      const result = await internal.detectMonorepo(rootPath);

      assert.strictEqual(result.isMonorepo, true);
      assert.strictEqual(result.apps.length, 1);
      assert.strictEqual(result.apps[0], 'packages/app1');

      fileExistsMock.mock.restore();
      directoryExistsMock.mock.restore();
      findFilesMock.mock.restore();
    });

    it('should detect monorepo from folder structure', async () => {
      const rootPath = '/fake/monorepo';

      const fileExistsMock = mock.method(internal, 'fileExists', async () => false);
      const findFilesMock = mock.method(internal, 'findFiles', async (pattern: string) => {
        if (pattern === 'packages/*/package.json') {
          return [
            '/fake/monorepo/packages/app1/package.json',
            '/fake/monorepo/packages/app2/package.json'
          ];
        }
        return [];
      });

      const result = await internal.detectMonorepo(rootPath);

      assert.strictEqual(result.isMonorepo, true);
      assert.strictEqual(result.apps.length, 2);
      assert.ok(result.apps.includes('packages/app1'));
      assert.ok(result.apps.includes('packages/app2'));

      fileExistsMock.mock.restore();
      findFilesMock.mock.restore();
    });
  });

  describe('buildScanContext', () => {
    it('should build full context with mocks', async () => {
      const rootPath = '/test/repo';

      const getRepoNameMock = mock.method(internal, 'getRepoName', () => 'test-repo');
      const getCommitShaMock = mock.method(internal, 'getCommitSha', () => 'abc123');
      const loadPackageJsonMock = mock.method(internal, 'loadPackageJson', async () => ({ name: 'test-repo' }));
      const detectMonorepoMock = mock.method(internal, 'detectMonorepo', async () => ({ isMonorepo: false, apps: [] }));
      const detectProjectTypeMock = mock.method(internal, 'detectProjectType', async () => ({
        type: 'library',
        confidence: 'high',
        indicators: []
      }));

      const context = await buildScanContext(rootPath);

      assert.strictEqual(context.root_path, rootPath);
      assert.strictEqual(context.repo_name, 'test-repo');
      assert.strictEqual(context.commit_sha, 'abc123');
      assert.strictEqual(context.package_json?.name, 'test-repo');
      assert.strictEqual(context.is_monorepo, false);
      assert.strictEqual(context.project_type.type, 'library');

      assert.ok(context.file_cache instanceof Map);
      assert.ok(context.glob_cache instanceof Map);

      getRepoNameMock.mock.restore();
      getCommitShaMock.mock.restore();
      loadPackageJsonMock.mock.restore();
      detectMonorepoMock.mock.restore();
      detectProjectTypeMock.mock.restore();
    });
  });
});

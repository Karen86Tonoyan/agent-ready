/**
 * Tests for scan context and monorepo detection
 */

import { describe, it, mock } from 'node:test';
import * as assert from 'node:assert';
import * as path from 'node:path';

import { internal as contextInternal } from '../src/engine/context.js';
import { internal as fsInternal } from '../src/utils/fs.js';
import type { PackageJson } from '../src/types.js';

describe('detectMonorepo', () => {
  const rootPath = '/test/root';

  it('should detect yarn/npm workspaces (array format)', async () => {
    const packageJson: PackageJson = {
      name: 'test-root',
      version: '1.0.0',
      workspaces: ['packages/*'],
    };

    const findFilesMock = mock.method(fsInternal, 'findFiles', async (pattern: string) => {
      if (pattern === 'packages/*') {
        return [
          path.join(rootPath, 'packages/app1/package.json'),
          path.join(rootPath, 'packages/app2/package.json'),
        ];
      }
      return [];
    });

    const result = await contextInternal.detectMonorepo(rootPath, packageJson);

    assert.strictEqual(result.isMonorepo, true);
    assert.deepStrictEqual(result.apps.sort(), ['packages/app1', 'packages/app2'].sort());
    assert.strictEqual(findFilesMock.mock.callCount(), 1);
    findFilesMock.mock.restore();
  });

  it('should detect yarn/npm workspaces (object format)', async () => {
    const packageJson: PackageJson = {
      name: 'test-root',
      version: '1.0.0',
      workspaces: {
        packages: ['apps/*'],
      },
    };

    const findFilesMock = mock.method(fsInternal, 'findFiles', async (pattern: string) => {
      if (pattern === 'apps/*') {
        return [path.join(rootPath, 'apps/web/package.json')];
      }
      return [];
    });

    const result = await contextInternal.detectMonorepo(rootPath, packageJson);

    assert.strictEqual(result.isMonorepo, true);
    assert.deepStrictEqual(result.apps, ['apps/web']);
    findFilesMock.mock.restore();
  });

  it('should detect monorepo via markers (e.g., lerna.json)', async () => {
    const packageJson: PackageJson = { name: 'test-root', version: '1.0.0' };

    const fileExistsMock = mock.method(fsInternal, 'fileExists', async (filePath: string) => {
      return filePath === path.join(rootPath, 'lerna.json');
    });

    const directoryExistsMock = mock.method(fsInternal, 'directoryExists', async (dirPath: string) => {
      return dirPath === path.join(rootPath, 'packages');
    });

    const findFilesMock = mock.method(fsInternal, 'findFiles', async (pattern: string) => {
      if (pattern === 'packages/*/package.json') {
        return [path.join(rootPath, 'packages/pkg-a/package.json')];
      }
      return [];
    });

    const result = await contextInternal.detectMonorepo(rootPath, packageJson);

    assert.strictEqual(result.isMonorepo, true);
    assert.deepStrictEqual(result.apps, ['packages/pkg-a']);

    fileExistsMock.mock.restore();
    directoryExistsMock.mock.restore();
    findFilesMock.mock.restore();
  });

  it('should detect monorepo via multiple package.json in apps/ or packages/', async () => {
    const packageJson: PackageJson = { name: 'test-root', version: '1.0.0' };

    // No workspaces, no markers
    const fileExistsMock = mock.method(fsInternal, 'fileExists', async () => false);
    const directoryExistsMock = mock.method(fsInternal, 'directoryExists', async () => false);

    const findFilesMock = mock.method(fsInternal, 'findFiles', async (pattern: string) => {
      if (pattern === 'packages/*/package.json') {
        return [
          path.join(rootPath, 'packages/a/package.json'),
          path.join(rootPath, 'packages/b/package.json'),
        ];
      }
      return [];
    });

    const result = await contextInternal.detectMonorepo(rootPath, packageJson);

    assert.strictEqual(result.isMonorepo, true);
    assert.deepStrictEqual(result.apps.sort(), ['packages/a', 'packages/b'].sort());

    fileExistsMock.mock.restore();
    directoryExistsMock.mock.restore();
    findFilesMock.mock.restore();
  });

  it('should return false for non-monorepo project', async () => {
    const packageJson: PackageJson = { name: 'test-root', version: '1.0.0' };

    mock.method(fsInternal, 'fileExists', async () => false);
    mock.method(fsInternal, 'directoryExists', async () => false);
    mock.method(fsInternal, 'findFiles', async () => []);

    const result = await contextInternal.detectMonorepo(rootPath, packageJson);

    assert.strictEqual(result.isMonorepo, false);
    assert.strictEqual(result.apps.length, 0);

    mock.restoreAll();
  });
});

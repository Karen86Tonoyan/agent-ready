/**
 * Tests for init command internals
 */

import { describe, it, mock } from 'node:test';
import * as assert from 'node:assert';
import * as path from 'node:path';
import { internal as initInternal } from '../src/commands/init.js';
import { internal as fsInternal } from '../src/utils/fs.js';

describe('init command internals', () => {
  describe('getProjectContext', () => {
    it('should get project name from package.json', async () => {
      const rootPath = '/test/project';
      const packageJsonContent = JSON.stringify({ name: 'test-project' });

      const readFileMock = mock.method(fsInternal, 'readFile', async (p: string) => {
        if (p === path.join(rootPath, 'package.json')) {
          return packageJsonContent;
        }
        return null;
      });

      const context = await initInternal.getProjectContext(rootPath);

      assert.strictEqual(context.projectName, 'test-project');
      assert.strictEqual(context.repoName, 'project');
      assert.strictEqual(context.year, new Date().getFullYear().toString());

      readFileMock.mock.restore();
    });

    it('should fallback to directory name if package.json has no name', async () => {
      const rootPath = '/test/project';
      const packageJsonContent = JSON.stringify({});

      const readFileMock = mock.method(fsInternal, 'readFile', async () => packageJsonContent);

      const context = await initInternal.getProjectContext(rootPath);

      assert.strictEqual(context.projectName, 'project');
      readFileMock.mock.restore();
    });

    it('should fallback to directory name if package.json is invalid', async () => {
      const rootPath = '/test/project';
      const packageJsonContent = '{ invalid json }';

      const readFileMock = mock.method(fsInternal, 'readFile', async () => packageJsonContent);

      const context = await initInternal.getProjectContext(rootPath);

      assert.strictEqual(context.projectName, 'project');
      readFileMock.mock.restore();
    });

    it('should fallback to directory name if package.json does not exist', async () => {
      const rootPath = '/test/project';

      const readFileMock = mock.method(fsInternal, 'readFile', async () => null);

      const context = await initInternal.getProjectContext(rootPath);

      assert.strictEqual(context.projectName, 'project');
      readFileMock.mock.restore();
    });
  });

  describe('substituteVariables', () => {
    it('should replace all variables in content', () => {
      const content = 'Project: {{PROJECT_NAME}}, Repo: {{REPO_NAME}}, Year: {{YEAR}}';
      const context = {
        projectName: 'My Project',
        repoName: 'my-repo',
        year: '2024'
      };

      const result = initInternal.substituteVariables(content, context);

      assert.strictEqual(result, 'Project: My Project, Repo: my-repo, Year: 2024');
    });

    it('should replace multiple occurrences', () => {
      const content = '{{PROJECT_NAME}} is {{PROJECT_NAME}}';
      const context = {
        projectName: 'Test',
        repoName: 'test',
        year: '2024'
      };

      const result = initInternal.substituteVariables(content, context);

      assert.strictEqual(result, 'Test is Test');
    });
  });

  describe('isValidLevel', () => {
    it('should return true for valid levels', () => {
      assert.strictEqual(initInternal.isValidLevel('L1'), true);
      assert.strictEqual(initInternal.isValidLevel('L2'), true);
      assert.strictEqual(initInternal.isValidLevel('L3'), true);
      assert.strictEqual(initInternal.isValidLevel('L4'), true);
      assert.strictEqual(initInternal.isValidLevel('L5'), true);
    });

    it('should return false for invalid levels', () => {
      assert.strictEqual(initInternal.isValidLevel('L0'), false);
      assert.strictEqual(initInternal.isValidLevel('L6'), false);
      assert.strictEqual(initInternal.isValidLevel('l1'), false);
      assert.strictEqual(initInternal.isValidLevel('Level1'), false);
    });
  });

  describe('levelValue', () => {
    it('should return correct numeric value', () => {
      assert.strictEqual(initInternal.levelValue('L1'), 1);
      assert.strictEqual(initInternal.levelValue('L2'), 2);
      assert.strictEqual(initInternal.levelValue('L3'), 3);
      assert.strictEqual(initInternal.levelValue('L4'), 4);
      assert.strictEqual(initInternal.levelValue('L5'), 5);
    });
  });
});

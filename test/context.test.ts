/**
 * Tests for scan context utilities
 */

import { describe, it, mock } from 'node:test';
import * as assert from 'node:assert';
import { internal as contextInternal } from '../src/engine/context.js';
import { internal as fsInternal } from '../src/utils/fs.js';

describe('context utilities', () => {
  describe('loadPackageJson', () => {
    it('should load and parse valid package.json', async () => {
      const mockPackageJson = {
        name: 'test-repo',
        version: '1.0.0'
      };

      const readFileMock = mock.method(fsInternal, 'readFile', async () => JSON.stringify(mockPackageJson));

      const result = await contextInternal.loadPackageJson('/mock/path');

      assert.deepStrictEqual(result, mockPackageJson);
      assert.strictEqual(readFileMock.mock.callCount(), 1);

      readFileMock.mock.restore();
    });

    it('should return undefined if package.json does not exist', async () => {
      const readFileMock = mock.method(fsInternal, 'readFile', async () => null);

      const result = await contextInternal.loadPackageJson('/mock/path');

      assert.strictEqual(result, undefined);
      assert.strictEqual(readFileMock.mock.callCount(), 1);

      readFileMock.mock.restore();
    });

    it('should return undefined if package.json is invalid JSON', async () => {
      const readFileMock = mock.method(fsInternal, 'readFile', async () => 'invalid json');

      const result = await contextInternal.loadPackageJson('/mock/path');

      assert.strictEqual(result, undefined);
      assert.strictEqual(readFileMock.mock.callCount(), 1);

      readFileMock.mock.restore();
    });
  });
});

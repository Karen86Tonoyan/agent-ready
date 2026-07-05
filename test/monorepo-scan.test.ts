/**
 * Tests for monorepo scanning functionality
 */

import { describe, it, mock } from 'node:test';
import * as assert from 'node:assert';
import { internal } from '../src/scanner.js';
import type { ScanOptions, ScanContext, CheckResult } from '../src/types.js';

describe('scanMonorepoApps', () => {
  const mockOptions: ScanOptions = {
    path: '/mock/repo',
    profile: 'factory_compat',
    output: 'json',
    verbose: false,
  };

  const mockChecks = [
    {
      id: 'test.check',
      name: 'Test Check',
      type: 'file_exists' as const,
      pillar: 'docs' as const,
      level: 'L1' as const,
      required: true,
      path: 'README.md',
    },
  ];

  it('should successfully scan multiple monorepo apps', async () => {
    const appPaths = ['packages/app-a', 'packages/app-b'];

    // Mock buildScanContext to return a basic context
    const buildScanContextMock = mock.method(internal, 'buildScanContext', async (fullPath: string) => {
      return {
        root_path: fullPath,
        repo_name: fullPath.split('/').pop() || 'app',
        project_type: { type: 'lib', confidence: 1 },
      } as unknown as ScanContext;
    });

    // Mock executeChecks to return successful results
    const executeChecksMock = mock.method(internal, 'executeChecks', async () => {
      return [
        {
          check_id: 'test.check',
          passed: true,
          pillar: 'docs',
          level: 'L1',
          message: 'Passed',
        } as CheckResult,
      ];
    });

    try {
      const results = await internal.scanMonorepoApps(appPaths, mockOptions, mockChecks);

      assert.strictEqual(results.length, 2);
      assert.strictEqual(results[0].name, 'app-a');
      assert.strictEqual(results[0].checks_passed, 1);
      assert.strictEqual(results[1].name, 'app-b');
      assert.strictEqual(results[1].checks_passed, 1);

      assert.strictEqual(buildScanContextMock.mock.callCount(), 2);
      assert.strictEqual(executeChecksMock.mock.callCount(), 2);
    } finally {
      buildScanContextMock.mock.restore();
      executeChecksMock.mock.restore();
    }
  });

  it('should handle errors in individual app scans', async () => {
    const appPaths = ['packages/app-ok', 'packages/app-fail'];

    // Mock buildScanContext to throw for one app
    const buildScanContextMock = mock.method(internal, 'buildScanContext', async (fullPath: string) => {
      if (fullPath.includes('app-fail')) {
        throw new Error('Scan failed for app-fail');
      }
      return {
        root_path: fullPath,
        repo_name: 'app-ok',
        project_type: { type: 'lib', confidence: 1 },
      } as unknown as ScanContext;
    });

    const executeChecksMock = mock.method(internal, 'executeChecks', async () => {
      return [{ passed: true } as any];
    });

    try {
      const results = await internal.scanMonorepoApps(appPaths, mockOptions, mockChecks);

      assert.strictEqual(results.length, 2);

      const okApp = results.find(a => a.name === 'app-ok');
      const failApp = results.find(a => a.name === 'app-fail');

      assert.ok(okApp);
      assert.strictEqual(okApp?.checks_passed, 1);
      assert.strictEqual(okApp?.error, undefined);

      assert.ok(failApp);
      assert.strictEqual(failApp?.checks_passed, 0);
      assert.strictEqual(failApp?.error, 'Scan failed for app-fail');
    } finally {
      buildScanContextMock.mock.restore();
      executeChecksMock.mock.restore();
    }
  });
});

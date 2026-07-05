/**
 * Tests for git-freshness check
 */

import { describe, it, mock } from 'node:test';
import * as assert from 'node:assert';
import { executeGitFreshness, type GitFreshnessCheck } from '../src/checks/git-freshness.js';
import type { ScanContext } from '../src/types.js';
import { internal as execInternal } from '../src/utils/exec.js';
import { internal as fsInternal } from '../src/utils/fs.js';

function createContext(): ScanContext {
  return {
    root_path: '/repo',
    repo_name: 'test-repo',
    commit_sha: 'test123',
    file_cache: new Map(),
    glob_cache: new Map(),
    is_monorepo: false,
    monorepo_apps: [],
    project_type: { type: 'unknown', confidence: 0, reason: 'test' }
  };
}

describe('git_freshness check', () => {
  const check: GitFreshnessCheck = {
    id: 'docs.freshness',
    name: 'Git Freshness',
    description: 'Check if file is fresh',
    type: 'git_freshness',
    pillar: 'docs',
    level: 'L2',
    required: false,
    path: 'README.md',
    max_days: 30,
  };

  it('should fail when file does not exist', async () => {
    const context = createContext();

    const fileExistsMock = mock.method(fsInternal, 'fileExists', async () => false);

    try {
      const result = await executeGitFreshness(check, context);

      assert.strictEqual(result.passed, false);
      assert.match(result.message, /File not found/);
      assert.strictEqual(fileExistsMock.mock.callCount(), 1);
    } finally {
      fileExistsMock.mock.restore();
    }
  });

  it('should fail when file is not tracked by git', async () => {
    const context = createContext();

    const fileExistsMock = mock.method(fsInternal, 'fileExists', async () => true);
    const gitExecMock = mock.method(execInternal, 'gitExec', () => ({
      success: false,
      stdout: '',
    }));

    try {
      const result = await executeGitFreshness(check, context);

      assert.strictEqual(result.passed, false);
      assert.match(result.message, /not tracked by git/);
    } finally {
      fileExistsMock.mock.restore();
      gitExecMock.mock.restore();
    }
  });

  it('should pass when file was modified recently', async () => {
    const context = createContext();
    const now = new Date();
    const fiveDaysAgo = new Date(now);
    fiveDaysAgo.setDate(now.getDate() - 5);

    const fileExistsMock = mock.method(fsInternal, 'fileExists', async () => true);
    const gitExecMock = mock.method(execInternal, 'gitExec', () => ({
      success: true,
      stdout: fiveDaysAgo.toISOString(),
    }));

    try {
      const result = await executeGitFreshness(check, context);

      assert.strictEqual(result.passed, true);
      assert.match(result.message, /modified 5 days ago/);
      assert.deepStrictEqual(result.matched_files, ['README.md']);
    } finally {
      fileExistsMock.mock.restore();
      gitExecMock.mock.restore();
    }
  });

  it('should fail when file was modified long ago', async () => {
    const context = createContext();
    const now = new Date();
    const fortyDaysAgo = new Date(now);
    fortyDaysAgo.setDate(now.getDate() - 40);

    const fileExistsMock = mock.method(fsInternal, 'fileExists', async () => true);
    const gitExecMock = mock.method(execInternal, 'gitExec', () => ({
      success: true,
      stdout: fortyDaysAgo.toISOString(),
    }));

    try {
      const result = await executeGitFreshness(check, context);

      assert.strictEqual(result.passed, false);
      assert.match(result.message, /last modified 40 days ago/);
    } finally {
      fileExistsMock.mock.restore();
      gitExecMock.mock.restore();
    }
  });

  it('should handle invalid date from git', async () => {
    const context = createContext();

    const fileExistsMock = mock.method(fsInternal, 'fileExists', async () => true);
    const gitExecMock = mock.method(execInternal, 'gitExec', () => ({
      success: true,
      stdout: 'not-a-date',
    }));

    try {
      const result = await executeGitFreshness(check, context);

      assert.strictEqual(result.passed, false);
      assert.match(result.message, /not tracked by git or has no commit history/);
    } finally {
      fileExistsMock.mock.restore();
      gitExecMock.mock.restore();
    }
  });
});

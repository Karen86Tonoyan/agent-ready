/**
 * Tests for git utility module
 */

import { describe, it, mock } from 'node:test';
import * as assert from 'node:assert';
import * as path from 'node:path';
import { internal as git } from '../src/utils/git.js';
import { internal as fs } from '../src/utils/fs.js';
import { internal as exec } from '../src/utils/exec.js';

describe('git utilities', () => {
  describe('isGitRepo', () => {
    it('should return true if .git directory exists', async () => {
      const repoPath = '/fake/repo';
      const fileExistsMock = mock.method(fs, 'fileExists', async (p: string) => {
        return p === path.join(repoPath, '.git');
      });

      const result = await git.isGitRepo(repoPath);
      assert.strictEqual(result, true);
      assert.strictEqual(fileExistsMock.mock.callCount(), 1);

      fileExistsMock.mock.restore();
    });

    it('should return false if .git directory does not exist', async () => {
      const repoPath = '/fake/repo';
      const fileExistsMock = mock.method(fs, 'fileExists', async () => false);

      const result = await git.isGitRepo(repoPath);
      assert.strictEqual(result, false);

      fileExistsMock.mock.restore();
    });
  });

  describe('getCommitSha', () => {
    it('should return commit SHA on success', () => {
      const repoPath = '/fake/repo';
      const sha = 'abcdef1234567890';
      const gitExecMock = mock.method(exec, 'gitExec', () => ({
        success: true,
        stdout: sha
      }));

      const result = git.getCommitSha(repoPath);
      assert.strictEqual(result, sha);
      assert.deepStrictEqual(gitExecMock.mock.calls[0].arguments[0], ['rev-parse', 'HEAD']);

      gitExecMock.mock.restore();
    });

    it('should return "unknown" on failure', () => {
      const repoPath = '/fake/repo';
      const gitExecMock = mock.method(exec, 'gitExec', () => ({
        success: false,
        stdout: ''
      }));

      const result = git.getCommitSha(repoPath);
      assert.strictEqual(result, 'unknown');

      gitExecMock.mock.restore();
    });
  });

  describe('getShortCommitSha', () => {
    it('should return 7-character SHA', () => {
      const repoPath = '/fake/repo';
      const sha = 'abcdef1234567890';
      const gitExecMock = mock.method(exec, 'gitExec', () => ({
        success: true,
        stdout: sha
      }));

      const result = git.getShortCommitSha(repoPath);
      assert.strictEqual(result, 'abcdef1');

      gitExecMock.mock.restore();
    });

    it('should return "unknown" if SHA is unknown', () => {
      const repoPath = '/fake/repo';
      const gitExecMock = mock.method(exec, 'gitExec', () => ({
        success: false,
        stdout: ''
      }));

      const result = git.getShortCommitSha(repoPath);
      assert.strictEqual(result, 'unknown');

      gitExecMock.mock.restore();
    });
  });

  describe('getRepoName', () => {
    it('should parse repository name from HTTPS remote URL', () => {
      const repoPath = '/fake/repo';
      const gitExecMock = mock.method(exec, 'gitExec', () => ({
        success: true,
        stdout: 'https://github.com/owner/my-repo.git'
      }));

      const result = git.getRepoName(repoPath);
      assert.strictEqual(result, 'owner/my-repo');

      gitExecMock.mock.restore();
    });

    it('should parse repository name from SSH remote URL', () => {
      const repoPath = '/fake/repo';
      const gitExecMock = mock.method(exec, 'gitExec', () => ({
        success: true,
        stdout: 'git@github.com:owner/my-repo.git'
      }));

      const result = git.getRepoName(repoPath);
      assert.strictEqual(result, 'owner/my-repo');

      gitExecMock.mock.restore();
    });

    it('should fallback to folder name if git command fails', () => {
      const repoPath = '/fake/my-project';
      const gitExecMock = mock.method(exec, 'gitExec', () => ({
        success: false,
        stdout: ''
      }));

      const result = git.getRepoName(repoPath);
      assert.strictEqual(result, 'my-project');

      gitExecMock.mock.restore();
    });
  });

  describe('getCurrentBranch', () => {
    it('should return branch name on success', () => {
      const repoPath = '/fake/repo';
      const branch = 'main';
      const gitExecMock = mock.method(exec, 'gitExec', () => ({
        success: true,
        stdout: branch
      }));

      const result = git.getCurrentBranch(repoPath);
      assert.strictEqual(result, branch);

      gitExecMock.mock.restore();
    });

    it('should return "unknown" on failure', () => {
      const repoPath = '/fake/repo';
      const gitExecMock = mock.method(exec, 'gitExec', () => ({
        success: false,
        stdout: ''
      }));

      const result = git.getCurrentBranch(repoPath);
      assert.strictEqual(result, 'unknown');

      gitExecMock.mock.restore();
    });
  });

  describe('hasUncommittedChanges', () => {
    it('should return true if there are changes', () => {
      const repoPath = '/fake/repo';
      const gitExecMock = mock.method(exec, 'gitExec', () => ({
        success: true,
        stdout: 'M src/index.ts\n?? new-file.ts'
      }));

      const result = git.hasUncommittedChanges(repoPath);
      assert.strictEqual(result, true);

      gitExecMock.mock.restore();
    });

    it('should return false if there are no changes', () => {
      const repoPath = '/fake/repo';
      const gitExecMock = mock.method(exec, 'gitExec', () => ({
        success: true,
        stdout: ''
      }));

      const result = git.hasUncommittedChanges(repoPath);
      assert.strictEqual(result, false);

      gitExecMock.mock.restore();
    });
  });

  describe('getGitIgnorePatterns', () => {
    it('should parse patterns from .gitignore', async () => {
      const repoPath = '/fake/repo';
      const content = 'node_modules/\ndist/\n# comments\n\n*.log';
      const readFileMock = mock.method(fs, 'readFile', async () => content);

      const result = await git.getGitIgnorePatterns(repoPath);
      assert.deepStrictEqual(result, ['node_modules/', 'dist/', '*.log']);

      readFileMock.mock.restore();
    });

    it('should return empty array if .gitignore is missing', async () => {
      const repoPath = '/fake/repo';
      const readFileMock = mock.method(fs, 'readFile', async () => null);

      const result = await git.getGitIgnorePatterns(repoPath);
      assert.deepStrictEqual(result, []);

      readFileMock.mock.restore();
    });
  });
});

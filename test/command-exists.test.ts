import { describe, it, mock } from 'node:test';
import * as assert from 'node:assert';
import { executeCommandExists, internal } from '../src/checks/command-exists.js';
import type { CommandExistsCheck, ScanContext } from '../src/types.js';

function createContext(): ScanContext {
  return {
    root_path: '/tmp/test-repo',
    repo_name: 'test-repo',
    commit_sha: 'test123',
    file_cache: new Map(),
    glob_cache: new Map(),
    is_monorepo: false,
    monorepo_apps: [],
  };
}

describe('executeCommandExists', () => {
  it('should pass when all commands exist', async () => {
    const checkMock = mock.method(internal, 'checkCommandExists', () => true);

    const check: CommandExistsCheck = {
      id: 'test.commands',
      name: 'Commands exist',
      description: 'Test',
      type: 'command_exists',
      pillar: 'vcs',
      level: 'L1',
      required: true,
      commands: ['git', 'gh'],
      require_all: true,
    };

    const result = await executeCommandExists(check, createContext());

    assert.strictEqual(result.passed, true);
    assert.strictEqual(result.details?.found.length, 2);
    assert.strictEqual(result.details?.missing.length, 0);

    checkMock.mock.restore();
  });

  it('should fail when some commands are missing and require_all is true', async () => {
    const checkMock = mock.method(internal, 'checkCommandExists', (command: string) => {
      return command === 'git';
    });

    const check: CommandExistsCheck = {
      id: 'test.commands',
      name: 'Commands exist',
      description: 'Test',
      type: 'command_exists',
      pillar: 'vcs',
      level: 'L1',
      required: true,
      commands: ['git', 'gh'],
      require_all: true,
    };

    const result = await executeCommandExists(check, createContext());

    assert.strictEqual(result.passed, false);
    assert.deepStrictEqual(result.details?.found, ['git']);
    assert.deepStrictEqual(result.details?.missing, ['gh']);

    checkMock.mock.restore();
  });

  it('should pass when some commands are missing but require_all is false', async () => {
    const checkMock = mock.method(internal, 'checkCommandExists', (command: string) => {
      return command === 'git';
    });

    const check: CommandExistsCheck = {
      id: 'test.commands',
      name: 'Commands exist',
      description: 'Test',
      type: 'command_exists',
      pillar: 'vcs',
      level: 'L1',
      required: true,
      commands: ['git', 'gh'],
      require_all: false,
    };

    const result = await executeCommandExists(check, createContext());

    assert.strictEqual(result.passed, true);
    assert.deepStrictEqual(result.details?.found, ['git']);
    assert.deepStrictEqual(result.details?.missing, ['gh']);

    checkMock.mock.restore();
  });

  it('should fail when all commands are missing', async () => {
    const checkMock = mock.method(internal, 'checkCommandExists', () => false);

    const check: CommandExistsCheck = {
      id: 'test.commands',
      name: 'Commands exist',
      description: 'Test',
      type: 'command_exists',
      pillar: 'vcs',
      level: 'L1',
      required: true,
      commands: ['git', 'gh'],
      require_all: false,
    };

    const result = await executeCommandExists(check, createContext());

    assert.strictEqual(result.passed, false);
    assert.strictEqual(result.details?.found.length, 0);
    assert.strictEqual(result.details?.missing.length, 2);

    checkMock.mock.restore();
  });

  it('should default require_all to false', async () => {
    const checkMock = mock.method(internal, 'checkCommandExists', (command: string) => {
      return command === 'git';
    });

    const check: CommandExistsCheck = {
      id: 'test.commands',
      name: 'Commands exist',
      description: 'Test',
      type: 'command_exists',
      pillar: 'vcs',
      level: 'L1',
      required: true,
      commands: ['git', 'gh'],
      // require_all missing
    };

    const result = await executeCommandExists(check, createContext());

    assert.strictEqual(result.passed, true, 'Should pass when at least one exists and require_all defaults to false');

    checkMock.mock.restore();
  });
});

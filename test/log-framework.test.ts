/**
 * Tests for log-framework check implementation
 */

import { describe, it } from 'node:test';
import * as assert from 'node:assert';
import * as path from 'node:path';
import { executeLogFrameworkDetect } from '../src/checks/log-framework.js';
import type { LogFrameworkDetectCheck, ScanContext } from '../src/types.js';

function createContext(rootPath: string): ScanContext {
  const glob_cache = new Map<string, string[]>();
  // Pre-populate glob cache with empty results for patterns used in the check
  // to avoid hitting the real filesystem
  const sourcePatterns = ['**/*.ts', '**/*.js', '**/*.py', '**/*.go', '**/*.java', '**/*.rs'];
  for (const pattern of sourcePatterns) {
    glob_cache.set(`${rootPath}:${pattern}`, []);
  }

  return {
    root_path: rootPath,
    repo_name: 'test-repo',
    commit_sha: 'test123',
    file_cache: new Map(),
    glob_cache,
    is_monorepo: false,
    monorepo_apps: [],
    project_type: {
      type: 'web-service',
      confidence: 'high',
      indicators: [],
    },
  };
}

const baseCheck: LogFrameworkDetectCheck = {
  id: 'test.log_detect',
  name: 'Log framework detected',
  description: 'Test',
  type: 'log_framework_detect',
  pillar: 'observability',
  level: 'L3',
  required: false,
  frameworks: ['winston', 'pino', 'logging', 'logrus', 'slf4j', 'tracing'],
};

describe('executeLogFrameworkDetect', () => {
  it('should detect framework in package.json dependencies', async () => {
    const context = createContext('/app');
    context.package_json = {
      dependencies: { winston: '^3.0.0' },
    };

    const result = await executeLogFrameworkDetect(baseCheck, context);
    assert.strictEqual(result.passed, true);
    assert.ok(result.message.includes('winston'));
    assert.deepStrictEqual(result.matched_files, ['package.json']);
  });

  it('should detect framework in package.json devDependencies', async () => {
    const context = createContext('/app');
    context.package_json = {
      devDependencies: { pino: '^8.0.0' },
    };

    const result = await executeLogFrameworkDetect(baseCheck, context);
    assert.strictEqual(result.passed, true);
    assert.ok(result.message.includes('pino'));
    assert.deepStrictEqual(result.matched_files, ['package.json']);
  });

  it('should detect TypeScript/JavaScript framework in source files', async () => {
    const context = createContext('/app');
    const filePath = path.resolve('/app', 'src/index.ts');
    context.glob_cache.set('/app:**/*.ts', [filePath]);
    context.file_cache.set(filePath, 'import winston from "winston";');

    const result = await executeLogFrameworkDetect(baseCheck, context);
    assert.strictEqual(result.passed, true);
    assert.ok(result.message.includes('winston'));
    assert.deepStrictEqual(result.matched_files, ['src/index.ts']);
  });

  it('should detect Python framework in source files', async () => {
    const context = createContext('/app');
    const filePath = path.resolve('/app', 'main.py');
    context.glob_cache.set('/app:**/*.py', [filePath]);
    context.file_cache.set(filePath, 'import logging');

    const result = await executeLogFrameworkDetect(baseCheck, context);
    assert.strictEqual(result.passed, true);
    assert.ok(result.message.includes('logging'));
    assert.deepStrictEqual(result.matched_files, ['main.py']);
  });

  it('should detect Go framework in source files', async () => {
    const context = createContext('/app');
    const filePath = path.resolve('/app', 'main.go');
    context.glob_cache.set('/app:**/*.go', [filePath]);
    context.file_cache.set(filePath, '"github.com/sirupsen/logrus"');

    const result = await executeLogFrameworkDetect(baseCheck, context);
    assert.strictEqual(result.passed, true);
    assert.ok(result.message.includes('logrus'));
    assert.deepStrictEqual(result.matched_files, ['main.go']);
  });

  it('should detect Java framework in source files', async () => {
    const context = createContext('/app');
    const filePath = path.resolve('/app', 'App.java');
    context.glob_cache.set('/app:**/*.java', [filePath]);
    context.file_cache.set(filePath, 'import org.slf4j.Logger;');

    const result = await executeLogFrameworkDetect(baseCheck, context);
    assert.strictEqual(result.passed, true);
    assert.ok(result.message.includes('slf4j'));
    assert.deepStrictEqual(result.matched_files, ['App.java']);
  });

  it('should detect Rust framework in source files', async () => {
    const context = createContext('/app');
    const filePath = path.resolve('/app', 'main.rs');
    context.glob_cache.set('/app:**/*.rs', [filePath]);
    context.file_cache.set(filePath, 'use tracing::info;');

    const result = await executeLogFrameworkDetect(baseCheck, context);
    assert.strictEqual(result.passed, true);
    assert.ok(result.message.includes('tracing'));
    assert.deepStrictEqual(result.matched_files, ['main.rs']);
  });

  it('should return failed when no framework is detected', async () => {
    const context = createContext('/app');
    // No package.json, no matched files in glob_cache

    const result = await executeLogFrameworkDetect(baseCheck, context);
    assert.strictEqual(result.passed, false);
    assert.ok(result.message.includes('No logging framework detected'));
  });

  it('should prefer package.json detection and exit early', async () => {
    const context = createContext('/app');
    context.package_json = {
      dependencies: { winston: '^3.0.0' },
    };

    // Even if pino is in a source file, winston from package.json should be found first
    const filePath = path.join('/app', 'src/index.ts');
    context.glob_cache.set('/app:**/*.ts', [filePath]);
    context.file_cache.set(filePath, 'import pino from "pino";');

    const result = await executeLogFrameworkDetect(baseCheck, context);
    assert.strictEqual(result.passed, true);
    assert.ok(result.message.includes('winston'));
    assert.ok(!result.message.includes('pino'));
    assert.deepStrictEqual(result.matched_files, ['package.json']);
  });
});

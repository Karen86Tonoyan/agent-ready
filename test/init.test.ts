/**
 * Tests for init command helpers
 */

import { describe, it } from 'node:test';
import * as assert from 'node:assert';
import { internal, type ProjectContext } from '../src/commands/init.js';

const { substituteVariables } = internal;

describe('init command helpers', () => {
  describe('substituteVariables', () => {
    const context: ProjectContext = {
      projectName: 'test-project',
      repoName: 'test-repo',
      year: '2025',
    };

    it('should substitute {{PROJECT_NAME}}', () => {
      const content = 'Project: {{PROJECT_NAME}}';
      const result = substituteVariables(content, context);
      assert.strictEqual(result, 'Project: test-project');
    });

    it('should substitute {{REPO_NAME}}', () => {
      const content = 'Repo: {{REPO_NAME}}';
      const result = substituteVariables(content, context);
      assert.strictEqual(result, 'Repo: test-repo');
    });

    it('should substitute {{YEAR}}', () => {
      const content = 'Copyright {{YEAR}}';
      const result = substituteVariables(content, context);
      assert.strictEqual(result, 'Copyright 2025');
    });

    it('should substitute multiple variables', () => {
      const content = '{{PROJECT_NAME}} in {{YEAR}} ({{REPO_NAME}})';
      const result = substituteVariables(content, context);
      assert.strictEqual(result, 'test-project in 2025 (test-repo)');
    });

    it('should substitute multiple occurrences of the same variable', () => {
      const content = '{{PROJECT_NAME}} and {{PROJECT_NAME}}';
      const result = substituteVariables(content, context);
      assert.strictEqual(result, 'test-project and test-project');
    });

    it('should return original string if no variables found', () => {
      const content = 'No variables here';
      const result = substituteVariables(content, context);
      assert.strictEqual(result, 'No variables here');
    });

    it('should ignore unknown variables', () => {
      const content = 'Hello {{UNKNOWN}}';
      const result = substituteVariables(content, context);
      assert.strictEqual(result, 'Hello {{UNKNOWN}}');
    });

    it('should handle empty string', () => {
      const content = '';
      const result = substituteVariables(content, context);
      assert.strictEqual(result, '');
    });
  });
});

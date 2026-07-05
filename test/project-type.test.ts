import { describe, it } from 'node:test';
import * as assert from 'node:assert';
import { getProjectTypeDescription } from '../src/engine/project-type.js';

describe('project-type utilities', () => {
  describe('getProjectTypeDescription', () => {
    it('should return correct description for cli', () => {
      assert.strictEqual(getProjectTypeDescription('cli'), 'Command-line application');
    });

    it('should return correct description for web-service', () => {
      assert.strictEqual(getProjectTypeDescription('web-service'), 'Web service / API backend');
    });

    it('should return correct description for library', () => {
      assert.strictEqual(getProjectTypeDescription('library'), 'Reusable library / package');
    });

    it('should return correct description for webapp', () => {
      assert.strictEqual(getProjectTypeDescription('webapp'), 'Web application (frontend)');
    });

    it('should return correct description for monorepo', () => {
      assert.strictEqual(getProjectTypeDescription('monorepo'), 'Monorepo with multiple packages');
    });

    it('should return correct description for unknown', () => {
      assert.strictEqual(getProjectTypeDescription('unknown'), 'Unknown project type');
    });
  });
});

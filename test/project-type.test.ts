import { describe, it } from 'node:test';
import * as assert from 'node:assert';
import { isApplicableToProjectType, getProjectTypeDescription } from '../src/engine/project-type.js';
import type { ProjectType } from '../src/engine/project-type.js';

describe('isApplicableToProjectType', () => {
  it('should return true if applicableTo is undefined', () => {
    assert.strictEqual(isApplicableToProjectType(undefined, 'cli'), true);
  });

  it('should return true if applicableTo is an empty array', () => {
    assert.strictEqual(isApplicableToProjectType([], 'cli'), true);
  });

  it('should return true if applicableTo includes the projectType', () => {
    assert.strictEqual(isApplicableToProjectType(['cli', 'webapp'], 'cli'), true);
  });

  it('should return false if applicableTo does not include the projectType', () => {
    assert.strictEqual(isApplicableToProjectType(['webapp'], 'cli'), false);
  });
});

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

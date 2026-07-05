import { describe, it } from 'node:test';
import * as assert from 'node:assert';
import { serializeProfile, parseProfile } from '../src/utils/yaml.js';
import type { Profile } from '../src/types.js';

describe('yaml utilities', () => {
  const mockProfile: Profile = {
    name: 'test-profile',
    version: '1.0.0',
    description: 'A test profile',
    checks: [
      {
        id: 'docs.readme',
        name: 'README exists',
        description: 'Check if README.md exists',
        pillar: 'docs',
        level: 'L1',
        type: 'file_exists',
        path: 'README.md',
        required: true,
      },
    ],
  };

  describe('serializeProfile', () => {
    it('should serialize a profile to YAML', () => {
      const yaml = serializeProfile(mockProfile);
      assert.strictEqual(typeof yaml, 'string');
      assert.ok(yaml.includes('name: test-profile'));
      assert.ok(yaml.includes('version: 1.0.0'));
      assert.ok(yaml.includes('id: docs.readme'));
    });

    it('should use 2-space indentation', () => {
      const yaml = serializeProfile(mockProfile);
      // Check for 2-space indent before a property in the checks array
      // YAML for array items often looks like:
      // checks:
      //   - id: docs.readme
      //     name: README exists
      assert.ok(yaml.includes('\n    name: README exists'));
    });

    it('should not include aliases (noRefs: true)', () => {
      const sameCheck = mockProfile.checks[0];
      const profileWithRefs: Profile = {
        ...mockProfile,
        checks: [sameCheck, sameCheck],
      };
      const yaml = serializeProfile(profileWithRefs);
      assert.ok(!yaml.includes('*ref'), 'Should not contain YAML references');
      assert.ok(!yaml.includes('&ref'), 'Should not contain YAML anchors');
      // Should have the check duplicated instead of referenced
      const matches = yaml.match(/id: docs\.readme/g);
      assert.strictEqual(matches?.length, 2);
    });
  });

  describe('parseProfile', () => {
    it('should parse valid YAML to Profile', () => {
      const yamlContent = `
name: test-profile
version: 1.0.0
description: A test profile
checks:
  - id: docs.readme
    name: README exists
    pillar: docs
    level: L1
    type: file_exists
    path: README.md
    required: true
`;
      const profile = parseProfile(yamlContent);
      assert.strictEqual(profile.name, 'test-profile');
      assert.strictEqual(profile.version, '1.0.0');
      assert.strictEqual(profile.checks.length, 1);
      assert.strictEqual(profile.checks[0].id, 'docs.readme');
    });

    it('should throw for empty or non-object YAML', () => {
      assert.throws(() => parseProfile(''), /Invalid profile/);
      assert.throws(() => parseProfile('[]'), /Invalid profile/);
    });

    it('should throw for missing name', () => {
      const yamlContent = `
version: 1.0.0
checks: []
`;
      assert.throws(() => parseProfile(yamlContent), /missing name/);
    });

    it('should throw for missing checks', () => {
      const yamlContent = `
name: test
`;
      assert.throws(() => parseProfile(yamlContent), /checks must be an array/);
    });

    it('should throw for invalid check', () => {
      const yamlContent = `
name: test
checks:
  - id: test.check
    # missing type, pillar, level
`;
      assert.throws(() => parseProfile(yamlContent), /missing 'type'/);
    });

    it('should throw for invalid pillar', () => {
      const yamlContent = `
name: test
checks:
  - id: test.check
    type: file_exists
    path: test.txt
    pillar: invalid_pillar
    level: L1
`;
      assert.throws(() => parseProfile(yamlContent), /invalid pillar/);
    });

    it('should throw for invalid level', () => {
      const yamlContent = `
name: test
checks:
  - id: test.check
    type: file_exists
    path: test.txt
    pillar: docs
    level: L9
`;
      assert.throws(() => parseProfile(yamlContent), /invalid level/);
    });
  });
});

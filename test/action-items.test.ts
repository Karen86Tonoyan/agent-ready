/**
 * Tests for action item generation in scanner
 */

import { describe, it } from 'node:test';
import * as assert from 'node:assert';
import { internal } from '../src/scanner.js';
import type { CheckConfig, CheckResult, Level } from '../src/types.js';

const { generateActionItems, calculatePriority, getTemplateForCheck } = internal;

describe('Action Item Generation', () => {
  describe('calculatePriority', () => {
    it('should return critical for required L1 checks', () => {
      const check = { required: true, level: 'L1' } as CheckConfig;
      assert.strictEqual(calculatePriority(check), 'critical');
    });

    it('should return high for required non-L1 checks', () => {
      const check = { required: true, level: 'L2' } as CheckConfig;
      assert.strictEqual(calculatePriority(check), 'high');
    });

    it('should return medium for non-required L1/L2 checks', () => {
      const check1 = { required: false, level: 'L1' } as CheckConfig;
      const check2 = { required: false, level: 'L2' } as CheckConfig;
      assert.strictEqual(calculatePriority(check1), 'medium');
      assert.strictEqual(calculatePriority(check2), 'medium');
    });

    it('should return low for other checks', () => {
      const check = { required: false, level: 'L3' } as CheckConfig;
      assert.strictEqual(calculatePriority(check), 'low');
    });
  });

  describe('getTemplateForCheck', () => {
    it('should return correct template for known check IDs', () => {
      assert.strictEqual(getTemplateForCheck({ id: 'docs.agents_md' } as CheckConfig), 'AGENTS.md');
      assert.strictEqual(getTemplateForCheck({ id: 'security.gitignore' } as CheckConfig), '.gitignore');
      assert.strictEqual(getTemplateForCheck({ id: 'agent_config.cursorrules' } as CheckConfig), '.cursorrules');
    });

    it('should return undefined for unknown check IDs', () => {
      assert.strictEqual(getTemplateForCheck({ id: 'unknown.check' } as CheckConfig), undefined);
    });
  });

  describe('generateActionItems', () => {
    const mockChecks: CheckConfig[] = [
      { id: 'c1', level: 'L1', required: true, pillar: 'docs' } as any,
      { id: 'c2', level: 'L2', required: true, pillar: 'test' } as any,
      { id: 'c3', level: 'L1', required: false, pillar: 'security' } as any,
      { id: 'c4', level: 'L3', required: false, pillar: 'build' } as any,
    ];

    it('should return empty array for empty failed checks', () => {
      const items = generateActionItems([], mockChecks);
      assert.strictEqual(items.length, 0);
    });

    it('should map fields correctly', () => {
      const failedChecks: CheckResult[] = [
        {
          check_id: 'c1',
          pillar: 'docs',
          level: 'L1',
          passed: false,
          message: 'Missing README',
          suggestions: ['Create README.md'],
        } as any,
      ];

      const items = generateActionItems(failedChecks, mockChecks);
      assert.strictEqual(items.length, 1);
      assert.strictEqual(items[0].check_id, 'c1');
      assert.strictEqual(items[0].priority, 'critical');
      assert.strictEqual(items[0].pillar, 'docs');
      assert.strictEqual(items[0].level, 'L1');
      assert.strictEqual(items[0].action, 'Create README.md');
      assert.strictEqual(items[0].details, 'Missing README');
    });

    it('should use default action if no suggestions', () => {
      const failedChecks: CheckResult[] = [
        {
          check_id: 'c1',
          pillar: 'docs',
          level: 'L1',
          passed: false,
          message: 'Missing README',
        } as any,
      ];

      const items = generateActionItems(failedChecks, mockChecks);
      assert.strictEqual(items[0].action, 'Fix: Missing README');
    });

    it('should skip items if check config is missing', () => {
      const failedChecks: CheckResult[] = [
        {
          check_id: 'missing',
          pillar: 'docs',
          level: 'L1',
          passed: false,
          message: 'Error',
        } as any,
      ];

      const items = generateActionItems(failedChecks, mockChecks);
      assert.strictEqual(items.length, 0);
    });

    it('should sort items by priority and then by level', () => {
      const failedChecks: CheckResult[] = [
        { check_id: 'c4', level: 'L3', pillar: 'build', passed: false, message: 'm4' } as any, // low
        { check_id: 'c1', level: 'L1', pillar: 'docs', passed: false, message: 'm1' } as any, // critical
        { check_id: 'c2', level: 'L2', pillar: 'test', passed: false, message: 'm2' } as any, // high
        { check_id: 'c3', level: 'L1', pillar: 'security', passed: false, message: 'm3' } as any, // medium
      ];

      const items = generateActionItems(failedChecks, mockChecks);
      assert.strictEqual(items.length, 4);
      assert.strictEqual(items[0].priority, 'critical');
      assert.strictEqual(items[1].priority, 'high');
      assert.strictEqual(items[2].priority, 'medium');
      assert.strictEqual(items[3].priority, 'low');
    });

    it('should sort by level when priorities are same', () => {
      const samePriorityChecks: CheckConfig[] = [
        { id: 'L1-req', level: 'L1', required: true, pillar: 'docs' } as any,
        { id: 'L2-req', level: 'L2', required: true, pillar: 'docs' } as any, // Also high? Wait.
      ];

      // calculatePriority logic:
      // req + L1 -> critical
      // req + non-L1 -> high

      // Let's use medium priority (L1 and L2 non-required)
      const checks: CheckConfig[] = [
        { id: 'c-l2', level: 'L2', required: false, pillar: 'docs' } as any,
        { id: 'c-l1', level: 'L1', required: false, pillar: 'docs' } as any,
      ];

      const failed: CheckResult[] = [
        { check_id: 'c-l2', level: 'L2', pillar: 'docs', passed: false, message: 'm2' } as any,
        { check_id: 'c-l1', level: 'L1', pillar: 'docs', passed: false, message: 'm1' } as any,
      ];

      const items = generateActionItems(failed, checks);
      assert.strictEqual(items[0].check_id, 'c-l1');
      assert.strictEqual(items[1].check_id, 'c-l2');
    });
  });
});

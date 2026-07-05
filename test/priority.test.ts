/**
 * Tests for priority calculation
 */

import { describe, it } from 'node:test';
import * as assert from 'node:assert';
import { internal } from '../src/scanner.js';
import type { CheckConfig } from '../src/types.js';

const { calculatePriority } = internal;

describe('Priority Calculation', () => {
  it('should return critical for required L1 checks', () => {
    const check = {
      required: true,
      level: 'L1',
    } as CheckConfig;

    assert.strictEqual(calculatePriority(check), 'critical');
  });

  it('should return high for required checks that are not L1', () => {
    const check = {
      required: true,
      level: 'L2',
    } as CheckConfig;

    assert.strictEqual(calculatePriority(check), 'high');
  });

  it('should return medium for non-required L1 checks', () => {
    const check = {
      required: false,
      level: 'L1',
    } as CheckConfig;

    assert.strictEqual(calculatePriority(check), 'medium');
  });

  it('should return medium for non-required L2 checks', () => {
    const check = {
      required: false,
      level: 'L2',
    } as CheckConfig;

    assert.strictEqual(calculatePriority(check), 'medium');
  });

  it('should return low for non-required L3 checks', () => {
    const check = {
      required: false,
      level: 'L3',
    } as CheckConfig;

    assert.strictEqual(calculatePriority(check), 'low');
  });

  it('should return low for non-required L4 checks', () => {
    const check = {
      required: false,
      level: 'L4',
    } as CheckConfig;

    assert.strictEqual(calculatePriority(check), 'low');
  });

  it('should return low for non-required L5 checks', () => {
    const check = {
      required: false,
      level: 'L5',
    } as CheckConfig;

    assert.strictEqual(calculatePriority(check), 'low');
  });
});

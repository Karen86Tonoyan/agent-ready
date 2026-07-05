/**
 * Tests for scan engine and level gating
 */

import { describe, it } from 'node:test';
import * as assert from 'node:assert';

import {
  calculateLevelSummaries,
  determineAchievedLevel,
  calculateProgressToNext,
  calculateOverallScore,
  calculatePillarSummaries,
} from '../src/engine/level-gate.js';
import type { CheckResult, Level, Pillar } from '../src/types.js';

// Helper to create check results
function makeResult(
  id: string,
  level: Level,
  passed: boolean,
  required: boolean,
  pillar: Pillar = 'docs'
): CheckResult {
  return {
    check_id: id,
    check_name: id,
    pillar,
    level,
    passed,
    required,
    message: passed ? 'Passed' : 'Failed',
  };
}

describe('calculateLevelSummaries', () => {
  it('should calculate correct summaries for each level', () => {
    const results: CheckResult[] = [
      makeResult('c1', 'L1', true, true),
      makeResult('c2', 'L1', true, false),
      makeResult('c3', 'L2', true, true),
      makeResult('c4', 'L2', false, false),
    ];

    const summaries = calculateLevelSummaries(results);

    // L1: 2/2 passed = 100%
    assert.strictEqual(summaries.L1.checks_passed, 2);
    assert.strictEqual(summaries.L1.checks_total, 2);
    assert.strictEqual(summaries.L1.score, 100);
    assert.strictEqual(summaries.L1.achieved, true);

    // L2: 1/2 passed = 50% (below 80% threshold)
    assert.strictEqual(summaries.L2.checks_passed, 1);
    assert.strictEqual(summaries.L2.checks_total, 2);
    assert.strictEqual(summaries.L2.score, 50);
    assert.strictEqual(summaries.L2.achieved, false);
  });

  it('should mark level as not achieved when required check fails', () => {
    // 4/5 pass (80%) but required fails
    const results: CheckResult[] = [
      makeResult('c1', 'L1', false, true), // Required fails
      makeResult('c2', 'L1', true, false),
      makeResult('c3', 'L1', true, false),
      makeResult('c4', 'L1', true, false),
      makeResult('c5', 'L1', true, false),
    ];

    const summaries = calculateLevelSummaries(results);

    assert.strictEqual(summaries.L1.score, 80);
    assert.strictEqual(summaries.L1.achieved, false); // Required failed
  });
});

describe('determineAchievedLevel', () => {
  it('should return highest achieved level sequentially', () => {
    const summaries = {
      L1: {
        level: 'L1' as Level,
        achieved: true,
        score: 100,
        checks_passed: 2,
        checks_total: 2,
        required_passed: 1,
        required_total: 1,
      },
      L2: {
        level: 'L2' as Level,
        achieved: true,
        score: 85,
        checks_passed: 3,
        checks_total: 3,
        required_passed: 1,
        required_total: 1,
      },
      L3: {
        level: 'L3' as Level,
        achieved: false,
        score: 50,
        checks_passed: 1,
        checks_total: 2,
        required_passed: 0,
        required_total: 1,
      },
      L4: {
        level: 'L4' as Level,
        achieved: false,
        score: 0,
        checks_passed: 0,
        checks_total: 1,
        required_passed: 0,
        required_total: 0,
      },
      L5: {
        level: 'L5' as Level,
        achieved: false,
        score: 0,
        checks_passed: 0,
        checks_total: 1,
        required_passed: 0,
        required_total: 0,
      },
    };

    const level = determineAchievedLevel(summaries);
    assert.strictEqual(level, 'L2');
  });

  it('should return null when L1 not achieved', () => {
    const summaries = {
      L1: {
        level: 'L1' as Level,
        achieved: false,
        score: 50,
        checks_passed: 1,
        checks_total: 2,
        required_passed: 0,
        required_total: 1,
      },
      L2: {
        level: 'L2' as Level,
        achieved: true,
        score: 100,
        checks_passed: 2,
        checks_total: 2,
        required_passed: 1,
        required_total: 1,
      },
      L3: {
        level: 'L3' as Level,
        achieved: false,
        score: 0,
        checks_passed: 0,
        checks_total: 0,
        required_passed: 0,
        required_total: 0,
      },
      L4: {
        level: 'L4' as Level,
        achieved: false,
        score: 0,
        checks_passed: 0,
        checks_total: 0,
        required_passed: 0,
        required_total: 0,
      },
      L5: {
        level: 'L5' as Level,
        achieved: false,
        score: 0,
        checks_passed: 0,
        checks_total: 0,
        required_passed: 0,
        required_total: 0,
      },
    };

    const level = determineAchievedLevel(summaries);
    assert.strictEqual(level, null);
  });

  it('should skip levels with no checks', () => {
    const summaries = {
      L1: {
        level: 'L1' as Level,
        achieved: true,
        score: 100,
        checks_passed: 2,
        checks_total: 2,
        required_passed: 1,
        required_total: 1,
      },
      L2: {
        level: 'L2' as Level,
        achieved: true,
        score: 0,
        checks_passed: 0,
        checks_total: 0,
        required_passed: 0,
        required_total: 0,
      }, // No checks
      L3: {
        level: 'L3' as Level,
        achieved: true,
        score: 100,
        checks_passed: 1,
        checks_total: 1,
        required_passed: 0,
        required_total: 0,
      },
      L4: {
        level: 'L4' as Level,
        achieved: false,
        score: 0,
        checks_passed: 0,
        checks_total: 1,
        required_passed: 0,
        required_total: 1, // Required check fails, blocking L4 achievement
      },
      L5: {
        level: 'L5' as Level,
        achieved: false,
        score: 0,
        checks_passed: 0,
        checks_total: 0,
        required_passed: 0,
        required_total: 0,
      },
    };

    const level = determineAchievedLevel(summaries);
    assert.strictEqual(level, 'L3');
  });
});

describe('calculateProgressToNext', () => {
  it('should calculate progress correctly', () => {
    const summaries = {
      L1: {
        level: 'L1' as Level,
        achieved: true,
        score: 100,
        checks_passed: 2,
        checks_total: 2,
        required_passed: 1,
        required_total: 1,
      },
      L2: {
        level: 'L2' as Level,
        achieved: false,
        score: 60,
        checks_passed: 3,
        checks_total: 5,
        required_passed: 1,
        required_total: 1,
      },
      L3: {
        level: 'L3' as Level,
        achieved: false,
        score: 0,
        checks_passed: 0,
        checks_total: 2,
        required_passed: 0,
        required_total: 0,
      },
      L4: {
        level: 'L4' as Level,
        achieved: false,
        score: 0,
        checks_passed: 0,
        checks_total: 0,
        required_passed: 0,
        required_total: 0,
      },
      L5: {
        level: 'L5' as Level,
        achieved: false,
        score: 0,
        checks_passed: 0,
        checks_total: 0,
        required_passed: 0,
        required_total: 0,
      },
    };

    const progress = calculateProgressToNext('L1', summaries);
    assert.strictEqual(progress, 0.6); // 3/5
  });

  it('should return 1.0 when at max level', () => {
    const summaries = {
      L1: {
        level: 'L1' as Level,
        achieved: true,
        score: 100,
        checks_passed: 1,
        checks_total: 1,
        required_passed: 1,
        required_total: 1,
      },
      L2: {
        level: 'L2' as Level,
        achieved: true,
        score: 100,
        checks_passed: 1,
        checks_total: 1,
        required_passed: 1,
        required_total: 1,
      },
      L3: {
        level: 'L3' as Level,
        achieved: true,
        score: 100,
        checks_passed: 1,
        checks_total: 1,
        required_passed: 1,
        required_total: 1,
      },
      L4: {
        level: 'L4' as Level,
        achieved: true,
        score: 100,
        checks_passed: 1,
        checks_total: 1,
        required_passed: 1,
        required_total: 1,
      },
      L5: {
        level: 'L5' as Level,
        achieved: true,
        score: 100,
        checks_passed: 1,
        checks_total: 1,
        required_passed: 1,
        required_total: 1,
      },
    };

    const progress = calculateProgressToNext('L5', summaries);
    assert.strictEqual(progress, 1.0);
  });
});

describe('calculateOverallScore', () => {
  it('should calculate percentage correctly', () => {
    const results: CheckResult[] = [
      makeResult('c1', 'L1', true, true),
      makeResult('c2', 'L1', true, false),
      makeResult('c3', 'L2', false, false),
      makeResult('c4', 'L2', false, false),
    ];

    const score = calculateOverallScore(results);
    assert.strictEqual(score, 50); // 2/4
  });

  it('should return 0 for empty results', () => {
    const score = calculateOverallScore([]);
    assert.strictEqual(score, 0);
  });
});

describe('Factory.ai 80% Rule (Current Level Gating)', () => {
  // Factory.ai spec: "To unlock Level N, you must pass 80% of criteria from THAT level"
  // This means each level must meet its OWN 80% threshold, not the previous level's.

  it('should achieve L2 when 80% of L1 AND 80% of L2 pass', () => {
    // L1: 4/5 = 80% (meets threshold)
    // L2: 3/3 = 100% (meets threshold)
    // L3: has required check that fails (blocks progression)
    const summaries = {
      L1: {
        level: 'L1' as Level,
        achieved: true,
        score: 80,
        checks_passed: 4,
        checks_total: 5,
        required_passed: 1,
        required_total: 1,
      },
      L2: {
        level: 'L2' as Level,
        achieved: true,
        score: 100,
        checks_passed: 3,
        checks_total: 3,
        required_passed: 2,
        required_total: 2,
      },
      L3: {
        level: 'L3' as Level,
        achieved: false,
        score: 0,
        checks_passed: 0,
        checks_total: 2,
        required_passed: 0,
        required_total: 1, // Required check fails, blocking L3
      },
      L4: {
        level: 'L4' as Level,
        achieved: false,
        score: 0,
        checks_passed: 0,
        checks_total: 0,
        required_passed: 0,
        required_total: 0,
      },
      L5: {
        level: 'L5' as Level,
        achieved: false,
        score: 0,
        checks_passed: 0,
        checks_total: 0,
        required_passed: 0,
        required_total: 0,
      },
    };

    const level = determineAchievedLevel(summaries);
    assert.strictEqual(level, 'L2');
  });

  it('should NOT achieve L1 when L1 is below threshold', () => {
    // L1: 2/5 = 40% (below 60% threshold for L1 itself)
    // L2: all checks pass, but L1 didn't achieve
    const summaries = {
      L1: {
        level: 'L1' as Level,
        achieved: false, // 40% < 60%
        score: 40,
        checks_passed: 2,
        checks_total: 5,
        required_passed: 1,
        required_total: 1,
      },
      L2: {
        level: 'L2' as Level,
        achieved: true,
        score: 100,
        checks_passed: 3,
        checks_total: 3,
        required_passed: 2,
        required_total: 2,
      },
      L3: {
        level: 'L3' as Level,
        achieved: false,
        score: 0,
        checks_passed: 0,
        checks_total: 0,
        required_passed: 0,
        required_total: 0,
      },
      L4: {
        level: 'L4' as Level,
        achieved: false,
        score: 0,
        checks_passed: 0,
        checks_total: 0,
        required_passed: 0,
        required_total: 0,
      },
      L5: {
        level: 'L5' as Level,
        achieved: false,
        score: 0,
        checks_passed: 0,
        checks_total: 0,
        required_passed: 0,
        required_total: 0,
      },
    };

    const level = determineAchievedLevel(summaries);
    // L1 fails its own threshold → no level achieved
    assert.strictEqual(level, null);
  });

  it('should achieve L3 when 80% of L3 passes', () => {
    // L1: 100%, L2: 100%, L3: 80% (meets threshold)
    const summaries = {
      L1: {
        level: 'L1' as Level,
        achieved: true,
        score: 100,
        checks_passed: 5,
        checks_total: 5,
        required_passed: 1,
        required_total: 1,
      },
      L2: {
        level: 'L2' as Level,
        achieved: true,
        score: 100,
        checks_passed: 5,
        checks_total: 5,
        required_passed: 1,
        required_total: 1,
      },
      L3: {
        level: 'L3' as Level,
        achieved: true,
        score: 80,
        checks_passed: 4,
        checks_total: 5,
        required_passed: 1,
        required_total: 1,
      },
      L4: {
        level: 'L4' as Level,
        achieved: false,
        score: 0,
        checks_passed: 0,
        checks_total: 1,
        required_passed: 0,
        required_total: 0,
      },
      L5: {
        level: 'L5' as Level,
        achieved: false,
        score: 0,
        checks_passed: 0,
        checks_total: 0,
        required_passed: 0,
        required_total: 0,
      },
    };

    const level = determineAchievedLevel(summaries);
    assert.strictEqual(level, 'L3');
  });

  it('should NOT achieve L3 when L3 is below 80%', () => {
    // L1: 100%, L2: 100%, L3: 50% (fails threshold)
    const summaries = {
      L1: {
        level: 'L1' as Level,
        achieved: true,
        score: 100,
        checks_passed: 5,
        checks_total: 5,
        required_passed: 1,
        required_total: 1,
      },
      L2: {
        level: 'L2' as Level,
        achieved: true,
        score: 100,
        checks_passed: 5,
        checks_total: 5,
        required_passed: 1,
        required_total: 1,
      },
      L3: {
        level: 'L3' as Level,
        achieved: false,
        score: 50,
        checks_passed: 1,
        checks_total: 2,
        required_passed: 1,
        required_total: 1,
      },
      L4: {
        level: 'L4' as Level,
        achieved: false,
        score: 0,
        checks_passed: 0,
        checks_total: 0,
        required_passed: 0,
        required_total: 0,
      },
      L5: {
        level: 'L5' as Level,
        achieved: false,
        score: 0,
        checks_passed: 0,
        checks_total: 0,
        required_passed: 0,
        required_total: 0,
      },
    };

    const level = determineAchievedLevel(summaries);
    // L3 fails its own 80% threshold → stops at L2
    assert.strictEqual(level, 'L2');
  });

  it('should pass gate when previous level is empty', () => {
    // L1: 100%, L2: empty (auto-pass gate), L3: required passes
    // L4 has a required check that fails to block further progression
    const summaries = {
      L1: {
        level: 'L1' as Level,
        achieved: true,
        score: 100,
        checks_passed: 2,
        checks_total: 2,
        required_passed: 1,
        required_total: 1,
      },
      L2: {
        level: 'L2' as Level,
        achieved: true,
        score: 0,
        checks_passed: 0,
        checks_total: 0, // Empty level
        required_passed: 0,
        required_total: 0,
      },
      L3: {
        level: 'L3' as Level,
        achieved: true,
        score: 100,
        checks_passed: 2,
        checks_total: 2,
        required_passed: 1,
        required_total: 1,
      },
      L4: {
        level: 'L4' as Level,
        achieved: false,
        score: 0,
        checks_passed: 0,
        checks_total: 1,
        required_passed: 0,
        required_total: 1, // Required check fails, blocking L4
      },
      L5: {
        level: 'L5' as Level,
        achieved: false,
        score: 0,
        checks_passed: 0,
        checks_total: 0,
        required_passed: 0,
        required_total: 0,
      },
    };

    const level = determineAchievedLevel(summaries);
    // L2 empty = auto-achieved, L3 gate passes (L2 empty = gate passes)
    assert.strictEqual(level, 'L3');
  });

  it('L1 has no previous level gate requirement', () => {
    // L1 only requires its own checks to pass
    const summaries = {
      L1: {
        level: 'L1' as Level,
        achieved: true,
        score: 80,
        checks_passed: 4,
        checks_total: 5,
        required_passed: 2,
        required_total: 2,
      },
      L2: {
        level: 'L2' as Level,
        achieved: false,
        score: 0,
        checks_passed: 0,
        checks_total: 3,
        required_passed: 0,
        required_total: 1,
      },
      L3: {
        level: 'L3' as Level,
        achieved: false,
        score: 0,
        checks_passed: 0,
        checks_total: 0,
        required_passed: 0,
        required_total: 0,
      },
      L4: {
        level: 'L4' as Level,
        achieved: false,
        score: 0,
        checks_passed: 0,
        checks_total: 0,
        required_passed: 0,
        required_total: 0,
      },
      L5: {
        level: 'L5' as Level,
        achieved: false,
        score: 0,
        checks_passed: 0,
        checks_total: 0,
        required_passed: 0,
        required_total: 0,
      },
    };

    const level = determineAchievedLevel(summaries);
    assert.strictEqual(level, 'L1'); // L1 achieved with no previous level
  });
});

describe('calculatePillarSummaries', () => {
  it('should calculate correct summaries for multiple pillars', () => {
    const results: CheckResult[] = [
      makeResult('d1', 'L1', true, true, 'docs'),
      makeResult('d2', 'L1', true, false, 'docs'),
      makeResult('s1', 'L1', true, true, 'style'),
      makeResult('s2', 'L1', false, false, 'style'),
      makeResult('s3', 'L2', false, true, 'style'), // Style fails L2 required
    ];

    const summaries = calculatePillarSummaries(results);

    // Docs pillar: 2/2 passed = 100%
    assert.strictEqual(summaries.docs.checks_passed, 2);
    assert.strictEqual(summaries.docs.checks_total, 2);
    assert.strictEqual(summaries.docs.score, 100);
    assert.strictEqual(summaries.docs.level_achieved, 'L5'); // Cascades to L5 because L2-L5 empty
    assert.strictEqual(summaries.docs.name, 'Documentation');

    // Style pillar: 1/3 passed = 33%
    assert.strictEqual(summaries.style.checks_passed, 1);
    assert.strictEqual(summaries.style.checks_total, 3);
    assert.strictEqual(summaries.style.level_achieved, 'L1'); // L1 achieved, L2 fails required
    assert.strictEqual(summaries.style.name, 'Style & Validation');
  });

  it('should block pillar level achievement when required check fails', () => {
    const results: CheckResult[] = [
      makeResult('d1', 'L1', false, true, 'docs'), // Required fails
      makeResult('d2', 'L1', true, false, 'docs'),
    ];

    const summaries = calculatePillarSummaries(results);

    assert.strictEqual(summaries.docs.score, 50);
    assert.strictEqual(summaries.docs.level_achieved, null);
    assert.deepStrictEqual(summaries.docs.failed_checks, ['d1']);
  });

  it('should use 80% previous-level gating for pillars', () => {
    // Pillar-level gating (determinePillarLevel) requires 80% of PREVIOUS level to pass
    const results: CheckResult[] = [
      // L1: 3/5 passed = 60% (below 80% gate for L2)
      makeResult('l1-1', 'L1', true, true, 'docs'),
      makeResult('l1-2', 'L1', true, false, 'docs'),
      makeResult('l1-3', 'L1', true, false, 'docs'),
      makeResult('l1-4', 'L1', false, false, 'docs'),
      makeResult('l1-5', 'L1', false, false, 'docs'),
      // L2: all pass
      makeResult('l2-1', 'L2', true, true, 'docs'),
      // L3: exists and fails to stop cascade
      makeResult('l3-1', 'L3', false, true, 'docs'),
      // L4 & L5 also exist and fail to ensure we stop at L2
      makeResult('l4-1', 'L4', false, true, 'docs'),
      makeResult('l5-1', 'L5', false, true, 'docs'),
    ];

    const summaries = calculatePillarSummaries(results);

    // L1 achieved (required passed)
    // L2 NOT achieved (L1 only 60%)
    assert.strictEqual(summaries.docs.level_achieved, 'L1');
  });

  it('should achieve L2 for pillar when L1 is exactly 80%', () => {
    const results: CheckResult[] = [
      // L1: 4/5 passed = 80% (meets gate for L2)
      makeResult('l1-1', 'L1', true, true, 'docs'),
      makeResult('l1-2', 'L1', true, false, 'docs'),
      makeResult('l1-3', 'L1', true, false, 'docs'),
      makeResult('l1-4', 'L1', true, false, 'docs'),
      makeResult('l1-5', 'L1', false, false, 'docs'),
      // L2: all pass
      makeResult('l2-1', 'L2', true, true, 'docs'),
      // L3: fails to stop cascade to L5
      makeResult('l3-1', 'L3', false, true, 'docs'),
    ];

    const summaries = calculatePillarSummaries(results);

    assert.strictEqual(summaries.docs.level_achieved, 'L2');
  });

  it('should achieve L5 for pillar when all checks pass', () => {
    const results: CheckResult[] = [
      makeResult('l1', 'L1', true, true, 'docs'),
      makeResult('l2', 'L2', true, true, 'docs'),
      makeResult('l3', 'L3', true, true, 'docs'),
      makeResult('l4', 'L4', true, true, 'docs'),
      makeResult('l5', 'L5', true, true, 'docs'),
    ];

    const summaries = calculatePillarSummaries(results);
    assert.strictEqual(summaries.docs.level_achieved, 'L5');
  });

  it('should handle empty pillars correctly', () => {
    const results: CheckResult[] = [];
    const summaries = calculatePillarSummaries(results);

    // Empty pillars should have 100% score and L5 achieved (by default logic in determinePillarLevel)
    for (const pillar in summaries) {
      assert.strictEqual(summaries[pillar as Pillar].score, 100);
      assert.strictEqual(summaries[pillar as Pillar].level_achieved, 'L5');
    }
  });
});

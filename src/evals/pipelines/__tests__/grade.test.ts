import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { grade as gradeArchitectScoring } from '../../graders/heuristic/architectScoring';
import { grade as gradeScoutRouting } from '../../graders/heuristic/scoutRouting';
import { evalCaseSchema } from '../../types';
import { modelSamples, parseArgs, parseExperimentLog, parseTargets } from '../grade';

const FIXTURES_DIR = resolve(__dirname, '..', '..', 'fixtures');

function loadFixture(name: string) {
  const path = resolve(FIXTURES_DIR, `${name}.jsonl`);
  const lines = readFileSync(path, 'utf-8').split('\n').filter((line) => line.trim().length > 0);
  return lines.map((line) => evalCaseSchema.parse(JSON.parse(line)));
}

describe('fixture files', () => {
  it('scoutRouting.jsonl: every case validates against evalCaseSchema', () => {
    const cases = loadFixture('scoutRouting');
    // 20 is the eval-harness.md floor for a gated threshold; scout_routing_pass_rate is gated.
    expect(cases.length).toBeGreaterThanOrEqual(20);
  });

  it('scoutRouting.jsonl: no two cases share an input, and every case has a note', () => {
    const cases = loadFixture('scoutRouting');
    const inputs = cases.map((c) => JSON.stringify(c.input));
    expect(new Set(inputs).size).toBe(inputs.length);
    for (const c of cases) expect(c.note, `${c.id} has no note`).toBeTruthy();
  });

  it('architectScoring.jsonl: every case validates against evalCaseSchema', () => {
    const cases = loadFixture('architectScoring');
    expect(cases.length).toBeGreaterThanOrEqual(6);
  });
});

describe('scoutRouting heuristic grader against golden fixtures', () => {
  const cases = loadFixture('scoutRouting');

  it('every case passes', () => {
    for (const evalCase of cases) {
      const result = gradeScoutRouting(evalCase);
      expect(result.isCorrect, `${evalCase.id}: ${result.reasoning}`).toBe(true);
    }
  });
});

describe('architectScoring heuristic grader against golden fixtures', () => {
  const cases = loadFixture('architectScoring');

  it('every case passes', () => {
    for (const evalCase of cases) {
      const result = gradeArchitectScoring(evalCase);
      expect(result.isCorrect, `${evalCase.id}: ${result.reasoning}`).toBe(true);
    }
  });
});

describe('parseArgs', () => {
  // The label falls back to EVAL_LABEL, and `make eval` exports it before the gate's test
  // step runs, so a labelled keyed run must not leak into these defaults.
  beforeEach(() => vi.stubEnv('EVAL_LABEL', ''));
  afterEach(() => vi.unstubAllEnvs());

  const metrics = { scoutRouting: {}, chronicleDraft: {}, chronicleReadiness: {} };

  it('grades every metric by default, labelled by the prompt versions', () => {
    const args = parseArgs([], metrics);
    expect(args.only).toBeNull();
    expect(args.noJudges).toBe(false);
    expect(args.requireKeys).toBe(false);
    expect(args.gate).toBe(false);
    expect(args.label).toMatch(/scout/);
  });

  it('--require-keys is off unless passed, so a plain grade still skips lanes quietly', () => {
    expect(parseArgs(['--require-keys'], metrics).requireKeys).toBe(true);
  });

  it('--only narrows the run to the named metrics, deduplicated, and labels it by them', () => {
    const args = parseArgs(['--only', 'chronicleDraft,chronicleReadiness,chronicleDraft', '--gate'], metrics);
    expect(args.only).toEqual(['chronicleDraft', 'chronicleReadiness']);
    expect(args.gate).toBe(true);
    expect(args.label).toBe('only chronicleDraft, chronicleReadiness');
  });

  it('--only rejects an unknown metric or an empty list, naming the known ones', () => {
    expect(() => parseArgs(['--only', 'chronicle'], metrics)).toThrow(/unknown: chronicle.*known: scoutRouting/);
    expect(() => parseArgs(['--only'], metrics)).toThrow(/known: scoutRouting/);
  });

  it('an explicit --label wins over the scoped default', () => {
    expect(parseArgs(['--only', 'scoutRouting', '--label', 'tier words'], metrics).label).toBe('tier words');
  });
});

describe('modelSamples', () => {
  it('defaults to one sample', () => {
    expect(modelSamples({})).toBe(1);
    expect(modelSamples({ EVAL_MODEL_SAMPLES: '' })).toBe(1);
  });

  it('reads a positive integer and rejects anything else', () => {
    expect(modelSamples({ EVAL_MODEL_SAMPLES: '3' })).toBe(3);
    expect(() => modelSamples({ EVAL_MODEL_SAMPLES: '0' })).toThrow(/positive integer/);
    expect(() => modelSamples({ EVAL_MODEL_SAMPLES: '1.5' })).toThrow(/positive integer/);
    expect(() => modelSamples({ EVAL_MODEL_SAMPLES: 'many' })).toThrow(/positive integer/);
  });
});

describe('parseTargets', () => {
  const known = ['scout_routing_pass_rate', 'pulse_health_pass_rate'];

  it('accepts known metrics with thresholds in [0, 1], and an empty file', () => {
    expect(parseTargets('scout_routing_pass_rate: 1.0\n', known)).toEqual({ scout_routing_pass_rate: 1 });
    expect(parseTargets('# nothing active\n', known)).toEqual({});
  });

  it('fails on a typo, a string threshold, or an out-of-range number', () => {
    expect(() => parseTargets('scout_routing_pas_rate: 1.0\n', known)).toThrow(/targets\.yaml is invalid/);
    expect(() => parseTargets('scout_routing_pass_rate: "1.0"\n', known)).toThrow(/targets\.yaml is invalid/);
    expect(() => parseTargets('scout_routing_pass_rate: 1.5\n', known)).toThrow(/targets\.yaml is invalid/);
    expect(() => parseTargets('- a list\n', known)).toThrow(/targets\.yaml is invalid/);
  });

  it('the checked-in targets.yaml is valid against the registry', () => {
    const text = readFileSync(resolve(__dirname, '..', '..', 'targets.yaml'), 'utf-8');
    expect(() => parseTargets(text)).not.toThrow();
  });
});

describe('parseExperimentLog', () => {
  it('skips and counts malformed lines instead of crashing', () => {
    const good = JSON.stringify({
      id: 'r',
      label: null,
      git: { commit: null, dirty: null },
      promptVersions: {},
      promptHashes: null,
      fixtures: null,
      flags: { judges: false, model: true, gate: false },
    });
    const text = [good, '{not json', '', JSON.stringify({ id: 1 }), good].join('\n');
    const { entries, skipped } = parseExperimentLog(text);
    expect(entries).toHaveLength(2);
    expect(skipped).toBe(2);
  });

  it('reads the checked-in log with nothing skipped', () => {
    const text = readFileSync(resolve(__dirname, '..', '..', 'experiments', 'log.jsonl'), 'utf-8');
    expect(parseExperimentLog(text).skipped).toBe(0);
  });
});

import { describe, expect, it } from 'vitest';
import { firstLoad, judge } from '../../../budgets.mjs';
import limits from '../../../budgets.json';

const manifest = {
  'index.html': { file: 'entry.js', css: ['entry.css'], dynamicImports: ['src/app/App.tsx'] },
  'src/app/App.tsx': { file: 'app.js', imports: ['index.html', 'shared'] },
  shared: { file: 'shared.js', css: ['entry.css'] },
  'src/lazy.tsx': { file: 'lazy.js' },
};

describe('performance budgets', () => {
  it('counts the entry and App with their static imports, once, and no lazy screen', () => {
    expect(firstLoad(manifest)).toEqual({ js: ['entry.js', 'app.js', 'shared.js'], css: ['entry.css'] });
  });

  it('fails loudly when App moves', () => {
    expect(() => firstLoad({ 'index.html': manifest['index.html'] })).toThrow('src/app/App.tsx');
  });

  it('passes at the limit and fails over it or without one', () => {
    expect(judge({ testSeconds: 45 }, limits).ok).toBe(true);
    expect(judge({ testSeconds: 45.1 }, limits).ok).toBe(false);
    expect(judge({ unknown: 1 }, limits).ok).toBe(false);
  });
});

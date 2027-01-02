import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { stageProgress } from '../../lib/mission';
import StageMap from './StageMap';

const render = (done: Record<string, boolean>, current = 2, shown = current) =>
  renderToStaticMarkup(createElement(StageMap, { done, current, shown, onShow: vi.fn() }));

describe('the sprint stage map', () => {
  it('counts ticks per stage and ignores unticked or unknown entries', () => {
    const progress = stageProgress({ '0-0': true, '0-1': true, '1-0': false, '2-1': true, '9-9': true });
    expect(progress.map((p) => p.done)).toEqual([2, 0, 1, 0, 0]);
    expect(progress.every((p) => p.total === 2)).toBe(true);
  });

  it('shows the total and marks cleared stages', () => {
    const html = render({ '0-0': true, '0-1': true });
    expect(html).toContain('2 of 10 checkpoints cleared');
    expect(html).toContain('Kickoff: 2 of 2 cleared');
    expect(html.match(/is-cleared/g)).toHaveLength(1);
  });

  it('keeps a passed stage reachable and says which stage is current', () => {
    const html = render({}, 2, 0);
    expect(html).toContain('Build: 0 of 2 cleared, current stage');
    expect(html.match(/<button/g)).toHaveLength(5);
    expect(html.match(/aria-current="step"/g)).toHaveLength(1);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
  });
});

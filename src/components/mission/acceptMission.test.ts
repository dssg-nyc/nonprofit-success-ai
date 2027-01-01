import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { AcceptStep } from './AcceptMission';

const render = (asking: boolean, busy = false) =>
  renderToStaticMarkup(createElement(AcceptStep, { asking, busy, onAsk: vi.fn(), onAccept: vi.fn() }));

describe('accepting a mission', () => {
  it('asks first, without offering to start the clock', () => {
    expect(render(false)).toContain('Accept the mission');
    expect(render(false)).not.toContain('Start the clock');
  });

  it('says it is for the whole team and cannot be undone, with a way out', () => {
    const html = render(true);
    expect(html).toContain('your whole team');
    expect(html).toContain('cannot be paused or reset');
    expect(html).toContain('Start the clock');
    expect(html).toContain('Not yet');
  });

  it('cannot be pressed twice while starting', () => {
    expect(render(true, true).match(/disabled/g)).toHaveLength(2);
  });
});

import { describe, expect, it, vi } from 'vitest';
import { refreshOnReturn } from '../refreshOnReturn';

describe('refreshOnReturn', () => {
  it('refreshes only when the page becomes visible, and stops after cleanup', () => {
    const target = new EventTarget();
    const page = Object.assign(target, { visibilityState: 'hidden' as DocumentVisibilityState });
    const refresh = vi.fn();
    const stop = refreshOnReturn(refresh, page);
    page.dispatchEvent(new Event('visibilitychange'));
    expect(refresh).not.toHaveBeenCalled();
    page.visibilityState = 'visible';
    page.dispatchEvent(new Event('visibilitychange'));
    expect(refresh).toHaveBeenCalledTimes(1);
    stop();
    page.dispatchEvent(new Event('visibilitychange'));
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});

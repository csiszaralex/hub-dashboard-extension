import { describe, expect, it, vi } from 'vitest';
import { relayEscapeToParent, SETTINGS_CLOSE_MESSAGE } from './settingsDialog';

const ORIGIN = 'chrome-extension://abcdefghijklmnop';

/** Just enough of a `Window` for the relay: its own listeners, a parent and an origin. */
const fakeWindow = (framed: boolean) => {
  const listeners: ((event: KeyboardEvent) => void)[] = [];
  const parent = { postMessage: vi.fn() };
  const fake: { location: { origin: string }; parent: unknown; addEventListener: unknown } = {
    location: { origin: ORIGIN },
    parent,
    addEventListener: (_type: string, listener: (event: KeyboardEvent) => void) => {
      listeners.push(listener);
    },
  };
  if (!framed) fake.parent = fake;
  const dispatch = (event: KeyboardEvent) => listeners.forEach((listener) => listener(event));
  const press = (init: KeyboardEventInit) =>
    dispatch(new KeyboardEvent('keydown', { cancelable: true, ...init }));
  return { win: fake as unknown as Window, parent, press, dispatch, listeners };
};

describe('relayEscapeToParent', () => {
  it('does nothing in a page that is not framed, such as the toolbar popup', () => {
    const { win, listeners } = fakeWindow(false);

    relayEscapeToParent(win);

    expect(listeners).toHaveLength(0);
  });

  it('tells the framing page about Escape, addressed to its own origin only', () => {
    const { win, parent, press } = fakeWindow(true);
    relayEscapeToParent(win);

    press({ key: 'Escape' });

    expect(parent.postMessage).toHaveBeenCalledWith({ type: SETTINGS_CLOSE_MESSAGE }, ORIGIN);
  });

  it('stays quiet for other keys, a modified Escape, or one already handled', () => {
    const { win, parent, press, dispatch } = fakeWindow(true);
    relayEscapeToParent(win);

    press({ key: 'Enter' });
    press({ key: 'Escape', ctrlKey: true });
    press({ key: 'Escape', altKey: true });
    const handled = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
    handled.preventDefault();
    dispatch(handled);

    expect(parent.postMessage).not.toHaveBeenCalled();
  });
});

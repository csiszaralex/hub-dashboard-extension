import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const CLOSE = { type: 'hub:close-settings' };

const renderModal = async () => {
  await import('../i18n/i18n');
  const { SettingsModal } = await import('./SettingsModal');
  const onClose = vi.fn();
  render(<SettingsModal onClose={onClose} />);
  const dialog = screen.getByRole('dialog', { name: 'Settings' });
  const frame = dialog.querySelector('iframe')!;
  return { onClose, dialog, frame };
};

describe('SettingsModal', () => {
  it('frames the settings page in a named dialog', async () => {
    const { frame } = await renderModal();

    expect(frame.getAttribute('src')).toBe('popup.html');
  });

  it('closes on its close button', async () => {
    const { onClose } = await renderModal();

    fireEvent.click(screen.getByRole('button', { name: 'Close settings' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on a click on the backdrop, but not on one inside the panel', async () => {
    const { onClose, dialog } = await renderModal();

    fireEvent.click(dialog);
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(dialog.parentElement!);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on Escape pressed on the page, and claims the press', async () => {
    const { onClose, dialog } = await renderModal();

    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    dialog.dispatchEvent(event);

    expect(onClose).toHaveBeenCalledTimes(1);
    // Claimed, so the welcome card's own Escape listener leaves itself open.
    expect(event.defaultPrevented).toBe(true);
  });

  it('closes when the framed page relays Escape', async () => {
    const { onClose, frame } = await renderModal();

    window.dispatchEvent(
      new MessageEvent('message', {
        data: CLOSE,
        origin: location.origin,
        source: frame.contentWindow,
      }),
    );

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('ignores the same message from another origin or another window', async () => {
    const { onClose, frame } = await renderModal();

    window.dispatchEvent(
      new MessageEvent('message', {
        data: CLOSE,
        origin: 'https://example.com',
        source: frame.contentWindow,
      }),
    );
    window.dispatchEvent(
      new MessageEvent('message', { data: CLOSE, origin: location.origin, source: window }),
    );

    expect(onClose).not.toHaveBeenCalled();
  });
});

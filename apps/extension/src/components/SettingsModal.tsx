import { X } from 'lucide-react';
import { useEffect, useRef, type KeyboardEvent, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { SETTINGS_CLOSE_MESSAGE } from '../utils/settingsDialog';

interface Props {
  onClose: () => void;
}

/**
 * The settings, opened over the new tab page instead of in a tab of their own.
 *
 * It frames `popup.html` rather than rendering the sections here: the page is
 * the same origin, so `chrome.storage`, the Google sign-in and the Memos
 * permission request work inside the frame exactly as in the toolbar popup,
 * and the widgets behind it react to each save through their storage
 * listeners. The frame is as wide as the toolbar popup (its body is `w-85`)
 * but takes the screen's height rather than the popup's 600 px cap; a tab
 * taller than that scrolls inside the frame (`overflow-y-auto` on that body,
 * over `index.css`'s `overflow-hidden`, which would otherwise clip it).
 *
 * Closing removes the frame, which fires `pagehide` in its document; that is
 * one of the moments `useDraftSetting` writes a pending edit, so text typed
 * just before closing is not lost.
 */
export const SettingsModal = ({ onClose }: Props) => {
  const { t } = useTranslation();
  const dialogRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);

  // Focus goes in on open and back to the button that opened it on close.
  useEffect(() => {
    const previous = document.activeElement;
    dialogRef.current?.focus();
    return () => {
      if (previous instanceof HTMLElement && previous !== document.body && previous.isConnected) {
        previous.focus();
      }
    };
  }, []);

  // Escape pressed inside the frame never reaches this window; the framed page
  // relays it (`relayEscapeToParent`). Only that frame, from this origin, counts.
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== location.origin) return;
      if (!frameRef.current || event.source !== frameRef.current.contentWindow) return;
      if ((event.data as { type?: unknown } | null)?.type === SETTINGS_CLOSE_MESSAGE) onClose();
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [onClose]);

  // Claimed with `preventDefault`, so `WelcomeCard`'s window listener, which
  // skips a handled press, does not close the card along with the dialog.
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Escape' || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    onClose();
  };

  const closeFromBackdrop = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) onClose();
  };

  return (
    <div
      className='fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm'
      onClick={closeFromBackdrop}
    >
      <div
        ref={dialogRef}
        role='dialog'
        aria-modal
        aria-label={t('app.openSettings')}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        className='relative flex flex-col glass-subtle shadow-2xl overflow-hidden outline-none'
      >
        <div className='flex justify-end px-2 pt-2'>
          <button
            type='button'
            onClick={onClose}
            className='cursor-pointer p-1 text-white/40 hover:text-white transition-colors'
            title={t('app.closeSettings')}
            aria-label={t('app.closeSettings')}
          >
            <X className='w-4 h-4' />
          </button>
        </div>
        <iframe
          ref={frameRef}
          src='popup.html'
          title={t('app.openSettings')}
          className='block border-0 w-85 h-[min(56rem,calc(100vh-6rem))]'
        />
      </div>
    </div>
  );
};

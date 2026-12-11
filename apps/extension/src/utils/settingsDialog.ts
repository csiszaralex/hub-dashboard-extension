/**
 * The settings page (`popup.html`) runs in three places: the toolbar popup,
 * the options tab from chrome://extensions, and framed in `SettingsModal` on
 * the new tab page. Only the last has a page around it to close.
 *
 * A key pressed while focus is inside an iframe is delivered to the frame's
 * document and never reaches the parent window, so the dialog cannot hear
 * Escape there on its own: the framed page tells it, with this message.
 */
export const SETTINGS_CLOSE_MESSAGE = 'hub:close-settings';

/**
 * Relays Escape from the framed settings page to the page framing it.
 *
 * A no-op unless the page is framed. Addressed to the page's own origin, so
 * the message can only reach the extension's own new tab page; the receiver
 * checks the origin and the source as well.
 */
export const relayEscapeToParent = (win: Window = window): void => {
  if (win.parent === win) return;

  win.addEventListener('keydown', (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    win.parent.postMessage({ type: SETTINGS_CLOSE_MESSAGE }, win.location.origin);
  });
};

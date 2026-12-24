const NAVIGATION_KEYS = new Set(['Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

/** Notes on <html> whether the keyboard or a pointer was used last. The focus ring depends on it. */
export function trackInputMode(): void {
  const root = document.documentElement;
  root.dataset.input = 'pointer';
  window.addEventListener('pointerdown', () => (root.dataset.input = 'pointer'), true);
  window.addEventListener(
    'keydown',
    (e) => {
      if (NAVIGATION_KEYS.has(e.key)) root.dataset.input = 'keyboard';
    },
    true,
  );
}

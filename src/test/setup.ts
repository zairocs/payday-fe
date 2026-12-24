import '@testing-library/jest-dom/vitest';
import { vi } from 'vitest';

// Recent Node versions hide jsdom's localStorage, which the mock API writes to.
if (typeof localStorage === 'undefined') {
  const stored = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
    removeItem: (key: string) => void stored.delete(key),
    clear: () => stored.clear(),
  });
}

// jsdom lacks these browser features, which Radix dropdowns and popovers call.
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.scrollIntoView ??= () => {};
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

import '@testing-library/jest-dom/vitest';
import { vi } from 'vitest';

// A test that forgets to stub an API call fails at once instead of reaching for a server.
vi.stubGlobal('fetch', () => Promise.reject(new Error('This API call isn’t stubbed')));

// Recent Node versions hide jsdom's localStorage, which some screens save choices to.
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

// jsdom has no layout, which the one-time code input asks about.
document.elementFromPoint ??= () => null;

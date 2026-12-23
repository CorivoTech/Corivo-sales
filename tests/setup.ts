import '@testing-library/jest-dom/vitest';

// jsdom lacks matchMedia; provide a minimal stub for responsive components.
if (!window.matchMedia) {
  window.matchMedia = (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }) as MediaQueryList;
}

Object.defineProperty(window, 'scrollTo', { value: () => {}, writable: true });

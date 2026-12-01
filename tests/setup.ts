import 'fake-indexeddb/auto';
import { configure } from '@testing-library/dom';

// Janela realista para findBy*/waitFor em CI (2 vCPUs): a asserção continua
// estrita — apenas o tempo máximo de espera por elementos assíncronos sobe de
// 1s (omissão do Testing Library) para 8s. Elimina flakes de carga sem
// enfraquecer expectativas.
configure({ asyncUtilTimeout: 8000 });

// jsdom lacks IntersectionObserver; report observed elements as intersecting so
// whileInView animations and viewport guards run deterministically in tests.
class MockIntersectionObserver {
  readonly root = null;
  readonly rootMargin = '0px';
  readonly thresholds = [0];
  private readonly callback: IntersectionObserverCallback;

  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
  }

  observe(target: Element) {
    const entry = {
      isIntersecting: true,
      target,
      intersectionRatio: 1,
      boundingClientRect: target.getBoundingClientRect(),
      intersectionRect: target.getBoundingClientRect(),
      rootBounds: null,
      time: Date.now(),
    } as unknown as IntersectionObserverEntry;
    this.callback([entry], this as unknown as IntersectionObserver);
  }

  unobserve() {}
  disconnect() {}
  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
}

if (typeof globalThis.IntersectionObserver === 'undefined') {
  globalThis.IntersectionObserver = MockIntersectionObserver as unknown as typeof IntersectionObserver;
}

import type { EffectScope } from 'vue';

import { effectScope, nextTick } from 'vue';

import { afterEach, describe, expect, it } from 'vitest';

import { useIsMobile } from '../../use-mobile-viewport/use-is-mobile';

interface HappyDomApi {
  happyDOM: { setViewport: (viewport: { width: number }) => void };
}

function hasHappyDom(value: Window): value is HappyDomApi & Window {
  return 'happyDOM' in value;
}

function setWidth(width: number): void {
  if (!hasHappyDom(window)) throw new Error('happy-dom window expected');
  window.happyDOM.setViewport({ width });
}

describe('useIsMobile', () => {
  const scopes: EffectScope[] = [];
  const initialWidth = window.innerWidth;

  afterEach(() => {
    for (const scope of scopes.splice(0)) scope.stop();
    setWidth(initialWidth);
  });

  function mount() {
    const scope = effectScope();
    scopes.push(scope);
    const isMobile = scope.run(() => useIsMobile());
    if (!isMobile) throw new Error('isMobile scope did not start');
    return isMobile;
  }

  it('treats widths below 768px as mobile', () => {
    setWidth(767);
    expect(mount().value).toBe(true);
  });

  it('treats 768px and wider as desktop', () => {
    setWidth(768);
    expect(mount().value).toBe(false);
  });

  it('updates when the viewport crosses the breakpoint', async () => {
    setWidth(1024);
    const isMobile = mount();

    setWidth(375);
    await nextTick();
    expect(isMobile.value).toBe(true);

    setWidth(1024);
    await nextTick();
    expect(isMobile.value).toBe(false);
  });
});

import type { EffectScope } from 'vue';

import type { UsePreventPageScrollOptions } from '../../use-mobile-viewport/use-prevent-page-scroll';

import { effectScope, nextTick, ref } from 'vue';

import { afterEach, describe, expect, it } from 'vitest';

import { usePreventPageScroll } from '../../use-mobile-viewport/use-prevent-page-scroll';

describe('usePreventPageScroll', () => {
  const scopes: EffectScope[] = [];
  const elements: HTMLElement[] = [];

  afterEach(() => {
    for (const scope of scopes.splice(0)) scope.stop();
    for (const el of elements.splice(0)) el.remove();
  });

  function mount(options: UsePreventPageScrollOptions = {}) {
    const scope = effectScope();
    scopes.push(scope);
    scope.run(() => usePreventPageScroll(options));
    return scope;
  }

  function element(parent: HTMLElement = document.body): HTMLDivElement {
    const el = document.createElement('div');
    parent.append(el);
    if (parent === document.body) elements.push(el);
    return el;
  }

  /** An element whose content is taller and wider than its box. */
  function overflowing(style: Partial<CSSStyleDeclaration>): HTMLDivElement {
    const el = element();
    Object.assign(el.style, style);
    Object.defineProperties(el, {
      clientHeight: { value: 200 },
      clientWidth: { value: 200 },
      scrollHeight: { value: 400 },
      scrollWidth: { value: 400 },
    });
    return el;
  }

  /** Dispatches a touchmove and reports whether the page scroll was blocked. */
  function touchMove(target: Element, fingers = 1): boolean {
    const touches = Array.from(
      { length: fingers },
      (_, identifier) => new Touch({ identifier, target }),
    );
    const event = new TouchEvent('touchmove', {
      bubbles: true,
      cancelable: true,
      touches,
    });
    target.dispatchEvent(event);
    return event.defaultPrevented;
  }

  it('blocks a single-finger drag on content that cannot scroll', () => {
    mount();

    expect(touchMove(element())).toBe(true);
    expect(touchMove(document.body)).toBe(true);
  });

  it('lets an overflowing scroll container scroll on either axis', () => {
    mount();

    expect(touchMove(element(overflowing({ overflowY: 'auto' })))).toBe(false);
    expect(touchMove(overflowing({ overflowX: 'scroll' }))).toBe(false);
  });

  it('blocks a scroll container whose content fits, or that hides overflow', () => {
    mount();
    const fitsY = element();
    fitsY.style.overflowY = 'auto';
    const fitsX = element();
    fitsX.style.overflowX = 'auto';

    expect(touchMove(element(fitsY))).toBe(true);
    expect(touchMove(element(fitsX))).toBe(true);
    expect(touchMove(overflowing({ overflow: 'hidden' }))).toBe(true);
  });

  it('lets multi-finger gestures such as pinch zoom through', () => {
    mount();

    expect(touchMove(element(), 2)).toBe(false);
  });

  it('stops blocking while disabled and after the scope stops', async () => {
    const enabled = ref(true);
    const scope = mount({ enabled });
    const content = element();
    expect(touchMove(content)).toBe(true);

    enabled.value = false;
    await nextTick();
    expect(touchMove(content)).toBe(false);

    enabled.value = true;
    await nextTick();
    expect(touchMove(content)).toBe(true);

    scope.stop();
    expect(touchMove(content)).toBe(false);
  });
});

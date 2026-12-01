import type { ConfigurableWindow } from '@vueuse/core';

import type { MaybeRefOrGetter } from 'vue';

import { toValue } from 'vue';

import { defaultWindow, useEventListener } from '@vueuse/core';

const SCROLLABLE_OVERFLOW = /auto|scroll/;

export interface UsePreventPageScrollOptions extends ConfigurableWindow {
  /**
   * Defaults to `true`, which blocks page scrolling on every touch device,
   * including tablets and touch laptops. When false, the listener is removed.
   * Usually `useIsMobile()`.
   */
  enabled?: MaybeRefOrGetter<boolean>;
}

/**
 * Blocks single-finger page scrolling, so a fixed full-screen mobile layout
 * neither rubber-bands nor drags the browser toolbar.
 *
 * A touch inside an element below `document.body` that can scroll on either
 * axis (`overflow` auto or scroll, with overflowing content) still scrolls
 * it. Gestures with more than one finger, such as pinch zoom, pass through.
 * The listener is removed when the effect scope stops.
 *
 * @example
 * const isMobile = useIsMobile()
 * usePreventPageScroll({ enabled: isMobile })
 */
export function usePreventPageScroll(
  options: UsePreventPageScrollOptions = {},
): void {
  const { window = defaultWindow, enabled = true } = options;

  const onTouchMove = (event: TouchEvent): void => {
    if (!window || event.touches.length !== 1) return;
    const { body } = window.document;
    for (
      let element = event.target instanceof Element ? event.target : null;
      element && element !== body;
      element = element.parentElement
    ) {
      if (canScroll(window, element)) return;
    }
    event.preventDefault();
  };

  useEventListener(
    () => (toValue(enabled) ? window?.document : undefined),
    'touchmove',
    onTouchMove,
    { passive: false },
  );
}

function canScroll(window: Window, element: Element): boolean {
  const { overflowX, overflowY } = window.getComputedStyle(element);
  return (
    (SCROLLABLE_OVERFLOW.test(overflowY) &&
      element.scrollHeight > element.clientHeight) ||
    (SCROLLABLE_OVERFLOW.test(overflowX) &&
      element.scrollWidth > element.clientWidth)
  );
}

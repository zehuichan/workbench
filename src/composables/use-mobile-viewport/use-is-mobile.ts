import type { ConfigurableWindow } from '@vueuse/core';

import type { ComputedRef } from 'vue';

import { useMediaQuery } from '@vueuse/core';

export type UseIsMobileOptions = ConfigurableWindow;

/**
 * Whether the viewport is narrower than 768px, the mobile breakpoint in
 * DESIGN.md. Updates when the viewport crosses the breakpoint; without a
 * window (SSR) the value is `false`.
 *
 * @example
 * const isMobile = useIsMobile()
 * usePreventPageScroll({ enabled: isMobile })
 */
export function useIsMobile(
  options: UseIsMobileOptions = {},
): ComputedRef<boolean> {
  return useMediaQuery('not all and (min-width: 768px)', options);
}

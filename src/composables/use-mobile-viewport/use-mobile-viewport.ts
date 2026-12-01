import type { ConfigurableWindow } from '@vueuse/core';

import type { MaybeRefOrGetter } from 'vue';

import { toValue, watch } from 'vue';

import { defaultWindow } from '@vueuse/core';

const VIEWPORT_HEIGHT = '--mobile-viewport-height';
const VIEWPORT_TOP = '--mobile-viewport-top';
/** Input types that never open the soft keyboard. */
const NON_TEXT_INPUT_TYPES = [
  'button',
  'checkbox',
  'color',
  'file',
  'hidden',
  'image',
  'radio',
  'range',
  'reset',
  'submit',
];
const TEXT_ENTRY_SELECTOR = `textarea, input:not(${NON_TEXT_INPUT_TYPES.map((type) => `[type="${type}"]`).join(', ')})`;

export interface UseMobileViewportOptions extends ConfigurableWindow {
  /**
   * Defaults to `true`, which follows the viewport at every width. When false,
   * listeners are removed and both CSS variables are cleared. Usually
   * `useIsMobile()`.
   */
  enabled?: MaybeRefOrGetter<boolean>;
  /**
   * Focused elements that open the soft keyboard, anywhere in the document.
   * While focus is elsewhere the CSS variables stay unset. Defaults to
   * `textarea` and every `input` except button, checkbox, color, file,
   * hidden, image, radio, range, reset, and submit types. Read when the frame
   * binds; an invalid selector throws then.
   */
  inputSelector?: string;
}

export interface UseMobileViewportReturn {
  /**
   * `height` for the frame: `var(--mobile-viewport-height, 100dvh)`. Browsers
   * without `dvh` need `--mobile-viewport-height: 100vh` on the frame under
   * `@supports not (height: 100dvh)`; the inline value overrides it while an
   * input has focus.
   */
  height: string;
  /** `top` for the frame: `var(--mobile-viewport-top, 0px)`. */
  top: string;
}

/**
 * Keeps a fixed full-height frame inside the visual viewport while the soft
 * keyboard is open, so its header and input stay visible.
 *
 * While a matching element has focus, writes the visual viewport height and
 * offset to `--mobile-viewport-height` and `--mobile-viewport-top` on the
 * frame; descendants may read the same variables. When focus leaves every
 * matching element, the variables clear on the next animation frame without
 * waiting for the browser's resize after the keyboard closes. While pinch
 * zoomed, the variables keep their values, even after focus leaves, until a
 * viewport event at scale 1. Without `window.visualViewport`, the height is
 * `window.innerHeight` and the top is `0px`. The frame never re-renders
 * through Vue for these updates.
 *
 * Rebinds when `target` or `enabled` changes; listeners are removed and the
 * variables cleared when the effect scope stops.
 *
 * @param target Frame that receives the CSS variables, usually a template ref.
 *
 * @example
 * const frame = useTemplateRef('frame')
 * const isMobile = useIsMobile()
 * const { height, top } = useMobileViewport(frame, { enabled: isMobile })
 * // <div ref="frame" :style="isMobile
 * //   ? { position: 'fixed', insetInline: 0, top, height } : undefined">
 */
export function useMobileViewport(
  target: MaybeRefOrGetter<HTMLElement | null | undefined>,
  options: UseMobileViewportOptions = {},
): UseMobileViewportReturn {
  const {
    window = defaultWindow,
    enabled = true,
    inputSelector = TEXT_ENTRY_SELECTOR,
  } = options;

  watch(
    [() => toValue(target), () => toValue(enabled)],
    ([frame, active], _, onCleanup) => {
      if (!window || !frame || !active) return;
      onCleanup(bindFrame(window, frame, inputSelector));
    },
    { immediate: true, flush: 'post' },
  );

  return {
    height: `var(${VIEWPORT_HEIGHT}, 100dvh)`,
    top: `var(${VIEWPORT_TOP}, 0px)`,
  };
}

function bindFrame(
  window: Window,
  frame: HTMLElement,
  inputSelector: string,
): () => void {
  const { document, visualViewport: viewport } = window;
  let animationFrame = 0;

  const isEditing = (): boolean =>
    document.activeElement?.matches(inputSelector) === true;

  const reset = (): void => {
    frame.style.removeProperty(VIEWPORT_HEIGHT);
    frame.style.removeProperty(VIEWPORT_TOP);
  };

  const update = (): void => {
    if (viewport && viewport.scale !== 1) return;
    if (!isEditing()) {
      reset();
      return;
    }
    const height = viewport ? viewport.height : window.innerHeight;
    const top = viewport ? viewport.offsetTop : 0;
    frame.style.setProperty(VIEWPORT_HEIGHT, `${height}px`);
    frame.style.setProperty(VIEWPORT_TOP, `${top}px`);
  };

  const scheduleFrame = (): void => {
    window.cancelAnimationFrame(animationFrame);
    animationFrame = window.requestAnimationFrame(update);
  };

  // Update now to track the keyboard animation, then again next frame
  // because Safari reports the settled viewport late.
  const schedule = (): void => {
    update();
    scheduleFrame();
  };

  const onFocusIn = (): void => {
    if (isEditing()) schedule();
  };

  update();
  viewport?.addEventListener('resize', schedule);
  viewport?.addEventListener('scroll', schedule);
  window.addEventListener('resize', schedule);
  document.addEventListener('focusin', onFocusIn);
  // Wait for focus to settle: moving between inputs or tapping a button
  // must not flash the full-height layout.
  document.addEventListener('focusout', scheduleFrame);

  return () => {
    window.cancelAnimationFrame(animationFrame);
    viewport?.removeEventListener('resize', schedule);
    viewport?.removeEventListener('scroll', schedule);
    window.removeEventListener('resize', schedule);
    document.removeEventListener('focusin', onFocusIn);
    document.removeEventListener('focusout', scheduleFrame);
    reset();
  };
}

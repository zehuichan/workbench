import type { EffectScope, MaybeRefOrGetter } from 'vue';

import type { UseMobileViewportOptions } from '../../use-mobile-viewport/use-mobile-viewport';

import { effectScope, nextTick, ref, shallowRef } from 'vue';

import { afterEach, describe, expect, it } from 'vitest';

import { useMobileViewport } from '../../use-mobile-viewport/use-mobile-viewport';
import { createWindowStub } from '../helpers/window-stub';

class FakeVisualViewport extends EventTarget implements VisualViewport {
  height = 800;
  offsetLeft = 0;
  offsetTop = 0;
  onresize = null;
  onscroll = null;
  pageLeft = 0;
  pageTop = 0;
  scale = 1;
  width = 375;

  /** Simulates the soft keyboard, scrolling, or pinch zoom moving the viewport. */
  change(
    next: { height?: number; offsetTop?: number; scale?: number },
    type: 'resize' | 'scroll' = 'resize',
  ): void {
    Object.assign(this, next);
    this.dispatchEvent(new Event(type));
  }
}

describe('useMobileViewport', () => {
  const scopes: EffectScope[] = [];
  const elements: HTMLElement[] = [];

  afterEach(() => {
    for (const scope of scopes.splice(0)) scope.stop();
    for (const el of elements.splice(0)) el.remove();
  });

  function append<K extends keyof HTMLElementTagNameMap>(
    parent: HTMLElement,
    tag: K,
  ): HTMLElementTagNameMap[K] {
    const el = document.createElement(tag);
    parent.append(el);
    return el;
  }

  function createFrame(): HTMLDivElement {
    const frame = document.createElement('div');
    document.body.append(frame);
    elements.push(frame);
    return frame;
  }

  function run(
    target: MaybeRefOrGetter<HTMLElement | null>,
    options: Omit<UseMobileViewportOptions, 'window'> & {
      visualViewport?: null | VisualViewport;
    } = {},
  ) {
    const { visualViewport = new FakeVisualViewport(), ...rest } = options;
    const { window: view } = createWindowStub({ visualViewport });
    const scope = effectScope();
    scopes.push(scope);
    const result = scope.run(() =>
      useMobileViewport(target, { ...rest, window: view }),
    );
    if (!result) throw new Error('viewport scope did not start');
    return { result, scope };
  }

  function mount(options: Parameters<typeof run>[1] = {}) {
    const frame = createFrame();
    return { frame, ...run(() => frame, options) };
  }

  function read(frame: HTMLElement) {
    return {
      height: frame.style.getPropertyValue('--mobile-viewport-height'),
      top: frame.style.getPropertyValue('--mobile-viewport-top'),
    };
  }

  const unset = { height: '', top: '' };

  async function frameTick(): Promise<void> {
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }

  it('returns CSS values that fall back to the full dynamic viewport', () => {
    const { result } = mount();

    expect(result).toEqual({
      height: 'var(--mobile-viewport-height, 100dvh)',
      top: 'var(--mobile-viewport-top, 0px)',
    });
  });

  it('follows the visual viewport while an input has focus', () => {
    const viewport = new FakeVisualViewport();
    const { frame } = mount({ visualViewport: viewport });
    const textarea = append(frame, 'textarea');

    expect(read(frame)).toEqual(unset);

    textarea.focus();
    expect(read(frame)).toEqual({ height: '800px', top: '0px' });

    viewport.change({ height: 420, offsetTop: 36 });
    expect(read(frame)).toEqual({ height: '420px', top: '36px' });

    viewport.change({ offsetTop: 120 }, 'scroll');
    expect(read(frame)).toEqual({ height: '420px', top: '120px' });
  });

  it('rereads the viewport a frame after it changes', async () => {
    const viewport = new FakeVisualViewport();
    const { frame } = mount({ visualViewport: viewport });
    append(frame, 'textarea').focus();

    viewport.change({ height: 420 });
    viewport.height = 380;
    expect(read(frame)).toEqual({ height: '420px', top: '0px' });

    await frameTick();
    expect(read(frame)).toEqual({ height: '380px', top: '0px' });
  });

  it('binds a template ref once it is set and follows element swaps', async () => {
    const target = shallowRef<HTMLElement | null>(null);
    run(target);
    const first = createFrame();
    const second = createFrame();
    append(first, 'textarea').focus();

    target.value = first;
    await nextTick();
    expect(read(first)).toEqual({ height: '800px', top: '0px' });

    target.value = second;
    await nextTick();
    expect(read(first)).toEqual(unset);
    expect(read(second)).toEqual({ height: '800px', top: '0px' });

    target.value = null;
    await nextTick();
    expect(read(second)).toEqual(unset);
  });

  it('clears a frame after focus leaves, but not when it moves to another input', async () => {
    const { frame } = mount();
    const first = append(frame, 'input');
    const second = append(frame, 'textarea');

    first.focus();
    second.focus();
    await frameTick();
    expect(read(frame)).toEqual({ height: '800px', top: '0px' });

    second.blur();
    expect(read(frame)).toEqual({ height: '800px', top: '0px' });
    await frameTick();
    expect(read(frame)).toEqual(unset);
  });

  it('ignores controls that do not open the soft keyboard', () => {
    const { frame } = mount();
    const controls: HTMLElement[] = ['checkbox', 'radio', 'file', 'range'].map(
      (type) => {
        const input = append(frame, 'input');
        input.type = type;
        return input;
      },
    );
    controls.push(append(frame, 'button'));

    for (const control of controls) {
      control.focus();
      expect(read(frame)).toEqual(unset);
    }

    const search = append(frame, 'input');
    search.type = 'search';
    search.focus();
    expect(read(frame)).toEqual({ height: '800px', top: '0px' });
  });

  it('honors a custom input selector', () => {
    const { frame } = mount({ inputSelector: '[contenteditable]' });
    const editor = append(frame, 'div');
    editor.contentEditable = 'true';
    editor.tabIndex = 0;
    const input = append(frame, 'input');

    input.focus();
    expect(read(frame)).toEqual(unset);
    editor.focus();
    expect(read(frame)).toEqual({ height: '800px', top: '0px' });
  });

  it('keeps the current values during pinch zoom', () => {
    const viewport = new FakeVisualViewport();
    const { frame } = mount({ visualViewport: viewport });
    append(frame, 'textarea').focus();

    viewport.change({ height: 300, offsetTop: 120, scale: 2 });
    expect(read(frame)).toEqual({ height: '800px', top: '0px' });

    viewport.change({ height: 500, offsetTop: 0, scale: 1 });
    expect(read(frame)).toEqual({ height: '500px', top: '0px' });
  });

  it('uses the window height without a visual viewport', () => {
    const { frame } = mount({ visualViewport: null });

    append(frame, 'textarea').focus();
    expect(read(frame)).toEqual({
      height: `${window.innerHeight}px`,
      top: '0px',
    });
  });

  it('unbinds and clears while disabled, then rebinds', async () => {
    const enabled = ref(true);
    const viewport = new FakeVisualViewport();
    const { frame } = mount({ enabled, visualViewport: viewport });
    append(frame, 'textarea').focus();
    expect(read(frame)).toEqual({ height: '800px', top: '0px' });

    enabled.value = false;
    await nextTick();
    expect(read(frame)).toEqual(unset);
    viewport.change({ height: 400 });
    expect(read(frame)).toEqual(unset);

    enabled.value = true;
    await nextTick();
    expect(read(frame)).toEqual({ height: '400px', top: '0px' });
  });

  it('unbinds and clears when the scope stops', () => {
    const viewport = new FakeVisualViewport();
    const { frame, scope } = mount({ visualViewport: viewport });
    append(frame, 'textarea').focus();

    scope.stop();
    expect(read(frame)).toEqual(unset);
    viewport.change({ height: 400 });
    expect(read(frame)).toEqual(unset);
  });
});

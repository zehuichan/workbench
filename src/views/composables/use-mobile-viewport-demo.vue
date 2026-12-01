<script setup lang="ts">
import { ref, shallowRef, useTemplateRef } from 'vue';

import { useMutationObserver } from '@vueuse/core';

import DemoApiTable from '@/components/demo/demo-api-table.vue';
import DemoBlock from '@/components/demo/demo-block.vue';
import DemoCode from '@/components/demo/demo-code.vue';
import DemoPage from '@/components/demo/demo-page.vue';
import {
  useIsMobile,
  useMobileViewport,
  usePreventPageScroll,
} from '@/composables';

defineOptions({ name: 'UseMobileViewportDemo' });

const frame = useTemplateRef('frame');
const isMobile = useIsMobile();
const followViewport = ref(true);
const preventPageScroll = ref(false);
const message = ref('');

usePreventPageScroll({ enabled: preventPageScroll });
useMobileViewport(frame, { enabled: followViewport });

const viewportHeight = shallowRef('');
const viewportTop = shallowRef('');

useMutationObserver(
  frame,
  () => {
    if (!frame.value) return;
    const { style } = frame.value;
    viewportHeight.value = style.getPropertyValue('--mobile-viewport-height');
    viewportTop.value = style.getPropertyValue('--mobile-viewport-top');
  },
  { attributeFilter: ['style'] },
);

const scriptDemo = `import { useTemplateRef } from 'vue'
import {
  useIsMobile,
  useMobileViewport,
  usePreventPageScroll,
} from '@/composables'

const frame = useTemplateRef('frame')
const isMobile = useIsMobile()
usePreventPageScroll({ enabled: isMobile })
const { height, top } = useMobileViewport(frame, { enabled: isMobile })`;

const templateDemo = `<!-- 移动端整页固定，高度跟随键盘弹出后的可见区域 -->
<div
  ref="frame"
  :style="isMobile ? { position: 'fixed', insetInline: 0, top, height } : undefined"
>
  <header>顶栏</header>
  <!-- 整页不再滚动，内部滚动区照常滑动 -->
  <main style="overflow-y: auto">消息列表</main>
  <!-- 后代可直接读同名变量 -->
  <footer style="max-height: calc(var(--mobile-viewport-height, 100dvh) - 120px)">
    <textarea />
  </footer>
</div>`;
</script>

<template>
  <DemoPage width="wide">
    <template #description>
      移动端整页固定布局的一套 composable：<code>useIsMobile</code>
      判断是否按移动端布局；<code>usePreventPageScroll</code>
      阻止整页滚动，保留内部滚动区和双指缩放；<code>useMobileViewport</code>
      在软键盘弹出后让外框跟随视觉视口，顶栏和输入框留在可见区域。后两个的
      <code>enabled</code> 通常都传 <code>useIsMobile()</code>。
    </template>

    <template #api>
      <DemoApiTable title="useIsMobile(options?)">
        <tr>
          <td><code>window</code></td>
          <td><code>Window</code></td>
          <td>
            默认 <code>defaultWindow</code>；SSR 下返回 <code>false</code>。
          </td>
        </tr>
        <tr>
          <td>返回值</td>
          <td><code>ComputedRef&lt;boolean&gt;</code></td>
          <td>视口窄于 768px 时为 <code>true</code>，跨过断点时更新。</td>
        </tr>
      </DemoApiTable>

      <DemoApiTable title="usePreventPageScroll(options?)">
        <tr>
          <td><code>enabled</code></td>
          <td><code>MaybeRefOrGetter&lt;boolean&gt;</code></td>
          <td>默认 <code>true</code>。为 false 时移除 touchmove 监听。</td>
        </tr>
        <tr>
          <td><code>window</code></td>
          <td><code>Window</code></td>
          <td>默认 <code>defaultWindow</code>；SSR 下不做任何事。</td>
        </tr>
        <tr>
          <td>行为</td>
          <td>—</td>
          <td>
            单指滑动时，若触点到 <code>body</code>
            之间没有能滚动的元素（overflow 为 auto / scroll
            且内容溢出），阻止默认行为；多指手势放行。
          </td>
        </tr>
      </DemoApiTable>

      <DemoApiTable title="useMobileViewport(target, options?)">
        <tr>
          <td><code>target</code></td>
          <td>
            <code>MaybeRefOrGetter&lt;HTMLElement | null | undefined&gt;</code>
          </td>
          <td>必填。接收 CSS 变量的外框，通常是模板 ref。</td>
        </tr>
        <tr>
          <td><code>enabled</code></td>
          <td><code>MaybeRefOrGetter&lt;boolean&gt;</code></td>
          <td>默认 <code>true</code>。为 false 时移除监听并清除变量。</td>
        </tr>
        <tr>
          <td><code>inputSelector</code></td>
          <td><code>string</code></td>
          <td>
            默认 <code>textarea</code> 和文本类 <code>input</code>，排除
            checkbox、radio、file、range
            等不弹键盘的类型。聚焦这些元素才写变量；富文本编辑器可传
            <code>[contenteditable]</code>。
          </td>
        </tr>
        <tr>
          <td><code>window</code></td>
          <td><code>Window</code></td>
          <td>
            默认 <code>defaultWindow</code>；SSR 下不做任何事。没有
            <code>visualViewport</code> 时高度取 <code>innerHeight</code>。
          </td>
        </tr>
        <tr>
          <td>返回值</td>
          <td><code>{ height, top }</code></td>
          <td>
            <code>var(--mobile-viewport-height, 100dvh)</code> 和
            <code>var(--mobile-viewport-top, 0px)</code>，绑到外框的
            <code>height</code> / <code>top</code>。
          </td>
        </tr>
      </DemoApiTable>
    </template>

    <DemoBlock>
      <template #hint>
        聚焦下方输入框后变量写入，点按钮、开关或页面空白处后清除；在手机上打开本页，弹出键盘后高度会缩小。整页滚动拦截只对触摸生效，开启后手机上只能滑动内部滚动区，所以默认关闭。把窗口拉过
        768px 可看到 <code>isMobile</code> 变化。
      </template>

      <div class="demo__toolbar">
        <label class="demo__control">
          <span>useMobileViewport</span>
          <el-switch v-model="followViewport" />
        </label>
        <label class="demo__control">
          <span>usePreventPageScroll</span>
          <el-switch v-model="preventPageScroll" />
        </label>
      </div>

      <p class="demo__status">
        <code>isMobile</code>：{{ isMobile }}
        <br />
        <code>--mobile-viewport-height</code>：{{ viewportHeight || '未设置' }}
        <br />
        <code>--mobile-viewport-top</code>：{{ viewportTop || '未设置' }}
      </p>

      <div ref="frame" class="demo__panel">
        <div class="demo__panel-title">外框</div>
        <el-input
          v-model="message"
          type="textarea"
          :rows="3"
          placeholder="聚焦这里"
        />
        <el-button class="mt-3" size="small">聚焦按钮不写变量</el-button>
      </div>
    </DemoBlock>

    <DemoBlock title="代码演示">
      <DemoCode :code="scriptDemo" lang="ts" title="script" />
      <DemoCode class="mt-3" :code="templateDemo" lang="vue" title="template" />
    </DemoBlock>
  </DemoPage>
</template>

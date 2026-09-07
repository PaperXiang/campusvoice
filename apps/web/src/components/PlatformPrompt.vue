<script setup lang="ts">
import { Close, Download, MoreFilled, Promotion } from '@element-plus/icons-vue';
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { useRoute } from 'vue-router';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const route = useRoute();
const deferredPrompt = shallowRef<BeforeInstallPromptEvent>();
const showWechat = ref(false);
const showInstall = ref(false);
const iosManual = ref(false);
let promptTimer: number | undefined;
const DISMISS_KEY = 'feedback-install-dismissed-at';

const canShowInstallButton = computed(
  () => Boolean(deferredPrompt.value || iosManual.value) && route.path !== '/admin',
);

function isStandalone() {
  const iosNavigator = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia('(display-mode: standalone)').matches || iosNavigator.standalone === true;
}

function wasRecentlyDismissed() {
  const value = Number(localStorage.getItem(DISMISS_KEY) ?? 0);
  return value > 0 && Date.now() - value < 3 * 24 * 60 * 60 * 1000;
}

function scheduleInstallPrompt() {
  if (route.path === '/admin' || isStandalone() || wasRecentlyDismissed()) return;
  window.clearTimeout(promptTimer);
  promptTimer = window.setTimeout(() => {
    showInstall.value = true;
  }, 1100);
}

function handleBeforeInstallPrompt(event: Event) {
  event.preventDefault();
  deferredPrompt.value = event as BeforeInstallPromptEvent;
  scheduleInstallPrompt();
}

function dismissInstall() {
  showInstall.value = false;
  localStorage.setItem(DISMISS_KEY, String(Date.now()));
}

async function installApp() {
  if (iosManual.value && !deferredPrompt.value) {
    dismissInstall();
    return;
  }
  if (!deferredPrompt.value) return;
  await deferredPrompt.value.prompt();
  const choice = await deferredPrompt.value.userChoice;
  if (choice.outcome === 'accepted') {
    showInstall.value = false;
    localStorage.removeItem(DISMISS_KEY);
  } else {
    dismissInstall();
  }
  deferredPrompt.value = undefined;
}

function handleInstalled() {
  showInstall.value = false;
  deferredPrompt.value = undefined;
  localStorage.removeItem(DISMISS_KEY);
}

onMounted(() => {
  const userAgent = navigator.userAgent;
  const inWechat = /MicroMessenger/i.test(userAgent);
  if (inWechat) {
    showWechat.value = true;
    return;
  }

  if (isStandalone()) return;
  const isiOS = /iPhone|iPad|iPod/i.test(userAgent);
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(userAgent);
  iosManual.value = isiOS && isMobile;
  window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  window.addEventListener('appinstalled', handleInstalled);
  if (iosManual.value) scheduleInstallPrompt();
});

watch(
  () => route.path,
  () => {
    showInstall.value = false;
    if (canShowInstallButton.value) scheduleInstallPrompt();
  },
);

onBeforeUnmount(() => {
  window.clearTimeout(promptTimer);
  window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  window.removeEventListener('appinstalled', handleInstalled);
});
</script>

<template>
  <Teleport to="body">
    <Transition name="platform-fade">
      <div v-if="showWechat" class="platform-backdrop platform-backdrop-top" role="dialog" aria-modal="true">
        <section class="platform-card wechat-card">
          <button class="platform-close" type="button" aria-label="关闭" @click="showWechat = false"><Close /></button>
          <div class="wechat-corner"><MoreFilled /></div>
          <div class="platform-icon"><Promotion /></div>
          <span class="platform-kicker">微信内打开</span>
          <h2>请使用系统浏览器打开</h2>
          <p>微信内置浏览器可能限制安装和部分文件功能。请点击右上角 <strong>···</strong>，选择“在浏览器打开”。</p>
          <div class="wechat-steps"><span>1. 点击右上角 ···</span><span>2. 选择在浏览器打开</span></div>
          <button class="platform-primary" type="button" @click="showWechat = false">我知道了</button>
        </section>
      </div>
    </Transition>

    <Transition name="platform-fade">
      <div v-if="showInstall" class="platform-backdrop" role="dialog" aria-modal="true">
        <section class="platform-card">
          <button class="platform-close" type="button" aria-label="以后再说" @click="dismissInstall"><Close /></button>
          <div class="platform-icon install-icon"><Download /></div>
          <span class="platform-kicker">快速访问</span>
          <h2>安装校园反馈墙到首页？</h2>
          <p v-if="iosManual">点击 Safari 底部的“分享”按钮，然后选择“添加到主屏幕”，以后可以像 App 一样直接打开。</p>
          <p v-else>安装后可从桌面直接进入反馈墙，不需要每次重新输入网址。</p>
          <div class="platform-actions">
            <button class="platform-secondary" type="button" @click="dismissInstall">以后再说</button>
            <button class="platform-primary" type="button" @click="installApp">{{ iosManual ? '我知道了' : '安装到首页' }}</button>
          </div>
        </section>
      </div>
    </Transition>

    <Transition name="install-fab">
      <button
        v-if="canShowInstallButton && !showInstall && !showWechat"
        class="install-floating"
        type="button"
        @click="showInstall = true"
      >
        <Download /> 安装到首页
      </button>
    </Transition>
  </Teleport>
</template>

<style scoped>
.platform-backdrop { position: fixed; inset: 0; z-index: 3000; padding: 20px; display: grid; place-items: center; background: rgba(28, 27, 23, .55); }
.platform-card { position: relative; width: min(430px, 100%); border: 1px solid var(--line); border-radius: var(--radius-lg); padding: 34px; text-align: center; color: var(--ink); background: white; box-shadow: var(--shadow-float); }
.platform-close { position: absolute; top: 14px; right: 14px; width: 36px; height: 36px; border: 0; border-radius: 50%; display: grid; place-items: center; color: var(--muted); background: #f3f1ea; transition: .16s ease; }
.platform-close:hover { color: var(--ink); background: #eae7df; }
.platform-icon { width: 66px; height: 66px; margin: 0 auto 20px; border-radius: var(--radius-md); display: grid; place-items: center; color: white; background: var(--brand); }
.platform-icon svg { width: 31px; height: 31px; }
.install-icon { color: var(--brand); background: var(--el-color-primary-light-8); }
.platform-kicker { color: var(--brand); font-size: 11px; font-weight: 700; letter-spacing: .16em; }
.platform-card h2 { margin: 9px 0 12px; font-size: 25px; letter-spacing: -.02em; font-weight: 700; }
.platform-card p { margin: 0; color: var(--muted); font-size: 14px; line-height: 1.8; }
.platform-actions { margin-top: 26px; display: grid; grid-template-columns: 1fr 1.35fr; gap: 10px; }
.platform-primary, .platform-secondary { min-height: 46px; border-radius: 10px; padding: 0 16px; font-weight: 650; transition: .16s ease; }
.platform-primary { border: 0; color: #fff; background: var(--brand); }
.platform-primary:hover { background: var(--brand-deep); }
.platform-secondary { border: 1px solid var(--line-strong); color: var(--muted); background: white; }
.platform-secondary:hover { color: var(--ink); border-color: var(--brand); }
.wechat-steps { margin: 20px 0; padding: 15px; border: 1px solid var(--line); border-radius: var(--radius-md); display: grid; gap: 8px; text-align: left; color: #46443d; background: #f6f5f1; font-size: 13px; }
.wechat-card > .platform-primary { width: 100%; margin-top: 4px; }
.wechat-corner { position: absolute; top: -58px; right: 2px; width: 52px; height: 52px; border-radius: 50%; display: grid; place-items: center; color: #fff; background: var(--brand); animation: corner-pulse 1.4s ease-in-out infinite; }
.wechat-corner::after { content: ""; position: absolute; right: 13px; bottom: -15px; border: 8px solid transparent; border-top-color: var(--brand); transform: rotate(-18deg); }
.install-floating { position: fixed; z-index: 1000; right: max(18px, env(safe-area-inset-right)); bottom: max(18px, env(safe-area-inset-bottom)); min-height: 43px; border: 0; border-radius: 999px; padding: 0 17px; display: flex; align-items: center; gap: 7px; color: #fff; background: var(--brand); box-shadow: var(--shadow-float); font-weight: 650; }
.platform-fade-enter-active, .platform-fade-leave-active { transition: opacity .22s ease; }
.platform-fade-enter-active .platform-card, .platform-fade-leave-active .platform-card { transition: transform .28s cubic-bezier(.22,.8,.3,1), opacity .22s ease; }
.platform-fade-enter-from, .platform-fade-leave-to { opacity: 0; }
.platform-fade-enter-from .platform-card { opacity: 0; transform: translateY(18px) scale(.97); }
.platform-fade-leave-to .platform-card { opacity: 0; transform: translateY(8px) scale(.98); }
.install-fab-enter-active, .install-fab-leave-active { transition: .2s ease; }
.install-fab-enter-from, .install-fab-leave-to { opacity: 0; transform: translateY(12px); }
@keyframes corner-pulse { 50% { transform: translateY(-5px); box-shadow: 0 0 0 8px rgba(59, 76, 202, .18); } }
@media (max-width: 900px), (hover: none) and (pointer: coarse) {
  .install-floating { right: 14px; bottom: calc(88px + env(safe-area-inset-bottom)); }
}
@media (max-width: 680px) {
  .platform-backdrop { align-items: end; padding: 12px 12px max(12px, env(safe-area-inset-bottom)); }
  .platform-backdrop-top { align-items: center; padding-top: 85px; }
  .platform-card { padding: 30px 22px 22px; border-radius: 23px; }
  .install-floating { bottom: calc(88px + env(safe-area-inset-bottom)); font-size: 12px; }
}
</style>
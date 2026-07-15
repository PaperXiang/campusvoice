<script setup lang="ts">
import { ChatDotRound, EditPen, Search, Setting } from '@element-plus/icons-vue';
import PlatformPrompt from './components/PlatformPrompt.vue';
</script>

<template>
  <div class="app-shell">
    <header class="site-header">
      <div class="container header-inner">
        <RouterLink class="brand" to="/">
          <span class="brand-mark"><ChatDotRound /></span>
          <span>
            <strong>校园反馈墙</strong>
            <small>让每一个问题都有回应</small>
          </span>
        </RouterLink>
        <nav class="nav-links desktop-nav" aria-label="主导航">
          <RouterLink to="/"><ChatDotRound /><span>反馈墙</span></RouterLink>
          <RouterLink to="/track"><Search /><span>查询进度</span></RouterLink>
          <RouterLink class="nav-submit" to="/submit"><EditPen /><span>提交反馈</span></RouterLink>
        </nav>
      </div>
    </header>

    <nav class="mobile-nav" aria-label="移动端导航">
      <RouterLink to="/"><ChatDotRound /><span>反馈墙</span></RouterLink>
      <RouterLink to="/track"><Search /><span>查询进度</span></RouterLink>
      <RouterLink to="/submit"><EditPen /><span>提交反馈</span></RouterLink>
      <RouterLink to="/admin"><Setting /><span>管理</span></RouterLink>
    </nav>

    <main><RouterView /></main>

    <PlatformPrompt />

    <footer class="site-footer">
      <div class="container footer-inner">
        <div>
          <strong>校园反馈墙</strong>
          <p>理性表达 · 保护隐私 · 跟进解决</p>
        </div>
        <RouterLink to="/admin">管理入口</RouterLink>
      </div>
    </footer>
  </div>
</template>
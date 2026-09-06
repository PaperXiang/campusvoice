<script setup lang="ts">
import { Key, Location, Search } from '@element-plus/icons-vue';
import { ElMessage } from 'element-plus';
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { trackFeedback } from '../api';
import { categoryLabel, categoryTone, formatDate, statusMeta } from '../constants';
import type { Feedback } from '../types';

const route = useRoute();
const router = useRouter();
const claimCode = ref('');
const loading = ref(false);
const feedback = ref<Feedback>();

async function search() {
  const code = claimCode.value.trim();
  if (!code) {
    ElMessage.warning('请输入反馈查询码');
    return;
  }
  loading.value = true;
  try {
    feedback.value = await trackFeedback(code);
    void router.replace({ path: '/track', query: { code } });
  } catch (error) {
    feedback.value = undefined;
    ElMessage.error(error instanceof Error ? error.message : '查询失败');
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  const code = typeof route.query.code === 'string' ? route.query.code : '';
  if (code) {
    claimCode.value = code;
    void search();
  }
});
</script>

<template>
  <section class="page-banner track-banner">
    <div class="container track-heading">
      <span class="eyebrow">TRACK PROGRESS</span>
      <h1>查询反馈进度</h1>
      <p>输入提交成功后生成的查询码，查看审核结果和后续处理记录。</p>
      <div class="track-search">
        <Key />
        <input v-model="claimCode" placeholder="例如：FW-XXXXXXXXXXXX" @keyup.enter="search" />
        <button type="button" :disabled="loading" @click="search"><Search /> {{ loading ? '查询中' : '查询' }}</button>
      </div>
    </div>
  </section>

  <section class="track-section">
    <div class="container narrow-container">
      <div v-if="!feedback" class="track-placeholder">
        <div class="placeholder-orbit"><Key /></div>
        <h2>查询码就是你的匿名凭证</h2>
        <p>平台不要求注册账号，因此无法找回遗失的查询码。请将它保存在安全的位置。</p>
      </div>

      <article v-else class="track-card">
        <div class="track-card-head">
          <div>
            <span class="category-chip" :class="categoryTone(feedback.category)">{{ categoryLabel(feedback.category) }}</span>
            <h2>{{ feedback.title }}</h2>
          </div>
          <span class="status-badge-large" :class="statusMeta[feedback.status].tone">
            {{ statusMeta[feedback.status].label }}
          </span>
        </div>
        <div class="track-meta">
          <span>提交时间：{{ formatDate(feedback.createdAt) }}</span>
          <span v-if="feedback.location"><Location /> {{ feedback.location }}</span>
          <span>{{ feedback.publicConsent ? '同意审核后公开' : '仅管理员可见' }}</span>
        </div>
        <p class="track-content">{{ feedback.content }}</p>

        <div v-if="feedback.attachments.length" class="image-grid">
          <el-image
            v-for="image in feedback.attachments"
            :key="image.id"
            :src="image.storageUrl"
            :preview-src-list="feedback.attachments.map((item) => item.storageUrl)"
            fit="cover"
          />
        </div>

        <section v-if="feedback.replies?.length" class="public-replies">
          <h3>管理员回复</h3>
          <article v-for="reply in feedback.replies" :key="reply.id">
            <div><strong>学校回复</strong><time>{{ formatDate(reply.createdAt) }}</time></div>
            <p>{{ reply.content }}</p>
          </article>
        </section>
        <div class="timeline-block track-timeline">
          <h3>处理记录</h3>
          <el-timeline>
            <el-timeline-item
              v-for="history in feedback.statusHistories"
              :key="history.id || `${history.toStatus}-${history.createdAt}`"
              :timestamp="formatDate(history.createdAt)"
              placement="top"
              :type="history.toStatus === 'RESOLVED' ? 'success' : 'primary'"
            >
              <strong>{{ statusMeta[history.toStatus].label }}</strong>
              <p>{{ history.note || '状态已更新' }}</p>
            </el-timeline-item>
          </el-timeline>
        </div>

        <div v-if="feedback.reviewNote" class="review-note">
          <strong>审核说明</strong>
          <p>{{ feedback.reviewNote }}</p>
        </div>
      </article>
    </div>
  </section>
</template>
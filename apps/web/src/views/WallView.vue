<script setup lang="ts">
import { ArrowRight, Location, Picture } from '@element-plus/icons-vue';
import { ElMessage } from 'element-plus';
import { computed, onMounted, ref } from 'vue';
import { getPublicFeedback, listPublicFeedback } from '../api';
import { categoryLabel, categoryOptions, categoryTone, formatDate, statusMeta } from '../constants';
import type { Feedback, FeedbackCategory } from '../types';

const loading = ref(true);
const detailLoading = ref(false);
const items = ref<Feedback[]>([]);
const total = ref(0);
const page = ref(1);
const pageSize = 9;
const category = ref<FeedbackCategory | undefined>();
const selected = ref<Feedback>();
const dialogVisible = ref(false);

const resolvedCount = computed(() => items.value.filter((item) => item.status === 'RESOLVED').length);

async function load() {
  loading.value = true;
  try {
    const result = await listPublicFeedback({ page: page.value, pageSize, category: category.value });
    items.value = result.items;
    total.value = result.total;
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '反馈墙加载失败');
  } finally {
    loading.value = false;
  }
}

function selectCategory(value?: FeedbackCategory) {
  category.value = value;
  page.value = 1;
  void load();
}

async function openDetail(id: string) {
  dialogVisible.value = true;
  detailLoading.value = true;
  try {
    selected.value = await getPublicFeedback(id);
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '详情加载失败');
    dialogVisible.value = false;
  } finally {
    detailLoading.value = false;
  }
}

onMounted(load);
</script>

<template>
  <section class="hero">
    <div class="container hero-grid">
      <div class="hero-copy">
        <span class="eyebrow">CAMPUS VOICE · 校园之声</span>
        <h1>你关心的校园问题，<br /><em>值得被认真回应。</em></h1>
        <p>匿名提交建议，公开跟进进度。这里不是情绪的终点，而是改变发生的起点。</p>
        <div class="hero-actions">
          <RouterLink class="button primary" to="/submit">提交新反馈 <ArrowRight /></RouterLink>
          <RouterLink class="button ghost" to="/track">查询我的反馈</RouterLink>
        </div>
      </div>
      <div class="hero-panel">
        <div class="bento-main">
          <div class="pulse-ring"><span>✓</span></div>
          <strong>{{ total }}</strong>
          <p>条公开反馈正在被看见</p>
        </div>
        <div class="bento-pair">
          <div class="bento-cell"><b>{{ resolvedCount }}</b><span>本页已解决</span></div>
          <div class="bento-cell"><b>匿名</b><span>公开不留姓名</span></div>
        </div>
      </div>
    </div>
  </section>

  <section class="wall-section">
    <div class="container">
      <div class="section-heading">
        <div>
          <span class="eyebrow dark">LATEST FEEDBACK</span>
          <h2>大家正在关注</h2>
        </div>
        <p>仅展示审核通过并获得提交者公开授权的内容</p>
      </div>

      <div class="category-strip">
        <button :class="{ active: !category }" @click="selectCategory()">全部</button>
        <button
          v-for="item in categoryOptions"
          :key="item.value"
          :class="{ active: category === item.value }"
          @click="selectCategory(item.value)"
        >
          <span>{{ item.icon }}</span>{{ item.label }}
        </button>
      </div>

      <div v-if="loading" class="feedback-grid">
        <div v-for="n in 6" :key="n" class="feedback-card skeleton-card"><el-skeleton :rows="4" animated /></div>
      </div>

      <el-empty v-else-if="items.length === 0" description="这个分类暂时没有公开反馈">
        <RouterLink class="button primary compact" to="/submit">成为第一个反馈者</RouterLink>
      </el-empty>

      <div v-else class="feedback-grid">
        <article v-for="item in items" :key="item.id" class="feedback-card" @click="openDetail(item.id)">
          <div class="card-topline">
            <span class="category-chip" :class="categoryTone(item.category)">{{ categoryLabel(item.category) }}</span>
            <span class="status-dot" :class="statusMeta[item.status].tone">
              {{ statusMeta[item.status].label }}
            </span>
          </div>
          <h3>{{ item.title }}</h3>
          <p class="card-content">{{ item.content }}</p>
          <div v-if="item.attachments.length" class="attachment-hint">
            <Picture /> {{ item.attachments.length }} 张图片
          </div>
          <div class="card-footer">
            <span v-if="item.location"><Location /> {{ item.location }}</span>
            <span>{{ formatDate(item.publicAt || item.createdAt) }}</span>
          </div>
        </article>
      </div>

      <el-pagination
        v-if="total > pageSize"
        v-model:current-page="page"
        class="wall-pagination"
        background
        layout="prev, pager, next"
        :page-size="pageSize"
        :total="total"
        @current-change="load"
      />
    </div>
  </section>

  <el-dialog v-model="dialogVisible" width="min(720px, 92vw)" class="detail-dialog" destroy-on-close>
    <div v-loading="detailLoading">
      <template v-if="selected">
        <div class="detail-meta">
          <span class="category-chip" :class="categoryTone(selected.category)">{{ categoryLabel(selected.category) }}</span>
          <span class="status-dot" :class="statusMeta[selected.status].tone">{{ statusMeta[selected.status].label }}</span>
        </div>
        <h2>{{ selected.title }}</h2>
        <p class="detail-content">{{ selected.content }}</p>
        <p v-if="selected.location" class="detail-location"><Location /> {{ selected.location }}</p>
        <div v-if="selected.attachments.length" class="image-grid">
          <el-image
            v-for="image in selected.attachments"
            :key="image.id"
            :src="image.storageUrl"
            :preview-src-list="selected.attachments.map((item) => item.storageUrl)"
            fit="cover"
            lazy
          />
        </div>
        <section v-if="selected.replies?.length" class="public-replies compact-replies">
          <h3>管理员回复</h3>
          <article v-for="reply in selected.replies" :key="reply.id">
            <div><strong>学校回复</strong><time>{{ formatDate(reply.createdAt) }}</time></div>
            <p>{{ reply.content }}</p>
          </article>
        </section>
        <div v-if="selected.statusHistories?.length" class="timeline-block">
          <h3>处理进度</h3>
          <el-timeline>
            <el-timeline-item
              v-for="history in selected.statusHistories"
              :key="`${history.toStatus}-${history.createdAt}`"
              :timestamp="formatDate(history.createdAt)"
              placement="top"
            >
              <strong>{{ statusMeta[history.toStatus].label }}</strong>
              <p>{{ history.note }}</p>
            </el-timeline-item>
          </el-timeline>
        </div>
      </template>
    </div>
  </el-dialog>
</template>
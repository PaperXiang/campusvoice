<script setup lang="ts">
import { Check, Close, Delete as DeleteIcon, Key, Refresh, SwitchButton, View } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { computed, onMounted, reactive, ref } from 'vue';
import { deleteAdminFeedback, getAdminFeedback, listAdminFeedback, replyToFeedback, reviewFeedback, updateFeedbackStatus } from '../api';
import { categoryLabel, categoryOptions, categoryTone, formatDate, statusMeta } from '../constants';
import type { Feedback, FeedbackCategory, FeedbackStatus } from '../types';

const ADMIN_KEY_STORAGE = 'feedback-admin-key-v2';
const adminKey = ref(sessionStorage.getItem(ADMIN_KEY_STORAGE) ?? '');
const authenticated = ref(Boolean(adminKey.value));
const loading = ref(false);
const items = ref<Feedback[]>([]);
const total = ref(0);
const page = ref(1);
const pageSize = 20;
const filter = reactive<{ status?: FeedbackStatus; category?: FeedbackCategory }>({});
const selected = ref<Feedback>();
const detailVisible = ref(false);
const actionLoading = ref(false);
const detailLoading = ref(false);
const replying = ref(false);
const deletingId = ref('');
const replyText = ref('');

const pendingCount = computed(() => items.value.filter((item) => item.status === 'PENDING_REVIEW').length);
const processingCount = computed(() => items.value.filter((item) => item.status === 'PROCESSING').length);

async function login() {
  if (adminKey.value.length < 8) {
    ElMessage.warning('请输入完整的管理员密钥');
    return;
  }
  sessionStorage.setItem(ADMIN_KEY_STORAGE, adminKey.value);
  authenticated.value = true;
  try {
    await load();
  } catch {
    logout();
  }
}

function logout() {
  sessionStorage.removeItem(ADMIN_KEY_STORAGE);
  adminKey.value = '';
  authenticated.value = false;
  items.value = [];
}

async function load() {
  if (!authenticated.value) return;
  loading.value = true;
  try {
    const result = await listAdminFeedback(adminKey.value, {
      page: page.value,
      pageSize,
      status: filter.status,
      category: filter.category,
    });
    items.value = result.items;
    total.value = result.total;
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '管理列表加载失败');
    throw error;
  } finally {
    loading.value = false;
  }
}

function applyFilter() {
  page.value = 1;
  void load();
}

async function openDetail(item: Feedback) {
  selected.value = item;
  detailVisible.value = true;
  detailLoading.value = true;
  replyText.value = '';
  try {
    selected.value = await getAdminFeedback(adminKey.value, item.id);
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '反馈详情加载失败');
  } finally {
    detailLoading.value = false;
  }
}

async function sendReply() {
  if (!selected.value || replyText.value.trim().length < 2) {
    ElMessage.warning('请至少输入 2 个字符');
    return;
  }
  replying.value = true;
  try {
    await replyToFeedback(adminKey.value, selected.value.id, replyText.value.trim());
    selected.value = await getAdminFeedback(adminKey.value, selected.value.id);
    replyText.value = '';
    ElMessage.success('回复已发送');
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '回复失败');
  } finally {
    replying.value = false;
  }
}

async function review(item: Feedback, action: 'approve' | 'reject') {
  let note = '';
  try {
    if (action === 'reject') {
      const result = await ElMessageBox.prompt('请说明未通过原因，提交者将在进度页看到该说明。', '驳回反馈', {
        confirmButtonText: '确认驳回',
        cancelButtonText: '取消',
        inputValidator: (value) => value.trim().length >= 2 || '请至少输入 2 个字符',
      });
      note = result.value;
    } else {
      await ElMessageBox.confirm(
        item.publicConsent ? '审核通过后，该反馈将出现在公开反馈墙。' : '该反馈不同意公开，审核通过后仍仅管理员可见。',
        '确认审核通过',
        { confirmButtonText: '通过', cancelButtonText: '取消', type: 'success' },
      );
      note = '内容审核通过，已进入受理流程';
    }
    actionLoading.value = true;
    await reviewFeedback(adminKey.value, item.id, { action, note });
    ElMessage.success(action === 'approve' ? '已审核通过' : '已驳回');
    detailVisible.value = false;
    await load();
  } catch (error) {
    if (error !== 'cancel' && error !== 'close' && error instanceof Error) ElMessage.error(error.message);
  } finally {
    actionLoading.value = false;
  }
}

async function changeStatus(item: Feedback, toStatus: FeedbackStatus) {
  try {
    const result = await ElMessageBox.prompt('填写本次处理进展，提交者和公开页面将看到这段说明。', `处理状态 · ${statusMeta[toStatus].label}`, {
      confirmButtonText: '保存进度',
      cancelButtonText: '取消',
      inputValidator: (value) => value.trim().length >= 2 || '请至少输入 2 个字符',
    });
    actionLoading.value = true;
    await updateFeedbackStatus(adminKey.value, item.id, { toStatus, note: result.value });
    ElMessage.success('处理状态已更新');
    detailVisible.value = false;
    await load();
  } catch (error) {
    if (error !== 'cancel' && error !== 'close' && error instanceof Error) ElMessage.error(error.message);
  } finally {
    actionLoading.value = false;
  }
}

async function removeFeedback(item: Feedback) {
  try {
    await ElMessageBox.confirm(
      `即将永久删除“${item.title}”。反馈内容、回复、处理记录和图片记录都会被删除，且无法恢复。`,
      '永久删除反馈',
      {
        confirmButtonText: '确认永久删除',
        cancelButtonText: '取消',
        type: 'error',
        distinguishCancelAndClose: true,
      },
    );
    deletingId.value = item.id;
    await deleteAdminFeedback(adminKey.value, item.id);
    if (selected.value?.id === item.id) {
      detailVisible.value = false;
      selected.value = undefined;
    }
    if (items.value.length === 1 && page.value > 1) page.value -= 1;
    await load();
    ElMessage.success('反馈已永久删除');
  } catch (error) {
    if (error !== 'cancel' && error !== 'close' && error instanceof Error) {
      ElMessage.error(error.message);
    }
  } finally {
    deletingId.value = '';
  }
}

function statusLabel(status: FeedbackStatus): string {
  return statusMeta[status].label;
}

function statusTone(status: FeedbackStatus): string {
  return statusMeta[status].tone;
}
function availableStatuses(status: FeedbackStatus): FeedbackStatus[] {
  if (status === 'ACCEPTED') return ['PROCESSING', 'RESOLVED', 'CLOSED'];
  if (status === 'PROCESSING') return ['RESOLVED', 'CLOSED'];
  if (status === 'RESOLVED') return ['PROCESSING', 'CLOSED'];
  return [];
}

onMounted(() => {
  if (authenticated.value) void load().catch(() => logout());
});
</script>

<template>
  <section v-if="!authenticated" class="admin-login-page">
    <div class="admin-login-card">
      <div class="admin-lock"><Key /></div>
      <span class="eyebrow dark">ADMIN CONSOLE</span>
      <h1>反馈管理后台</h1>
      <el-input v-model="adminKey" type="password" size="large" show-password placeholder="输入 ADMIN_API_KEY" @keyup.enter="login" />
      <button class="button primary submit-button" type="button" @click="login">进入管理后台</button>
      <RouterLink to="/">返回公开反馈墙</RouterLink>
    </div>
  </section>

  <section v-else class="admin-page">
    <div class="container admin-container">
      <div class="admin-heading">
        <div><span class="eyebrow dark">ADMIN CONSOLE</span><h1>反馈管理</h1><p>审核内容、公开问题并持续更新处理进度。</p></div>
        <div class="admin-heading-actions">
          <button class="icon-button" type="button" @click="load"><Refresh /></button>
          <button class="button ghost dark-ghost compact" type="button" @click="logout"><SwitchButton /> 退出</button>
        </div>
      </div>

      <div class="admin-stat-grid">
        <div><span>当前筛选总数</span><strong>{{ total }}</strong></div>
        <div><span>本页待审核</span><strong class="amber-text">{{ pendingCount }}</strong></div>
        <div><span>本页处理中</span><strong class="blue-text">{{ processingCount }}</strong></div>
      </div>

      <div class="admin-toolbar">
        <el-select v-model="filter.status" clearable placeholder="全部状态" @change="applyFilter">
          <el-option v-for="(meta, value) in statusMeta" :key="value" :label="meta.label" :value="value" />
        </el-select>
        <el-select v-model="filter.category" clearable placeholder="全部分类" @change="applyFilter">
          <el-option v-for="item in categoryOptions" :key="item.value" :label="item.label" :value="item.value" />
        </el-select>
      </div>

      <div class="admin-table-card">
        <el-table v-loading="loading" :data="items" stripe style="width: 100%">
          <el-table-column label="反馈内容" min-width="340">
            <template #default="{ row }">
              <div class="table-title"><strong>{{ row.title }}</strong><span>{{ row.content }}</span></div>
            </template>
          </el-table-column>
          <el-table-column label="分类" width="130">
            <template #default="{ row }"><span class="category-chip" :class="categoryTone(row.category)">{{ categoryLabel(row.category) }}</span></template>
          </el-table-column>
          <el-table-column label="状态" width="110">
            <template #default="{ row }"><span class="status-dot" :class="statusTone(row.status)">{{ statusLabel(row.status) }}</span></template>
          </el-table-column>
          <el-table-column label="图片" width="80" align="center">
            <template #default="{ row }">{{ row.attachments?.length || 0 }}</template>
          </el-table-column>
          <el-table-column label="提交时间" width="170">
            <template #default="{ row }">{{ formatDate(row.createdAt) }}</template>
          </el-table-column>
          <el-table-column label="操作" width="160" fixed="right">
            <template #default="{ row }">
              <div class="table-actions">
                <el-button link type="primary" @click="openDetail(row)"><View /> 查看</el-button>
                <el-button
                  link
                  type="danger"
                  :loading="deletingId === row.id"
                  @click.stop="removeFeedback(row)"
                ><DeleteIcon /> 删除</el-button>
              </div>
            </template>
          </el-table-column>
        </el-table>
      </div>
      <el-pagination v-if="total > pageSize" v-model:current-page="page" background layout="prev, pager, next" :page-size="pageSize" :total="total" @current-change="load" />
    </div>
  </section>

  <el-drawer v-model="detailVisible" size="min(640px, 94vw)" title="反馈详情" destroy-on-close>
    <div v-if="selected" v-loading="detailLoading" class="admin-detail">
      <div class="detail-meta"><span class="category-chip" :class="categoryTone(selected.category)">{{ categoryLabel(selected.category) }}</span><span class="status-dot" :class="statusMeta[selected.status].tone">{{ statusMeta[selected.status].label }}</span></div>
      <h2>{{ selected.title }}</h2>
      <p class="detail-content">{{ selected.content }}</p>
      <dl class="detail-list">
        <div><dt>发生地点</dt><dd>{{ selected.location || '未填写' }}</dd></div>
        <div><dt>公开授权</dt><dd>{{ selected.publicConsent ? '允许审核后公开' : '仅管理员可见' }}</dd></div>
        <div><dt>提交时间</dt><dd>{{ formatDate(selected.createdAt) }}</dd></div>
      </dl>
      <section v-if="selected.attachments.length" class="admin-attachments">
        <h3>提交图片 <span>{{ selected.attachments.length }}</span></h3>
        <div class="image-grid">
          <div v-for="image in selected.attachments" :key="image.id" class="admin-image-card">
            <el-image
              :src="image.storageUrl"
              :preview-src-list="selected.attachments.map((item) => item.storageUrl)"
              fit="cover"
              preview-teleported
              hide-on-click-modal
            >
              <template #error><div class="image-error">图片加载失败</div></template>
            </el-image>
            <small>{{ image.status === 'PENDING' ? '待审核图片' : '已审核图片' }}</small>
          </div>
        </div>
      </section>
      <el-empty v-else description="该反馈没有提交图片" :image-size="64" />

      <section v-if="selected.status !== 'PENDING_REVIEW'" class="admin-reply-panel">
        <h3>回复提交者</h3>
        <div v-if="selected.replies?.length" class="reply-list">
          <article v-for="reply in selected.replies" :key="reply.id">
            <strong>管理员回复</strong><time>{{ formatDate(reply.createdAt) }}</time>
            <p>{{ reply.content }}</p>
          </article>
        </div>
        <el-input v-model="replyText" type="textarea" :rows="4" maxlength="1000" show-word-limit placeholder="填写处理说明或对提交者的回复" />
        <button class="button primary reply-button" type="button" :disabled="replying" @click="sendReply">
          {{ replying ? '正在发送…' : '发送回复' }}
        </button>
      </section>
      <div v-if="selected.statusHistories?.length" class="timeline-block">
        <h3>完整记录</h3>
        <el-timeline>
          <el-timeline-item v-for="history in selected.statusHistories" :key="history.id" :timestamp="formatDate(history.createdAt)" placement="top">
            <strong>{{ statusMeta[history.toStatus].label }}</strong><p>{{ history.note }}</p>
          </el-timeline-item>
        </el-timeline>
      </div>
      <section class="drawer-actions">
        <template v-if="selected.status === 'PENDING_REVIEW'">
          <div class="action-heading">
            <div><strong>内容审核</strong><span>确认该反馈是否可以进入处理流程</span></div>
          </div>
          <div class="review-action-grid">
            <button class="review-action reject" type="button" :disabled="actionLoading" @click="review(selected, 'reject')">
              <Close /><span><strong>驳回</strong><small>内容不符合公开规范</small></span>
            </button>
            <button class="review-action approve" type="button" :disabled="actionLoading" @click="review(selected, 'approve')">
              <Check /><span><strong>审核通过</strong><small>进入受理和跟进流程</small></span>
            </button>
          </div>
        </template>
        <template v-else-if="availableStatuses(selected.status).length">
          <div class="action-heading">
            <div><strong>处理状态</strong><span>选择下一阶段，并填写本次处理进展</span></div>
          </div>
          <div class="status-action-grid">
            <button
              v-for="status in availableStatuses(selected.status)"
              :key="status"
              class="status-action"
              :class="statusMeta[status].tone"
              type="button"
              :disabled="actionLoading"
              @click="changeStatus(selected, status)"
            >
              <i /><strong>{{ statusMeta[status].label }}</strong>
            </button>
          </div>
        </template>
        <div v-else class="action-finished">该反馈当前没有可继续变更的状态</div>
      </section>
      <section class="danger-zone">
        <div>
          <strong>永久删除</strong>
          <span>删除后无法恢复，关联回复、处理记录和图片记录也会一并移除。</span>
        </div>
        <button
          class="danger-delete-button"
          type="button"
          :disabled="Boolean(deletingId)"
          @click="removeFeedback(selected)"
        >
          <DeleteIcon /> {{ deletingId === selected.id ? '正在删除…' : '永久删除反馈' }}
        </button>
      </section>
    </div>
  </el-drawer>
</template>
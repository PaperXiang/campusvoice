<script setup lang="ts">
import { Check, CopyDocument, Delete, Lock, UploadFilled, Warning } from '@element-plus/icons-vue';
import { ElMessage, type FormInstance, type FormRules } from 'element-plus';
import { onBeforeUnmount, reactive, ref } from 'vue';
import { onBeforeRouteLeave } from 'vue-router';
import { createFeedback, uploadAttachment } from '../api';
import { categoryOptions } from '../constants';
import type { FeedbackCategory } from '../types';

const formRef = ref<FormInstance>();
const fileInput = ref<HTMLInputElement>();
const submitting = ref(false);
const files = ref<Array<{ file: File; preview: string }>>([]);
const result = ref<{ id: string; claimCode: string }>();
const policyVisible = ref(false);
const uploadCompleted = ref(0);
const uploadTotal = ref(0);

const form = reactive({
  title: '',
  content: '',
  category: '' as FeedbackCategory | '',
  location: '',
  publicConsent: true,
  agreement: false,
  policyAgreement: false,
});

const rules: FormRules = {
  title: [
    { required: true, message: '请填写问题标题', trigger: 'blur' },
    { min: 4, max: 80, message: '标题长度为 4–80 个字符', trigger: 'blur' },
  ],
  content: [
    { required: true, message: '请描述问题详情', trigger: 'blur' },
    { min: 10, max: 3000, message: '详情长度为 10–3000 个字符', trigger: 'blur' },
  ],
  category: [{ required: true, message: '请选择问题分类', trigger: 'change' }],
  agreement: [{ validator: (_rule, value, callback) => value ? callback() : callback(new Error('请先确认内容规范')), trigger: 'change' }],
  policyAgreement: [{ validator: (_rule, value, callback) => value ? callback() : callback(new Error('请阅读并同意用户协议与隐私说明')), trigger: 'change' }],
};

function chooseFiles() {
  fileInput.value?.click();
}

function onFiles(event: Event) {
  const input = event.target as HTMLInputElement;
  const selected = Array.from(input.files ?? []);
  for (const file of selected) {
    if (files.value.length >= 10) break;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      ElMessage.warning(`${file.name} 不是支持的图片格式`);
      continue;
    }
    if (file.size > 20 * 1024 * 1024) {
      ElMessage.warning(`${file.name} 超过 20MB`);
      continue;
    }
    files.value.push({ file, preview: URL.createObjectURL(file) });
  }
  input.value = '';
}

function removeFile(index: number) {
  URL.revokeObjectURL(files.value[index].preview);
  files.value.splice(index, 1);
}

async function submit() {
  if (submitting.value) return;
  if (!formRef.value || !(await formRef.value.validate().catch(() => false))) return;
  submitting.value = true;
  try {
    const created = await createFeedback({
      title: form.title,
      content: form.content,
      category: form.category as FeedbackCategory,
      location: form.location || undefined,
      publicConsent: form.publicConsent,
    });
    const failed: string[] = [];
    uploadCompleted.value = 0;
    uploadTotal.value = files.value.length;
    for (const item of files.value) {
      try {
        await uploadAttachment(created.id, created.claimCode, item.file);
      } catch {
        failed.push(item.file.name);
      } finally {
        uploadCompleted.value += 1;
      }
    }

    // Only expose the claim-code screen after every selected image has finished.
    result.value = { id: created.id, claimCode: created.claimCode };
    if (failed.length) ElMessage.warning(`反馈已提交，但 ${failed.length} 张图片上传失败`);
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '提交失败，请稍后再试');
  } finally {
    submitting.value = false;
  }
}

async function copyCode() {
  if (!result.value) return;
  await navigator.clipboard.writeText(result.value.claimCode);
  ElMessage.success('查询码已复制');
}

onBeforeRouteLeave(() => {
  if (!submitting.value) return true;
  ElMessage.warning('图片仍在上传，请等待上传完成后再离开');
  return false;
});

onBeforeUnmount(() => files.value.forEach((item) => URL.revokeObjectURL(item.preview)));
</script>

<template>
  <section class="page-banner compact-banner">
    <div class="container">
      <span class="eyebrow">SUBMIT FEEDBACK</span>
      <h1>提交校园反馈</h1>
      <p>请尽量客观、具体地描述问题，这会帮助相关部门更快地理解和处理。</p>
    </div>
  </section>

  <section class="form-section">
    <div class="container form-layout">
      <div v-if="!result" class="form-card">
        <el-form ref="formRef" :model="form" :rules="rules" label-position="top" size="large">
          <div class="form-block-title"><span>1</span><div><strong>问题内容</strong><p>描述你实际遇到的情况</p></div></div>
          <el-form-item label="问题标题" prop="title">
            <el-input v-model="form.title" maxlength="80" show-word-limit placeholder="用一句话概括问题" />
          </el-form-item>
          <div class="two-columns">
            <el-form-item label="问题分类" prop="category">
              <el-select v-model="form.category" placeholder="请选择分类" style="width: 100%">
                <el-option v-for="item in categoryOptions" :key="item.value" :label="`${item.icon} ${item.label}`" :value="item.value" />
              </el-select>
            </el-form-item>
            <el-form-item label="发生地点（选填）">
              <el-input v-model="form.location" maxlength="100" placeholder="如：东区 3 号宿舍楼" />
            </el-form-item>
          </div>
          <el-form-item label="详细描述" prop="content">
            <el-input
              v-model="form.content"
              type="textarea"
              :rows="7"
              maxlength="3000"
              show-word-limit
              resize="vertical"
              placeholder="问题发生了多久？在什么时间更明显？希望得到怎样的改善？"
            />
          </el-form-item>

          <div class="form-block-title spaced"><span>2</span><div><strong>补充图片</strong><p>最多 10 张，每张不超过 20MB，上传时自动清除拍摄信息</p></div></div>
          <input ref="fileInput" class="hidden-input" type="file" accept="image/jpeg,image/png,image/webp" multiple @change="onFiles" />
          <button type="button" class="upload-zone" @click="chooseFiles">
            <UploadFilled />
            <strong>选择现场图片</strong>
            <span>支持 JPG、PNG、WebP</span>
          </button>
          <div v-if="files.length" class="preview-list">
            <div v-for="(item, index) in files" :key="item.preview" class="preview-item">
              <img :src="item.preview" :alt="item.file.name" />
              <span>{{ item.file.name }}</span>
              <button type="button" @click="removeFile(index)"><Delete /></button>
            </div>
          </div>

          <div class="form-block-title spaced"><span>3</span><div><strong>公开与规范</strong><p>提交身份不会出现在公开页面</p></div></div>
          <el-form-item>
            <el-switch v-model="form.publicConsent" active-text="审核通过后允许公开展示" inactive-text="仅提交给管理员处理" />
          </el-form-item>
          <el-form-item prop="agreement">
            <el-checkbox v-model="form.agreement">
              我确认内容真实，不包含人身攻击、联系方式或无关个人隐私
            </el-checkbox>
          </el-form-item>          <el-form-item prop="policyAgreement">
            <el-checkbox v-model="form.policyAgreement">
              <span>我已阅读并同意</span>
              <button class="policy-link" type="button" @click.stop.prevent="policyVisible = true">《用户协议与隐私说明》</button>
            </el-checkbox>
          </el-form-item>

          <button class="button primary submit-button" type="button" :disabled="submitting" @click="submit">
            <span v-if="submitting" class="spinner" />{{ submitting ? (uploadTotal ? `正在上传 ${uploadCompleted}/${uploadTotal}` : '正在提交…') : '匿名提交反馈' }}
          </button>
        </el-form>
      </div>

      <div v-else class="success-card">
        <div class="success-icon"><Check /></div>
        <span class="eyebrow dark">SUBMITTED</span>
        <h2>反馈提交成功</h2>
        <p>你的反馈已经进入审核队列。请立即保存下面的查询码，它不会再次主动展示。</p>
        <div class="claim-code">
          <span>反馈查询码</span>
          <strong>{{ result.claimCode }}</strong>
          <button type="button" @click="copyCode"><CopyDocument /> 复制</button>
        </div>
        <div class="success-actions">
          <RouterLink class="button primary" :to="{ path: '/track', query: { code: result.claimCode } }">查看处理进度</RouterLink>
          <RouterLink class="button ghost dark-ghost" to="/">返回反馈墙</RouterLink>
        </div>
      </div>

      <aside class="guideline-card">
        <div class="guideline-icon"><Lock /></div>
        <h3>关于匿名与隐私</h3>
        <p>公开页面不会显示姓名、联系方式或网络地址。查询反馈只需要系统生成的查询码。</p>
        <ul>
          <li><Check /> 客观描述时间、地点和现象</li>
          <li><Check /> 图片上传前会重新编码并清理 EXIF</li>
          <li><Check /> 未审核内容不会出现在公开墙</li>
        </ul>
        <div class="urgent-box">
          <Warning />
          <div><strong>遇到紧急安全事件？</strong><p>请立即联系学校保卫部门、辅导员或当地紧急服务，不要等待平台审核。</p></div>
        </div>
      </aside>
    </div>
  </section>

  <el-dialog v-model="policyVisible" title="用户协议与隐私说明" width="min(680px, 94vw)" class="policy-dialog" append-to-body>
    <div class="policy-content">
      <section>
        <h3>1. 平台性质</h3>
        <p>本平台由学生团队独立运营，是非官方校园意见收集工具，不代表学校或任何部门立场，也不能替代学校正式投诉、申诉、报警或紧急求助渠道。</p>
      </section>
      <section>
        <h3>2. 匿名与数据处理</h3>
        <p>平台默认不要求填写姓名、学号或联系方式。公开页面不会展示提交者身份；反馈内容和图片仅供学生管理员审核，必要时可能以去除身份线索后的摘要向相关人员转达。</p>
        <p>请勿在正文或图片中主动留下姓名、联系方式、精确床位、人脸等身份信息。受网络日志、图片内容和依法配合处理等因素影响，平台无法承诺绝对匿名。</p>
      </section>
      <section>
        <h3>3. 用户责任</h3>
        <p>提交者应保证内容基于真实经历，理性表达，不发布违法、虚假、诽谤、骚扰、侵权或泄露他人隐私的信息。因提交者故意提供违法侵权内容造成的后果，由提交者依法承担。</p>
      </section>
      <section>
        <h3>4. 平台责任边界</h3>
        <p>学生管理员会尽力审核、整理和跟进，但不保证反馈一定公开、被有关人员采纳或在特定期限内解决。平台不对学校或第三方的处理决定作出承诺；平台仍会在法律规定范围内履行数据安全和内容管理义务。</p>
      </section>
      <section>
        <h3>5. 紧急情况</h3>
        <p>涉及人身安全、欺凌、火灾、犯罪或严重心理危机时，请立即联系学校保卫部门、辅导员、警方或当地紧急服务，不要等待本平台处理。</p>
      </section>
    </div>
    <template #footer><button class="button primary policy-confirm" type="button" @click="policyVisible = false; form.policyAgreement = true">我已阅读并同意</button></template>
  </el-dialog>
</template>
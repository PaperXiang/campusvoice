import type { FeedbackCategory, FeedbackStatus } from './types';

export const categoryOptions: Array<{ value: FeedbackCategory; label: string; icon: string }> = [
  { value: 'CANTEEN', label: '食堂餐饮', icon: '🍜' },
  { value: 'DORMITORY', label: '宿舍生活', icon: '🏠' },
  { value: 'TEACHING', label: '教学课程', icon: '📚' },
  { value: 'FACILITY', label: '校园设施', icon: '🛠️' },
  { value: 'NETWORK', label: '网络服务', icon: '📶' },
  { value: 'SAFETY', label: '校园安全', icon: '🛡️' },
  { value: 'COMMUNITY', label: '社团活动', icon: '🎭' },
  { value: 'OTHER', label: '其他建议', icon: '💬' },
];

export const statusMeta: Record<FeedbackStatus, { label: string; type: string; tone: string }> = {
  PENDING_REVIEW: { label: '待审核', type: 'warning', tone: 'amber' },
  ACCEPTED: { label: '已受理', type: 'primary', tone: 'blue' },
  PROCESSING: { label: '处理中', type: 'warning', tone: 'orange' },
  RESOLVED: { label: '已解决', type: 'success', tone: 'green' },
  REJECTED: { label: '未通过', type: 'danger', tone: 'red' },
  CLOSED: { label: '已关闭', type: 'info', tone: 'gray' },
};

export function categoryLabel(value: FeedbackCategory): string {
  return categoryOptions.find((item) => item.value === value)?.label ?? value;
}

export function formatDate(value?: string | null): string {
  if (!value) return '—';
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}
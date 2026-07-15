import type { Feedback, FeedbackCategory, FeedbackStatus, PageResult } from './types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

const TRANSIENT_STATUSES = new Set([500, 502, 503, 504]);

function sleep(milliseconds: number) {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

async function request<T>(path: string, init?: RequestInit, attempt = 0): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json');

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...init, headers });
  } catch (error) {
    if (attempt === 0 && (!init?.method || init.method === 'GET')) {
      await sleep(450);
      return request<T>(path, init, 1);
    }
    throw new ApiError(error instanceof Error ? error.message : '无法连接到服务器', 0);
  }

  const isGet = !init?.method || init.method === 'GET';
  if (!response.ok && attempt === 0 && isGet && TRANSIENT_STATUSES.has(response.status)) {
    await sleep(450);
    return request<T>(path, init, 1);
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (!response.ok) {
    let message = `请求失败（${response.status}）`;
    if (contentType.includes('application/json')) {
      const data = (await response.json()) as { message?: string | string[] };
      message = Array.isArray(data.message) ? data.message.join('；') : data.message || message;
    }
    throw new ApiError(message, response.status);
  }

  if (!contentType.includes('application/json')) {
    throw new ApiError('服务器返回格式异常，请刷新后重试', response.status);
  }
  return response.json() as Promise<T>;
}

export function listPublicFeedback(params: {
  page?: number;
  pageSize?: number;
  category?: FeedbackCategory;
}) {
  const query = new URLSearchParams();
  query.set('page', String(params.page ?? 1));
  query.set('pageSize', String(params.pageSize ?? 12));
  if (params.category) query.set('category', params.category);
  return request<PageResult<Feedback>>(`/feedbacks/public?${query}`);
}

export function getPublicFeedback(id: string) {
  return request<Feedback>(`/feedbacks/public/${id}`);
}

export function createFeedback(payload: {
  title: string;
  content: string;
  category: FeedbackCategory;
  location?: string;
  publicConsent: boolean;
}) {
  return request<{ id: string; claimCode: string; status: FeedbackStatus; createdAt: string; message: string }>(
    '/feedbacks',
    { method: 'POST', body: JSON.stringify(payload) },
  );
}

export async function uploadAttachment(feedbackId: string, claimCode: string, file: File) {
  const form = new FormData();
  form.append('file', file);
  return request(`/feedbacks/${feedbackId}/attachments?claimCode=${encodeURIComponent(claimCode)}`, {
    method: 'POST',
    body: form,
  });
}

export function trackFeedback(claimCode: string) {
  return request<Feedback>(`/feedbacks/claim/${encodeURIComponent(claimCode.trim())}`);
}

function adminHeaders(adminKey: string) {
  return { 'x-admin-key': adminKey };
}

export function listAdminFeedback(
  adminKey: string,
  params: { page?: number; pageSize?: number; category?: FeedbackCategory; status?: FeedbackStatus },
) {
  const query = new URLSearchParams();
  query.set('page', String(params.page ?? 1));
  query.set('pageSize', String(params.pageSize ?? 20));
  if (params.category) query.set('category', params.category);
  if (params.status) query.set('status', params.status);
  return request<PageResult<Feedback>>(`/admin/feedbacks?${query}`, {
    headers: adminHeaders(adminKey),
  });
}

export function getAdminFeedback(adminKey: string, id: string) {
  return request<Feedback>(`/admin/feedbacks/${id}`, {
    headers: adminHeaders(adminKey),
  });
}

export function deleteAdminFeedback(adminKey: string, id: string) {
  return request<{ id: string; deleted: true; attachmentCount: number; storageDeleteFailures: number }>(
    `/admin/feedbacks/${id}`,
    {
      method: 'DELETE',
      headers: adminHeaders(adminKey),
    },
  );
}

export function replyToFeedback(adminKey: string, id: string, content: string) {
  return request<{ id: string; content: string; actorType: string; createdAt: string }>(
    `/admin/feedbacks/${id}/replies`,
    {
      method: 'POST',
      headers: adminHeaders(adminKey),
      body: JSON.stringify({ content }),
    },
  );
}
export function reviewFeedback(
  adminKey: string,
  id: string,
  payload: { action: 'approve' | 'reject'; note?: string },
) {
  return request<Feedback>(`/admin/feedbacks/${id}/review`, {
    method: 'PATCH',
    headers: adminHeaders(adminKey),
    body: JSON.stringify(payload),
  });
}

export function updateFeedbackStatus(
  adminKey: string,
  id: string,
  payload: { toStatus: FeedbackStatus; note: string },
) {
  return request<Feedback>(`/admin/feedbacks/${id}/status`, {
    method: 'PATCH',
    headers: adminHeaders(adminKey),
    body: JSON.stringify(payload),
  });
}
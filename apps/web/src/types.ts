export type FeedbackCategory =
  | 'CANTEEN'
  | 'DORMITORY'
  | 'TEACHING'
  | 'FACILITY'
  | 'NETWORK'
  | 'SAFETY'
  | 'COMMUNITY'
  | 'OTHER';

export type FeedbackStatus =
  | 'PENDING_REVIEW'
  | 'ACCEPTED'
  | 'PROCESSING'
  | 'RESOLVED'
  | 'REJECTED'
  | 'CLOSED';

export interface FeedbackAttachment {
  id: string;
  storageUrl: string;
  originalName?: string;
  mimeType: string;
  width?: number;
  height?: number;
  status?: string;
}

export interface FeedbackHistory {
  id?: string;
  fromStatus?: FeedbackStatus | null;
  toStatus: FeedbackStatus;
  actorType?: string;
  note?: string | null;
  createdAt: string;
}

export interface FeedbackReply {
  id: string;
  content: string;
  actorType: string;
  createdAt: string;
}
export interface Feedback {
  id: string;
  title: string;
  content: string;
  category: FeedbackCategory;
  location?: string | null;
  publicConsent?: boolean;
  visibility?: 'PRIVATE' | 'PUBLIC';
  status: FeedbackStatus;
  reviewNote?: string | null;
  publicAt?: string | null;
  resolvedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  attachments: FeedbackAttachment[];
  statusHistories?: FeedbackHistory[];
  replies?: FeedbackReply[];
}

export interface PageResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
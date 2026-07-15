import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AttachmentStatus,
  FeedbackStatus,
  FeedbackVisibility,
  HistoryActorType,
  Prisma,
} from '@prisma/client';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { StorageProvider } from '../storage/storage.types';
import { CreateFeedbackDto } from './dto/create-feedback.dto';
import { CreateFeedbackReplyDto } from './dto/create-feedback-reply.dto';
import { ListAdminFeedbackDto, ListPublicFeedbackDto } from './dto/list-feedback.dto';
import { ReviewFeedbackDto, UpdateFeedbackStatusDto } from './dto/review-feedback.dto';

const PUBLIC_STATUSES: FeedbackStatus[] = [
  FeedbackStatus.ACCEPTED,
  FeedbackStatus.PROCESSING,
  FeedbackStatus.RESOLVED,
];

const STATUS_TRANSITIONS: Partial<Record<FeedbackStatus, FeedbackStatus[]>> = {
  [FeedbackStatus.ACCEPTED]: [FeedbackStatus.PROCESSING, FeedbackStatus.RESOLVED, FeedbackStatus.CLOSED],
  [FeedbackStatus.PROCESSING]: [FeedbackStatus.RESOLVED, FeedbackStatus.CLOSED],
  [FeedbackStatus.RESOLVED]: [FeedbackStatus.PROCESSING, FeedbackStatus.CLOSED],
};

@Injectable()
export class FeedbackService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageProvider,
  ) {}

  async create(dto: CreateFeedbackDto) {
    const claimCode = this.generateClaimCode();
    const feedback = await this.prisma.feedback.create({
      data: {
        claimCodeHash: this.hashClaimCode(claimCode),
        title: dto.title.trim(),
        content: dto.content.trim(),
        category: dto.category,
        location: dto.location?.trim() || null,
        publicConsent: dto.publicConsent,
        statusHistories: {
          create: {
            toStatus: FeedbackStatus.PENDING_REVIEW,
            actorType: HistoryActorType.SUBMITTER,
            note: '反馈已提交，等待审核',
          },
        },
      },
      select: { id: true, status: true, createdAt: true },
    });

    return {
      ...feedback,
      claimCode,
      message: '请妥善保存查询码，查询码只展示一次。',
    };
  }

  async listPublic(query: ListPublicFeedbackDto) {
    const where: Prisma.FeedbackWhereInput = {
      visibility: FeedbackVisibility.PUBLIC,
      status: { in: PUBLIC_STATUSES },
      ...(query.category ? { category: query.category } : {}),
    };
    const skip = (query.page - 1) * query.pageSize;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.feedback.findMany({
        where,
        orderBy: [{ publicAt: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: query.pageSize,
        select: this.publicSelect(),
      }),
      this.prisma.feedback.count({ where }),
    ]);
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  async getPublic(id: string) {
    const feedback = await this.prisma.feedback.findFirst({
      where: {
        id,
        visibility: FeedbackVisibility.PUBLIC,
        status: { in: PUBLIC_STATUSES },
      },
      select: {
        ...this.publicSelect(),
        statusHistories: {
          orderBy: { createdAt: 'asc' },
          select: { toStatus: true, note: true, createdAt: true },
        },
      },
    });
    if (!feedback) throw new NotFoundException('反馈不存在或尚未公开');
    return feedback;
  }

  async getByClaimCode(claimCode: string) {
    const feedback = await this.prisma.feedback.findUnique({
      where: { claimCodeHash: this.hashClaimCode(claimCode) },
      include: {
        attachments: {
          where: { status: { not: AttachmentStatus.DELETED } },
          orderBy: { createdAt: 'asc' },
        },
        statusHistories: { orderBy: { createdAt: 'asc' } },
        replies: { where: { isPublic: true }, orderBy: { createdAt: 'asc' } },
      },
    });
    if (!feedback) throw new NotFoundException('查询码无效');
    const { claimCodeHash: _, ...safeFeedback } = feedback;
    return safeFeedback;
  }

  async addAttachment(
    feedbackId: string,
    claimCode: string,
    file: { buffer: Buffer; filename: string; mimetype: string },
  ) {
    const feedback = await this.prisma.feedback.findUnique({ where: { id: feedbackId } });
    if (!feedback || feedback.claimCodeHash !== this.hashClaimCode(claimCode)) {
      throw new NotFoundException('反馈不存在或查询码无效');
    }
    if (feedback.status !== FeedbackStatus.PENDING_REVIEW) {
      throw new ConflictException('反馈进入审核后不能继续上传图片');
    }
    const count = await this.prisma.feedbackAttachment.count({
      where: { feedbackId, status: { not: AttachmentStatus.DELETED } },
    });
    if (count >= 10) throw new BadRequestException('每条反馈最多上传 10 张图片');

    const stored = await this.storage.uploadImage({
      buffer: file.buffer,
      originalName: file.filename,
      mimeType: file.mimetype,
    });
    try {
      return await this.prisma.feedbackAttachment.create({
        data: {
          feedbackId,
          storageKey: stored.key,
          storageUrl: stored.url,
          originalName: file.filename.slice(0, 255),
          mimeType: stored.mimeType,
          sizeBytes: stored.sizeBytes,
          width: stored.width,
          height: stored.height,
        },
      });
    } catch (error) {
      await this.storage.delete(stored.key).catch(() => undefined);
      throw error;
    }
  }

  async listAdmin(query: ListAdminFeedbackDto) {
    const where: Prisma.FeedbackWhereInput = {
      ...(query.category ? { category: query.category } : {}),
      ...(query.status ? { status: query.status } : {}),
    };
    const skip = (query.page - 1) * query.pageSize;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.feedback.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.pageSize,
        include: {
          attachments: { where: { status: { not: AttachmentStatus.DELETED } } },
          statusHistories: { orderBy: { createdAt: 'asc' } },
          replies: { orderBy: { createdAt: 'asc' } },
        },
      }),
      this.prisma.feedback.count({ where }),
    ]);
    return {
      items: items.map(({ claimCodeHash: _, ...item }) => item),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async getAdmin(id: string) {
    const feedback = await this.prisma.feedback.findUnique({
      where: { id },
      include: {
        attachments: {
          where: { status: { not: AttachmentStatus.DELETED } },
          orderBy: { createdAt: 'asc' },
        },
        statusHistories: { orderBy: { createdAt: 'asc' } },
        replies: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!feedback) throw new NotFoundException('反馈不存在');
    const { claimCodeHash: _, ...safe } = feedback;
    return safe;
  }

  async remove(id: string, ipAddress?: string) {
    const current = await this.prisma.feedback.findUnique({
      where: { id },
      include: { attachments: true },
    });
    if (!current) throw new NotFoundException('反馈不存在');

    const storageResults = await Promise.allSettled(
      current.attachments.map((attachment) => this.storage.delete(attachment.storageKey)),
    );
    const storageDeleteFailures = storageResults.reduce<string[]>((failures, result, index) => {
      if (result.status === 'rejected') failures.push(current.attachments[index].storageKey);
      return failures;
    }, []);

    await this.prisma.$transaction(async (tx) => {
      await tx.adminAuditLog.deleteMany({
        where: { targetType: 'feedback', targetId: id },
      });
      await tx.feedback.delete({ where: { id } });
      await tx.adminAuditLog.create({
        data: {
          action: 'feedback.delete',
          targetType: 'feedback',
          targetId: id,
          ipAddress,
          detail: {
            attachmentCount: current.attachments.length,
            storageDeleteFailures,
          },
        },
      });
    });

    return {
      id,
      deleted: true,
      attachmentCount: current.attachments.length,
      storageDeleteFailures: storageDeleteFailures.length,
    };
  }

  async addReply(id: string, dto: CreateFeedbackReplyDto, ipAddress?: string) {
    const feedback = await this.prisma.feedback.findUnique({ where: { id } });
    if (!feedback) throw new NotFoundException('反馈不存在');
    if (feedback.status === FeedbackStatus.PENDING_REVIEW) {
      throw new ConflictException('请先完成内容审核，再回复提交者');
    }

    return this.prisma.$transaction(async (tx) => {
      const reply = await tx.feedbackReply.create({
        data: {
          feedbackId: id,
          content: dto.content.trim(),
          actorType: HistoryActorType.HANDLER,
          isPublic: true,
        },
      });
      await tx.adminAuditLog.create({
        data: {
          action: 'feedback.reply.create',
          targetType: 'feedback',
          targetId: id,
          ipAddress,
          detail: { replyId: reply.id },
        },
      });
      return reply;
    });
  }
  async review(id: string, dto: ReviewFeedbackDto, ipAddress?: string) {
    if (dto.action === 'reject' && !dto.note?.trim()) {
      throw new BadRequestException('驳回时必须填写审核意见');
    }
    const current = await this.prisma.feedback.findUnique({
      where: { id },
      include: { attachments: true },
    });
    if (!current) throw new NotFoundException('反馈不存在');
    if (current.status !== FeedbackStatus.PENDING_REVIEW) {
      throw new ConflictException('该反馈已经完成审核');
    }

    const approved = dto.action === 'approve';
    const toStatus = approved ? FeedbackStatus.ACCEPTED : FeedbackStatus.REJECTED;
    const visibility = approved && current.publicConsent
      ? FeedbackVisibility.PUBLIC
      : FeedbackVisibility.PRIVATE;

    const updated = await this.prisma.$transaction(async (tx) => {
      const feedback = await tx.feedback.update({
        where: { id },
        data: {
          status: toStatus,
          visibility,
          reviewNote: dto.note?.trim() || null,
          publicAt: visibility === FeedbackVisibility.PUBLIC ? new Date() : null,
          attachments: {
            updateMany: {
              where: { status: AttachmentStatus.PENDING },
              data: { status: approved ? AttachmentStatus.APPROVED : AttachmentStatus.REJECTED },
            },
          },
          statusHistories: {
            create: {
              fromStatus: current.status,
              toStatus,
              actorType: HistoryActorType.REVIEWER,
              note: dto.note?.trim() || (approved ? '审核通过' : '审核未通过'),
            },
          },
        },
        include: { attachments: true, statusHistories: true },
      });
      await tx.adminAuditLog.create({
        data: {
          action: approved ? 'feedback.approve' : 'feedback.reject',
          targetType: 'feedback',
          targetId: id,
          ipAddress,
          detail: { note: dto.note ?? null },
        },
      });
      return feedback;
    });

    if (!approved) {
      await Promise.allSettled(
        current.attachments.map((attachment) => this.storage.delete(attachment.storageKey)),
      );
    }
    const { claimCodeHash: _, ...safe } = updated;
    return safe;
  }

  async updateStatus(id: string, dto: UpdateFeedbackStatusDto, ipAddress?: string) {
    const current = await this.prisma.feedback.findUnique({ where: { id } });
    if (!current) throw new NotFoundException('反馈不存在');
    const allowed = STATUS_TRANSITIONS[current.status] ?? [];
    if (!allowed.includes(dto.toStatus)) {
      throw new ConflictException(`不能从 ${current.status} 变更为 ${dto.toStatus}`);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const feedback = await tx.feedback.update({
        where: { id },
        data: {
          status: dto.toStatus,
          resolvedAt: dto.toStatus === FeedbackStatus.RESOLVED ? new Date() : current.resolvedAt,
          statusHistories: {
            create: {
              fromStatus: current.status,
              toStatus: dto.toStatus,
              actorType: HistoryActorType.HANDLER,
              note: dto.note.trim(),
            },
          },
        },
        include: { attachments: true, statusHistories: { orderBy: { createdAt: 'asc' } } },
      });
      await tx.adminAuditLog.create({
        data: {
          action: 'feedback.status.update',
          targetType: 'feedback',
          targetId: id,
          ipAddress,
          detail: { from: current.status, to: dto.toStatus, note: dto.note },
        },
      });
      return feedback;
    });
    const { claimCodeHash: _, ...safe } = updated;
    return safe;
  }

  private publicSelect(): Prisma.FeedbackSelect {
    return {
      id: true,
      title: true,
      content: true,
      category: true,
      location: true,
      status: true,
      publicAt: true,
      createdAt: true,
      updatedAt: true,
      resolvedAt: true,
      attachments: {
        where: { status: AttachmentStatus.APPROVED },
        select: {
          id: true,
          storageUrl: true,
          mimeType: true,
          width: true,
          height: true,
        },
      },
      replies: {
        where: { isPublic: true },
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          content: true,
          actorType: true,
          createdAt: true,
        },
      },
    };
  }

  private generateClaimCode(): string {
    return `FW-${randomBytes(12).toString('base64url').toUpperCase()}`;
  }

  private hashClaimCode(value: string): string {
    return createHash('sha256').update(value.trim().toUpperCase()).digest('hex');
  }
}
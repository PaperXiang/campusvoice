import { Module } from '@nestjs/common';
import { AdminApiKeyGuard } from '../common/admin-api-key.guard';
import { SubmitRateLimitGuard } from '../common/submit-rate-limit.guard';
import { AdminFeedbackController } from './admin-feedback.controller';
import { FeedbackController } from './feedback.controller';
import { FeedbackService } from './feedback.service';

@Module({
  controllers: [FeedbackController, AdminFeedbackController],
  providers: [FeedbackService, AdminApiKeyGuard, SubmitRateLimitGuard],
})
export class FeedbackModule {}
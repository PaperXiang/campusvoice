import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiSecurity, ApiTags } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import { AdminApiKeyGuard } from '../common/admin-api-key.guard';
import { CreateFeedbackReplyDto } from './dto/create-feedback-reply.dto';
import { ListAdminFeedbackDto } from './dto/list-feedback.dto';
import { ReviewFeedbackDto, UpdateFeedbackStatusDto } from './dto/review-feedback.dto';
import { FeedbackService } from './feedback.service';

@ApiTags('admin-feedbacks')
@ApiSecurity('admin-key')
@UseGuards(AdminApiKeyGuard)
@Controller('admin/feedbacks')
export class AdminFeedbackController {
  constructor(private readonly feedbacks: FeedbackService) {}

  @Get()
  list(@Query() query: ListAdminFeedbackDto) {
    return this.feedbacks.listAdmin(query);
  }
  @Get(':id')
  getOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.feedbacks.getAdmin(id);
  }

  @Post(':id/replies')
  reply(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateFeedbackReplyDto,
    @Req() request: FastifyRequest,
  ) {
    return this.feedbacks.addReply(id, dto, request.ip);
  }

  @Patch(':id/review')
  review(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewFeedbackDto,
    @Req() request: FastifyRequest,
  ) {
    return this.feedbacks.review(id, dto, request.ip);
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateFeedbackStatusDto,
    @Req() request: FastifyRequest,
  ) {
    return this.feedbacks.updateStatus(id, dto, request.ip);
  }
}
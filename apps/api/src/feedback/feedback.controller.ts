import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import { SubmitRateLimitGuard } from '../common/submit-rate-limit.guard';
import { CreateFeedbackDto } from './dto/create-feedback.dto';
import { ListPublicFeedbackDto } from './dto/list-feedback.dto';
import { FeedbackService } from './feedback.service';

@ApiTags('feedbacks')
@Controller('feedbacks')
export class FeedbackController {
  constructor(private readonly feedbacks: FeedbackService) {}

  @Get('public')
  listPublic(@Query() query: ListPublicFeedbackDto) {
    return this.feedbacks.listPublic(query);
  }

  @Get('public/:id')
  getPublic(@Param('id', ParseUUIDPipe) id: string) {
    return this.feedbacks.getPublic(id);
  }

  @Get('claim/:claimCode')
  getByClaimCode(@Param('claimCode') claimCode: string) {
    return this.feedbacks.getByClaimCode(claimCode);
  }

  @Post()
  @UseGuards(SubmitRateLimitGuard)
  @ApiOperation({ summary: '匿名提交反馈' })
  create(@Body() dto: CreateFeedbackDto) {
    return this.feedbacks.create(dto);
  }

  @Post(':id/attachments')
  @UseGuards(SubmitRateLimitGuard)
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  async addAttachment(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('claimCode') claimCode: string,
    @Req() request: FastifyRequest,
  ) {
    if (!claimCode) throw new BadRequestException('缺少查询码');
    const file = await request.file();
    if (!file) throw new BadRequestException('请选择图片');
    return this.feedbacks.addAttachment(id, claimCode, {
      buffer: await file.toBuffer(),
      filename: file.filename,
      mimetype: file.mimetype,
    });
  }
}
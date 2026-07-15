import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FeedbackStatus } from '@prisma/client';
import { IsEnum, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class ReviewFeedbackDto {
  @ApiProperty({ enum: ['approve', 'reject'] })
  @IsIn(['approve', 'reject'])
  action!: 'approve' | 'reject';

  @ApiPropertyOptional({ description: '审核意见；驳回时必填' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class UpdateFeedbackStatusDto {
  @ApiProperty({
    enum: [
      FeedbackStatus.ACCEPTED,
      FeedbackStatus.PROCESSING,
      FeedbackStatus.RESOLVED,
      FeedbackStatus.CLOSED,
    ],
  })
  @IsEnum(FeedbackStatus)
  toStatus!: FeedbackStatus;

  @ApiProperty({ example: '后勤部门已安排工作人员现场检查。' })
  @IsString()
  @MinLength(2)
  @MaxLength(500)
  note!: string;
}
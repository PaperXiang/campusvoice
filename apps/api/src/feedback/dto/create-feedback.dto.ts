import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FeedbackCategory } from '@prisma/client';
import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateFeedbackDto {
  @ApiProperty({ example: '东区宿舍热水供应不稳定' })
  @IsString()
  @MinLength(4)
  @MaxLength(80)
  title!: string;

  @ApiProperty({ example: '最近一周晚上十点后经常没有热水，希望排查。' })
  @IsString()
  @MinLength(10)
  @MaxLength(3000)
  content!: string;

  @ApiProperty({ enum: FeedbackCategory })
  @IsEnum(FeedbackCategory)
  category!: FeedbackCategory;

  @ApiPropertyOptional({ example: '东区 3 号宿舍楼' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  location?: string;

  @ApiProperty({ default: true, description: '审核通过后是否同意公开展示' })
  @IsBoolean()
  publicConsent!: boolean;
}
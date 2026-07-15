import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class CreateFeedbackReplyDto {
  @ApiProperty({ example: '相关部门已收到反馈，将于本周内安排现场检查。' })
  @IsString()
  @MinLength(2)
  @MaxLength(1000)
  content!: string;
}
import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { createHash } from 'node:crypto';
import { RedisService } from '../redis/redis.service';

@Injectable()
export class SubmitRateLimitGuard implements CanActivate {
  constructor(private readonly redis: RedisService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<FastifyRequest>();
    const client = await this.redis.getClient();
    const ipHash = createHash('sha256').update(request.ip).digest('hex').slice(0, 24);
    const key = `rate:feedback:${ipHash}`;
    const count = await client.incr(key);
    if (count === 1) await client.expire(key, 60);
    if (count > 8) {
      throw new HttpException('提交过于频繁，请稍后再试', HttpStatus.TOO_MANY_REQUESTS);
    }
    return true;
  }
}
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'node:crypto';
import type { FastifyRequest } from 'fastify';

@Injectable()
export class AdminApiKeyGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const expected = this.config.get<string>('ADMIN_API_KEY');
    if (!expected || expected.length < 8) {
      throw new ServiceUnavailableException('管理员密钥尚未正确配置');
    }

    const request = context.switchToHttp().getRequest<FastifyRequest>();
    const value = request.headers['x-admin-key'];
    const provided = Array.isArray(value) ? value[0] : value;
    if (!provided) throw new UnauthorizedException('缺少管理员密钥');

    const expectedBuffer = Buffer.from(expected);
    const providedBuffer = Buffer.from(provided);
    if (
      expectedBuffer.length !== providedBuffer.length ||
      !timingSafeEqual(expectedBuffer, providedBuffer)
    ) {
      throw new UnauthorizedException('管理员密钥无效');
    }
    return true;
  }
}
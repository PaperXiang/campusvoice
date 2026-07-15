import {
  BadGatewayException,
  BadRequestException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import {
  ImageUploadInput,
  StorageProvider,
  StoredImage,
} from './storage.types';

const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

@Injectable()
export class ImgHubStorageService implements StorageProvider {
  constructor(private readonly config: ConfigService) {}

  async uploadImage(input: ImageUploadInput): Promise<StoredImage> {
    if (!ACCEPTED_TYPES.has(input.mimeType)) {
      throw new BadRequestException('只允许上传 JPG、PNG 或 WebP 图片');
    }

    let processed: Awaited<ReturnType<sharp.Sharp['toBuffer']>>;
    try {
      processed = await sharp(input.buffer, { limitInputPixels: 40_000_000 })
        .rotate()
        .resize({
          width: 2400,
          height: 2400,
          fit: 'inside',
          withoutEnlargement: true,
        })
        .webp({ quality: 84 })
        .toBuffer({ resolveWithObject: true });
    } catch {
      throw new BadRequestException('图片无法解析或文件已损坏');
    }

    const baseUrl = this.config.getOrThrow<string>('IMGHUB_BASE_URL');
    const uploadPath = this.config.get<string>('IMGHUB_UPLOAD_PATH') ?? '/upload?serverCompress=false';
    const fieldName = this.config.get<string>('IMGHUB_UPLOAD_FIELD') ?? 'file';
    const endpoint = new URL(uploadPath, baseUrl).toString();
    const filename = `${randomUUID()}.webp`;
    const form = new FormData();
    form.append(
      fieldName,
      new Blob([new Uint8Array(processed.data)], { type: 'image/webp' }),
      filename,
    );

    const headers = this.authHeaders();
    const response = await fetch(endpoint, { method: 'POST', headers, body: form });
    const text = await response.text();
    if (!response.ok) {
      throw new BadGatewayException(`IMGHub 上传失败：${response.status}`);
    }

    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(text) as Record<string, unknown>;
    } catch {
      throw new BadGatewayException('IMGHub 返回了无法解析的响应');
    }

    const record = this.unwrapPayload(payload);
    const rawUrl = this.pickString(record, ['url', 'src', 'link', 'imageUrl']);
    const url = rawUrl ? this.normalizeUrl(rawUrl, baseUrl) : undefined;
    const key =
      this.pickString(record, ['key', 'path', 'pathname', 'id', 'filename', 'name']) ?? rawUrl;
    if (!url || !key) {
      throw new BadGatewayException('IMGHub 响应中缺少图片 URL 或文件标识');
    }

    return {
      key,
      url,
      mimeType: 'image/webp',
      sizeBytes: processed.data.byteLength,
      width: processed.info.width,
      height: processed.info.height,
    };
  }

  async delete(key: string): Promise<void> {
    const template = this.config.get<string>('IMGHUB_DELETE_PATH');
    if (!template) return;
    const baseUrl = this.config.getOrThrow<string>('IMGHUB_BASE_URL');
    const path = template.replace('{key}', encodeURIComponent(key));
    const response = await fetch(new URL(path, baseUrl), {
      method: 'DELETE',
      headers: this.authHeaders(),
    });
    if (!response.ok && response.status !== 404) {
      throw new BadGatewayException(`IMGHub 删除失败：${response.status}`);
    }
  }

  private authHeaders(): Record<string, string> {
    const apiKey = this.config.get<string>('IMGHUB_API_KEY');
    if (!apiKey) return {};
    const header = this.config.get<string>('IMGHUB_API_KEY_HEADER') ?? 'Authorization';
    const prefix = this.config.get<string>('IMGHUB_API_KEY_PREFIX') ?? 'Bearer';
    return { [header]: prefix ? `${prefix} ${apiKey}` : apiKey };
  }

  private unwrapPayload(payload: unknown): Record<string, unknown> {
    if (Array.isArray(payload)) {
      const first = payload[0];
      return first && typeof first === 'object'
        ? (first as Record<string, unknown>)
        : {};
    }
    if (!payload || typeof payload !== 'object') return {};
    const record = payload as Record<string, unknown>;
    const nested = record.data ?? record.result ?? record.image;
    if (Array.isArray(nested)) {
      const first = nested[0];
      return first && typeof first === 'object'
        ? (first as Record<string, unknown>)
        : {};
    }
    return nested && typeof nested === 'object'
      ? (nested as Record<string, unknown>)
      : record;
  }

  private normalizeUrl(value: string, baseUrl: string): string {
    if (/^https?:\/\//i.test(value)) return value;
    if (value.startsWith('/')) return new URL(value, baseUrl).toString();
    return new URL(`/file/${value.replace(/^\/+/, '')}`, baseUrl).toString();
  }

  private pickString(record: Record<string, unknown>, keys: string[]): string | undefined {
    for (const key of keys) {
      const value = record[key];
      if (typeof value === 'string' && value.length > 0) return value;
    }
    return undefined;
  }
}
export interface ImageUploadInput {
  buffer: Buffer;
  originalName: string;
  mimeType: string;
}

export interface StoredImage {
  key: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  width?: number;
  height?: number;
}

export abstract class StorageProvider {
  abstract uploadImage(input: ImageUploadInput): Promise<StoredImage>;
  abstract delete(key: string): Promise<void>;
}
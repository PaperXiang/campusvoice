import { Global, Module } from '@nestjs/common';
import { ImgHubStorageService } from './imghub-storage.service';
import { StorageProvider } from './storage.types';

@Global()
@Module({
  providers: [
    ImgHubStorageService,
    { provide: StorageProvider, useExisting: ImgHubStorageService },
  ],
  exports: [StorageProvider],
})
export class StorageModule {}
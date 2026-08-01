import { Module } from '@nestjs/common';
import { StorageController } from './storage.controller';
import { StorageService } from './storage.service';
import { MalwareScannerService } from './malware-scanner.service';

@Module({
  controllers: [StorageController],
  providers: [StorageService, MalwareScannerService],
  exports: [StorageService, MalwareScannerService],
})
export class StorageModule {}

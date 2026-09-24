import { FileSystemStoredFile, HasMimeType, IsFile, MaxFileSize } from 'nestjs-form-data';
import { IsNumberString, IsOptional } from 'class-validator';

export class UploadVoiceBioDto {
  @IsFile()
  @MaxFileSize(10e6) // 10MB limit
  @HasMimeType(['audio/*', 'video/*', 'application/octet-stream', 'audio/x-m4a', 'audio/m4a', 'audio/aac', 'audio/mp4'])
  file: FileSystemStoredFile;

  @IsNumberString()
  @IsOptional()
  duration?: string;
}

import { FileSystemStoredFile, HasMimeType, IsFile, MaxFileSize } from 'nestjs-form-data';
import { IsNumberString, IsOptional } from 'class-validator';

export class UploadVoiceBioDto {
  @IsFile()
  @MaxFileSize(10e6) // 10MB limit
  @HasMimeType(['audio/*', 'video/*']) // Video mimetype included because iOS recorders sometimes use quicktime/mp4 containers
  file: FileSystemStoredFile;

  @IsNumberString()
  @IsOptional()
  duration?: string;
}

import { FileSystemStoredFile, HasMimeType, IsFile, MaxFileSize } from 'nestjs-form-data';

export class UploadVerificationSelfieDto {
  @IsFile()
  @MaxFileSize(5e6) // 5MB limit
  @HasMimeType(['image/*'])
  image: FileSystemStoredFile;
}

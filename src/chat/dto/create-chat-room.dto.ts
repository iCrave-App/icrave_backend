import { IsEnum, IsMongoId, IsNotEmpty, IsOptional, IsString } from "class-validator";
import { FileSystemStoredFile, HasMimeType, IsFile, MaxFileSize } from "nestjs-form-data";
import { ChatRoomType } from "../enums";

export class CreateChatRoomDto {
  @IsNotEmpty()
  @IsFile()
  @MaxFileSize(5e6, { each: true })
  @HasMimeType(['image/*'], { each: true })
  avatar: FileSystemStoredFile;

  @IsString()
  @IsNotEmpty()
  groupName: string; 

  @IsString()
  @IsOptional()
  description?: string; 

  @IsNotEmpty()
  @IsMongoId()
  categoryId: string;

  @IsNotEmpty()
  @IsEnum(ChatRoomType)
  roomType: ChatRoomType;
}
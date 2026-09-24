import { ArrayMinSize, IsArray, IsMongoId, IsOptional, IsNumberString, IsString, ValidateNested, ValidateIf } from "class-validator";
import { Type } from "class-transformer";
import { Types } from "mongoose";
import { OnboardingResponseDto } from "./onboarding-question-response.dto";
import { FileSystemStoredFile, HasMimeType, IsFiles, MaxFileSize } from "nestjs-form-data";

export class UpdateUserProfileDto {
  @IsString()
  @IsOptional()
  bio?: string;

  @IsString()
  @IsOptional()
  objective: string;

  @IsOptional()
  @IsNumberString()
  preferredDistance: number;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(5)
  @IsMongoId({ each: true })
  @Type(() => Types.ObjectId)
  interests?: Types.ObjectId[];

  @IsOptional()
  @IsArray()
  @ArrayMinSize(2)
  @IsMongoId({ each: true })
  @Type(() => Types.ObjectId)
  physicalAppearance?: Types.ObjectId[];

  @IsOptional()
  @IsArray()
  @ArrayMinSize(5)
  @ValidateNested({ each: true })
  @Type(() => OnboardingResponseDto)
  answers: OnboardingResponseDto[];

  @IsOptional()
  @IsFiles()
  @ValidateIf((o) => o.images && o.images.length > 0)
  @ArrayMinSize(2)
  @MaxFileSize(5e6, { each: true })
  @HasMimeType(['image/*'], { each: true })
  images?: FileSystemStoredFile[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  existingPictures?: string[];

  @IsNumberString()
  @IsOptional()
  longitude?: string;

  @IsNumberString()
  @IsOptional()
  latitude: string;

  @IsString()
  @IsOptional()
  address: string;
} 
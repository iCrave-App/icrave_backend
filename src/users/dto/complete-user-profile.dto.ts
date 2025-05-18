import { ArrayMinSize, IsArray, IsDateString, IsEmail, IsEnum, 
  IsMongoId, IsNotEmpty, IsNumber, IsNumberString, IsString, Max, Min, ValidateNested } from "class-validator";
import { Type } from "class-transformer";
import { Gender } from "../enums";
import { Types } from "mongoose";
import { OnboardingResponseDto } from "./onboarding-question-response.dto";
import { FileSystemStoredFile, HasMimeType, IsFiles, MaxFileSize, MemoryStoredFile } from "nestjs-form-data";

export class CompleteUserProfileDto {
  @IsString()
  @IsNotEmpty()
  firstName: string;

  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsString()
  @IsNotEmpty()
  objective: string;

  @IsNotEmpty()
  @IsNumberString()
  preferredDistance: number;

  @IsEnum(Gender)
  @IsNotEmpty()
  gender: Gender;

  @IsDateString()
  @IsNotEmpty()
  dob: string;

  @IsNotEmpty()
  @IsArray()
  @ArrayMinSize(5)
  @IsMongoId({ each: true })
  @Type(() => Types.ObjectId)
  interests?: Types.ObjectId[];

  @IsNotEmpty()
  @IsArray()
  @ArrayMinSize(2)
  @IsMongoId({ each: true })
  @Type(() => Types.ObjectId)
  physicalAppearance?: Types.ObjectId[];

  @IsNotEmpty()
  @IsArray()
  @ArrayMinSize(5)
  @ValidateNested({ each: true })
  @Type(() => OnboardingResponseDto)
  answers: OnboardingResponseDto[];

  @IsNotEmpty()
  @IsFiles()
  @ArrayMinSize(2)
  @MaxFileSize(5e6, { each: true })
  @HasMimeType(['image/*'], { each: true })
  images: FileSystemStoredFile[];

  @IsNumberString()
  @IsNotEmpty()
  longitude: string;

  @IsNumberString()
  @IsNotEmpty()
  latitude: string;

  @IsString()
  @IsNotEmpty()
  address: string;
} 
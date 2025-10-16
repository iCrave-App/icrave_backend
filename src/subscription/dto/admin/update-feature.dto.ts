import { IsString, IsOptional, IsBoolean, IsEnum, IsObject, IsArray, MaxLength, Matches } from 'class-validator';
import { Transform } from 'class-transformer';

export class UpdateFeatureDto {
  @IsOptional()
  @IsString()
  @MaxLength(50)
  @Transform(({ value }) => value?.trim()?.toLowerCase())
  @Matches(/^[a-z0-9_-]+$/, {
    message: 'Feature key must contain only lowercase letters, numbers, underscores, and hyphens'
  })
  key?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  @Transform(({ value }) => value?.trim())
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  @Transform(({ value }) => value?.trim())
  description?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, any>;

  @IsOptional()
  @IsEnum(['basic', 'premium', 'enterprise'])
  tier?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];
}
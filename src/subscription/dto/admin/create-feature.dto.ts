import { IsString, IsOptional, IsBoolean, IsEnum, IsArray, IsObject, MaxLength, Matches } from 'class-validator';

export class CreateFeatureDto {
  @IsString()
  @MaxLength(50)
  @Matches(/^[a-z0-9_-]+$/, { message: 'Key must contain only lowercase letters, numbers, underscores, and hyphens' })
  key: string;

  @IsString()
  @MaxLength(100)
  name: string;

  @IsString()
  @MaxLength(500)
  description: string;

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
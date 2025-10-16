import { IsString, IsOptional, IsNumber, IsEnum, IsDateString, IsObject, IsBoolean, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateCategoryFeatureDto {
  @IsString()
  categoryId: string;

  @IsString()
  featureId: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsObject()
  configuration?: Record<string, any>;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  limit?: number;

  @IsOptional()
  @IsEnum(['unlimited', 'limited', 'disabled'])
  accessType?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  priority?: number;

  @IsOptional()
  @IsDateString()
  validFrom?: Date;

  @IsOptional()
  @IsDateString()
  validUntil?: Date;
}
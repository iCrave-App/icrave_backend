import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsBoolean,
  IsNumber,
  IsObject,
  IsArray,
  MaxLength,
  Min,
  Matches,
  ValidateNested,
  IsEnum,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CategoryFeatureConfigDto {
  @IsString()
  @IsNotEmpty()
  featureId: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean = true;

  @IsOptional()
  @IsObject()
  configuration?: Record<string, any>;

  @IsOptional()
  @IsNumber()
  @Min(0)
  limit?: number;

  @IsOptional()
  @IsEnum(['unlimited', 'limited', 'disabled'])
  accessType?: string = 'unlimited';

  @IsOptional()
  @IsNumber()
  @Min(0)
  priority?: number = 0;
}

export class CreateSubscriptionPlanCategoryDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  description: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  @Matches(/^[a-z0-9_-]+$/, {
    message: 'Slug must contain only lowercase letters, numbers, hyphens, and underscores',
  })
  slug: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean = true;

  @IsNumber()
  @IsOptional()
  @Min(1)
  displayOrder?: number = 1;

  @IsObject()
  @IsOptional()
  metadata?: Record<string, any>;

  @IsString()
  @IsOptional()
  @MaxLength(7)
  @Matches(/^#[0-9A-Fa-f]{6}$/, {
    message: 'Color must be a valid hex color code (e.g., #FF0000)',
  })
  color?: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  icon?: string;

  @IsBoolean()
  @IsOptional()
  canBeUpgraded?: boolean = true;

  @IsArray()
  @IsOptional()
  @IsString({ each: true })
  featureIds?: string[];

  @IsArray()
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => CategoryFeatureConfigDto)
  features?: CategoryFeatureConfigDto[];
}
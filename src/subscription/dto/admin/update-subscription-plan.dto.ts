import { IsString, IsOptional, IsNumber, IsBoolean, IsEnum, IsObject, MaxLength, Min, Matches } from 'class-validator';
import { Transform } from 'class-transformer';

export class UpdateSubscriptionPlanDto {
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
  @IsString()
  @Transform(({ value }) => value?.trim())
  @Matches(/^[a-zA-Z0-9_.-]+$/, {
    message: 'RevenueCat product ID must contain only alphanumeric characters, underscores, dots, and hyphens'
  })
  revenueCatProductId?: string;

  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  @Matches(/^[a-zA-Z0-9_.-]+$/, {
    message: 'RevenueCat product ID must contain only alphanumeric characters, underscores, dots, and hyphens'
  })
  revenueProductIdentifier?: string;

  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  @Matches(/^[a-zA-Z0-9_.-]+$/, {
    message: 'RevenueCat Entitlement must contain only alphanumeric characters, underscores, dots, and hyphens'
  })
  revenueCatEntitlement?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, any>;

  @IsOptional()
  @IsNumber()
  @Min(0)
  displayOrder?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  price?: number;

  @IsOptional()
  @IsEnum(['monthly', 'yearly', 'lifetime', 'weekly'])
  billingPeriod?: string;
}
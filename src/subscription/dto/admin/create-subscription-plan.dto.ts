import { IsString, IsOptional, IsNumber, IsBoolean, IsEnum, IsObject, IsMongoId, MaxLength, Min, Matches } from 'class-validator';
import { Transform } from 'class-transformer';

export class CreateSubscriptionPlanDto {
  @IsString()
  @MaxLength(100)
  @Transform(({ value }) => value?.trim())
  name: string;

  @IsMongoId()
  categoryId: string;

  @IsString()
  @MaxLength(500)
  @Transform(({ value }) => value?.trim())
  description: string;

  @IsString()
  @Transform(({ value }) => value?.trim())
  @Matches(/^[a-zA-Z0-9_.-]+$/, {
    message: 'RevenueCat product ID must contain only alphanumeric characters, underscores, dots, and hyphens'
  })
  revenueCatProductId: string;

  @IsString()
  @Transform(({ value }) => value?.trim())
  @Matches(/^[a-zA-Z0-9_.-]+$/, {
    message: 'RevenueCat product Identifier must contain only alphanumeric characters, underscores, dots, and hyphens'
  })
  revenueProductIdentifier: string;

  @IsString()
  @Transform(({ value }) => value?.trim())
  @Matches(/^[a-zA-Z0-9_.-]+$/, {
    message: 'RevenueCat Entitlement must contain only alphanumeric characters, underscores, dots, and hyphens'
  })
  revenueCatEntitlement: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean = true;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, any>;

  @IsOptional()
  @IsNumber()
  @Min(0)
  displayOrder?: number = 0;

  @IsOptional()
  @IsNumber()
  @Min(0)
  price?: number;

  @IsOptional()
  @IsEnum(['monthly', 'yearly', 'lifetime', 'weekly'])
  billingPeriod?: string = 'monthly';
}
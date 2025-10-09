import { IsString, IsEnum, IsOptional, IsObject } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { PaymentPlatform, SubscriptionPlan } from '../enums/payment-platform.enum';

export class VerifyGooglePlayPurchaseDto {
  @ApiProperty({ description: 'Google Play purchase token' })
  @IsString()
  purchaseToken: string;

  @ApiProperty({ description: 'Product ID from Google Play' })
  @IsString()
  productId: string;

  @ApiProperty({ description: 'Package name of the app' })
  @IsString()
  packageName: string;

  @ApiProperty({ enum: SubscriptionPlan })
  @IsEnum(SubscriptionPlan)
  plan: SubscriptionPlan;
}

export class VerifyAppStorePurchaseDto {
  @ApiProperty({ description: 'App Store receipt data (base64)' })
  @IsString()
  receiptData: string;

  @ApiProperty({ description: 'Product ID from App Store' })
  @IsString()
  productId: string;

  @ApiProperty({ enum: SubscriptionPlan })
  @IsEnum(SubscriptionPlan)
  plan: SubscriptionPlan;

  @ApiProperty({ description: 'Sandbox environment flag', required: false })
  @IsOptional()
  sandbox?: boolean;
}

export class CreateSubscriptionDto {
  @ApiProperty({ enum: PaymentPlatform })
  @IsEnum(PaymentPlatform)
  platform: PaymentPlatform;

  @ApiProperty({ enum: SubscriptionPlan })
  @IsEnum(SubscriptionPlan)
  plan: SubscriptionPlan;

  @ApiProperty({ description: 'Transaction ID from payment platform' })
  @IsString()
  transactionId: string;

  @ApiProperty({ description: 'Platform-specific data', required: false })
  @IsOptional()
  @IsObject()
  platformData?: Record<string, any>;
}
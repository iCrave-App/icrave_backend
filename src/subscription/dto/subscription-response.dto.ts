import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsString,
  IsOptional,
  IsDate,
  IsArray,
  ValidateNested,
} from 'class-validator';

export class BaseResponseDto<T> {

  success: boolean;

  @ApiProperty({ description: 'Response message' })
  @IsString()
  message: string;

  @ApiProperty({ description: 'Response data' })
  data: T;
}

export class UserSubscriptionDto {
  @ApiProperty({ description: 'Subscription ID' })
  @IsString()
  _id: string;

  @ApiProperty({ description: 'User ID' })
  @IsString()
  userId: string;

  @ApiProperty({ description: 'Subscription plan ID' })
  @IsString()
  subscriptionPlanId: string;

  @ApiProperty({ description: 'RevenueCat app user ID' })
  @IsString()
  revenueCatAppUserId: string;

  @ApiProperty({
    description: 'Subscription status',
    enum: ['active', 'canceled', 'expired', 'trial'],
  })
  @IsString()
  status: string;

  @ApiProperty({ description: 'Subscription start date' })
  @IsDate()
  startedAt: Date;

  @ApiProperty({ description: 'Subscription expiration date', required: false })
  @IsOptional()
  @IsDate()
  expiresAt?: Date;

  @ApiProperty({
    description: 'Subscription cancellation date',
    required: false,
  })
  @IsOptional()
  @IsDate()
  canceledAt?: Date;

  @ApiProperty({ description: 'RevenueCat data', required: false })
  @IsOptional()
  revenueCatData?: Record<string, any>;
}

export class SubscriptionPlanDto {
  @ApiProperty({ description: 'Plan ID' })
  @IsString()
  _id: string;

  @ApiProperty({ description: 'Plan name' })
  @IsString()
  name: string;

  @ApiProperty({ description: 'Plan description' })
  @IsString()
  description: string;

  @ApiProperty({ description: 'RevenueCat product ID' })
  @IsString()
  revenueCatProductId: string;

  @ApiProperty({ description: 'Whether the plan is active' })
  @IsBoolean()
  isActive: boolean;

  @ApiProperty({ description: 'Plan metadata', required: false })
  @IsOptional()
  metadata?: Record<string, any>;

  @ApiProperty({ description: 'Display order' })
  displayOrder: number;
}

export class FeatureDto {
  @ApiProperty({ description: 'Feature ID' })
  @IsString()
  _id: string;

  @ApiProperty({ description: 'Feature key' })
  @IsString()
  key: string;

  @ApiProperty({ description: 'Feature name' })
  @IsString()
  name: string;

  @ApiProperty({ description: 'Feature description' })
  @IsString()
  description: string;

  @ApiProperty({ description: 'Whether the feature is active' })
  @IsBoolean()
  isActive: boolean;

  @ApiProperty({ description: 'Feature metadata', required: false })
  @IsOptional()
  metadata?: Record<string, any>;
}

export class UserSubscriptionStatusDto {
  @ApiProperty({
    description: 'User subscription details',
    type: UserSubscriptionDto,
    required: false,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => UserSubscriptionDto)
  subscription: UserSubscriptionDto | null;

  @ApiProperty({
    description: 'Subscription plan details',
    type: SubscriptionPlanDto,
    required: false,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => SubscriptionPlanDto)
  plan: SubscriptionPlanDto | null;

  @ApiProperty({ description: 'Whether the subscription is currently active' })
  @IsBoolean()
  isActive: boolean;

  @ApiProperty({ description: 'Subscription expiration date', required: false })
  @IsOptional()
  @IsDate()
  expiresAt?: Date;

  @ApiProperty({ description: 'List of entitled feature keys', type: [String] })
  @IsArray()
  @IsString({ each: true })
  features: string[];
}

export class FeatureEntitlementDto {
  @ApiProperty({ description: 'Feature details', type: FeatureDto })
  @ValidateNested()
  @Type(() => FeatureDto)
  feature: FeatureDto;

  @ApiProperty({ description: 'Whether the user is entitled to this feature' })
  @IsBoolean()
  isEntitled: boolean;

  @ApiProperty({ description: 'Feature configuration', required: false })
  @IsOptional()
  configuration?: Record<string, any>;
}

export class SubscriptionPlanWithFeaturesDto extends SubscriptionPlanDto {
  @ApiProperty({
    description: 'Features included in this plan',
    type: [FeatureDto],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FeatureDto)
  features: FeatureDto[];
}

export class UserSubscriptionStatusResponseDto extends BaseResponseDto<UserSubscriptionStatusDto> {
  @ApiProperty({ type: UserSubscriptionStatusDto })
  @ValidateNested()
  @Type(() => UserSubscriptionStatusDto)
  data: UserSubscriptionStatusDto;
}

export class FeatureEntitlementResponseDto extends BaseResponseDto<
  FeatureEntitlementDto[]
> {
  @ApiProperty({ type: [FeatureEntitlementDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FeatureEntitlementDto)
  data: FeatureEntitlementDto[];
}

export class SubscriptionPlanResponseDto extends BaseResponseDto<
  SubscriptionPlanWithFeaturesDto[]
> {
  @ApiProperty({ type: [SubscriptionPlanWithFeaturesDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SubscriptionPlanWithFeaturesDto)
  data: SubscriptionPlanWithFeaturesDto[];
}

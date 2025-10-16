import {
  IsString,
  IsNotEmpty,
  IsEnum,
  IsObject,
  IsOptional,
  IsDateString,
  ValidateNested,
  IsNumber,
} from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Enum for RevenueCat webhook event types
 */
export enum WebhookEventType {
  INITIAL_PURCHASE = 'INITIAL_PURCHASE',
  RENEWAL = 'RENEWAL',
  CANCELLATION = 'CANCELLATION',
  EXPIRATION = 'EXPIRATION',
  PRODUCT_CHANGE = 'PRODUCT_CHANGE',
  BILLING_ISSUE = 'BILLING_ISSUE',
  UNCANCELLATION = 'UNCANCELLATION',
  NON_RENEWING_PURCHASE = 'NON_RENEWING_PURCHASE',
  SUBSCRIPTION_PAUSED = 'SUBSCRIPTION_PAUSED',
  TRANSFER = 'TRANSFER',
}

/**
 * DTO for RevenueCat subscriber information
 */
export class SubscriberDto {
  @IsString()
  @IsNotEmpty()
  original_app_user_id: string;

  @IsString()
  @IsNotEmpty()
  original_application_version: string;

  @IsObject()
  @IsOptional()
  subscriber_attributes?: Record<string, any>;

  @IsDateString()
  first_seen: string;

  @IsString()
  @IsNotEmpty()
  rc_attribution?: string;
}

/**
 * DTO for RevenueCat product information
 */
export class ProductDto {
  @IsString()
  @IsNotEmpty()
  identifier: string;

  @IsString()
  @IsNotEmpty()
  display_name: string;
}

/**
 * DTO for RevenueCat entitlement information
 */
export class EntitlementDto {
  @IsDateString()
  expires_date: string;

  @IsDateString()
  purchase_date: string;

  @IsString()
  @IsNotEmpty()
  product_identifier: string;
}

/**
 * DTO for RevenueCat transaction information
 */
export class TransactionDto {
  @IsString()
  @IsNotEmpty()
  id: string;

  @IsDateString()
  purchase_date: string;

  @IsString()
  @IsNotEmpty()
  product_id: string;

  @IsString()
  @IsNotEmpty()
  store: string;

  @IsNumber()
  @IsOptional()
  price?: number;

  @IsString()
  @IsOptional()
  currency?: string;

  @IsString()
  @IsOptional()
  original_transaction_id?: string;

  @IsDateString()
  @IsOptional()
  expires_date?: string;

  @IsString()
  @IsOptional()
  environment?: string;
}

/**
 * DTO for RevenueCat webhook event data
 */
export class WebhookEventDataDto {
  @ValidateNested()
  @Type(() => SubscriberDto)
  subscriber: SubscriberDto;

  @ValidateNested()
  @Type(() => ProductDto)
  @IsOptional()
  product?: ProductDto;

  @IsObject()
  @IsOptional()
  entitlements?: Record<string, EntitlementDto>;

  @ValidateNested()
  @Type(() => TransactionDto)
  @IsOptional()
  transaction?: TransactionDto;

  @IsDateString()
  @IsOptional()
  expiration_at_ms?: string;

  @IsDateString()
  @IsOptional()
  purchased_at_ms?: string;

  @IsString()
  @IsOptional()
  store?: string;

  @IsString()
  @IsOptional()
  environment?: string;

  @IsString()
  @IsOptional()
  presented_offering_identifier?: string;

  @IsObject()
  @IsOptional()
  price?: {
    amount_micros: number;
    currency_code: string;
  };
}

/**
 * Main DTO for RevenueCat webhook events
 */
export class WebhookEventDto {
  @IsString()
  @IsNotEmpty()
  api_version: string;

  @IsEnum(WebhookEventType)
  event_type: WebhookEventType;

  @IsString()
  @IsNotEmpty()
  app_id: string;

  @ValidateNested()
  @Type(() => WebhookEventDataDto)
  event: WebhookEventDataDto;

  @IsDateString()
  event_timestamp_ms: string;

  @IsString()
  @IsOptional()
  id?: string;
}
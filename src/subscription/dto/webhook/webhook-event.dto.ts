import {
  IsString,
  IsNotEmpty,
  IsEnum,
  IsObject,
  IsOptional,
  IsNumber,
  IsBoolean,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Enum for RevenueCat webhook event types
 * Based on official RevenueCat documentation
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
  REFUND = 'REFUND',
  REFUND_REVERSED = 'REFUND_REVERSED',
  SUBSCRIPTION_EXTENDED = 'SUBSCRIPTION_EXTENDED',
  INVOICE_ISSUANCE = 'INVOICE_ISSUANCE',
  TEMPORARY_ENTITLEMENT_GRANT = 'TEMPORARY_ENTITLEMENT_GRANT',
  VIRTUAL_CURRENCY_TRANSACTION = 'VIRTUAL_CURRENCY_TRANSACTION',
}

/**
 * Enum for RevenueCat stores
 */
export enum RevenueCatStore {
  APP_STORE = 'APP_STORE',
  PLAY_STORE = 'PLAY_STORE',
  AMAZON = 'AMAZON',
  STRIPE = 'STRIPE',
  RC_BILLING = 'RC_BILLING',
}

/**
 * Enum for RevenueCat environments
 */
export enum RevenueCatEnvironment {
  SANDBOX = 'SANDBOX',
  PRODUCTION = 'PRODUCTION',
}

/**
 * Enum for period types
 */
export enum PeriodType {
  NORMAL = 'NORMAL',
  TRIAL = 'TRIAL',
  INTRO = 'INTRO',
}

/**
 * Enum for cancel reasons
 */
export enum CancelReason {
  UNSUBSCRIBE = 'UNSUBSCRIBE',
  BILLING_ERROR = 'BILLING_ERROR',
  DEVELOPER_INITIATED = 'DEVELOPER_INITIATED',
  PRICE_INCREASE = 'PRICE_INCREASE',
  CUSTOMER_SUPPORT = 'CUSTOMER_SUPPORT',
  UNKNOWN = 'UNKNOWN',
}

/**
 * Enum for expiration reasons
 */
export enum ExpirationReason {
  UNSUBSCRIBE = 'UNSUBSCRIBE',
  BILLING_ERROR = 'BILLING_ERROR',
  DEVELOPER_INITIATED = 'DEVELOPER_INITIATED',
  PRICE_INCREASE = 'PRICE_INCREASE',
  CUSTOMER_SUPPORT = 'CUSTOMER_SUPPORT',
  UNKNOWN = 'UNKNOWN',
}

/**
 * DTO for subscriber attributes
 */
export class SubscriberAttributeDto {
  @IsString()
  value: string;

  @IsNumber()
  updated_at_ms: number;
}

/**
 * DTO for RevenueCat webhook event data
 * Based on official RevenueCat webhook structure
 */
export class WebhookEventDataDto {
  // Event identification
  @IsString()
  @IsNotEmpty()
  id: string;

  @IsNumber()
  event_timestamp_ms: number;

  @IsString()
  @IsNotEmpty()
  app_id: string;

  @IsEnum(WebhookEventType)
  type: WebhookEventType;

  // Product information
  @IsString()
  @IsOptional()
  product_id?: string;

  @IsEnum(PeriodType)
  @IsOptional()
  period_type?: PeriodType;

  // Timing information
  @IsNumber()
  @IsOptional()
  purchased_at_ms?: number;

  @IsNumber()
  @IsOptional()
  expiration_at_ms?: number;

  @IsNumber()
  @IsOptional()
  auto_resume_at_ms?: number;

  // Environment and store
  @IsEnum(RevenueCatEnvironment)
  environment: RevenueCatEnvironment;

  @IsEnum(RevenueCatStore)
  store: RevenueCatStore;

  // Transaction information
  @IsString()
  @IsOptional()
  transaction_id?: string;

  @IsString()
  @IsOptional()
  original_transaction_id?: string;

  // User information
  @IsString()
  @IsNotEmpty()
  app_user_id: string;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  aliases?: string[];

  @IsString()
  @IsOptional()
  original_app_user_id?: string;

  // Entitlements
  @IsString()
  @IsOptional()
  entitlement_id?: string;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  entitlement_ids?: string[];

  // Offering information
  @IsString()
  @IsOptional()
  presented_offering_id?: string;

  // Pricing information
  @IsString()
  @IsOptional()
  currency?: string;

  @IsNumber()
  @IsOptional()
  price?: number;

  @IsNumber()
  @IsOptional()
  price_in_purchased_currency?: number;

  // Revenue sharing
  @IsNumber()
  @IsOptional()
  takehome_percentage?: number;

  @IsNumber()
  @IsOptional()
  tax_percentage?: number;

  @IsNumber()
  @IsOptional()
  commission_percentage?: number;

  // Additional information
  @IsString()
  @IsOptional()
  country_code?: string;

  @IsBoolean()
  @IsOptional()
  is_family_share?: boolean;

  @IsString()
  @IsOptional()
  offer_code?: string;

  // Cancellation/Expiration specific
  @IsEnum(CancelReason)
  @IsOptional()
  cancel_reason?: CancelReason;

  @IsEnum(ExpirationReason)
  @IsOptional()
  expiration_reason?: ExpirationReason;

  // Product change specific
  @IsString()
  @IsOptional()
  new_product_id?: string;

  // Trial specific
  @IsBoolean()
  @IsOptional()
  is_trial_conversion?: boolean;

  // Transfer specific
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  transferred_from?: string[];

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  transferred_to?: string[];

  // Renewal specific
  @IsNumber()
  @IsOptional()
  renewal_number?: number;

  // Subscriber attributes
  @IsObject()
  @IsOptional()
  subscriber_attributes?: Record<string, SubscriberAttributeDto>;

  // Metadata
  @IsObject()
  @IsOptional()
  metadata?: any;

  // Virtual currency specific
  @IsArray()
  @IsOptional()
  adjustments?: Array<{
    amount: number;
    currency: {
      code: string;
      description: string;
      name: string;
    };
  }>;

  @IsString()
  @IsOptional()
  product_display_name?: string;

  @IsString()
  @IsOptional()
  purchase_environment?: string;

  @IsString()
  @IsOptional()
  source?: string;

  @IsString()
  @IsOptional()
  virtual_currency_transaction_id?: string;
}

/**
 * Main DTO for RevenueCat webhook events
 * Based on official RevenueCat webhook structure
 */
export class WebhookEventDto {
  @IsString()
  @IsNotEmpty()
  api_version: string;

  @ValidateNested()
  @Type(() => WebhookEventDataDto)
  event: WebhookEventDataDto;
}
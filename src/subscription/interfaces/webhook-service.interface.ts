export interface IWebhookService {
  processWebhook(payload: IRevenueCatWebhookPayload): Promise<void>;
  verifyWebhookSignature(payload: string, signature: string): boolean;
}

export enum RevenueCatEventType {
  INITIAL_PURCHASE = 'INITIAL_PURCHASE',
  RENEWAL = 'RENEWAL',
  CANCELLATION = 'CANCELLATION',
  EXPIRATION = 'EXPIRATION',
  PRODUCT_CHANGE = 'PRODUCT_CHANGE',
  BILLING_ISSUE = 'BILLING_ISSUE',
  SUBSCRIBER_ALIAS = 'SUBSCRIBER_ALIAS',
}

export interface IRevenueCatWebhookPayload {
  api_version: string;
  event: {
    id: string;
    type: RevenueCatEventType;
    event_timestamp_ms: number;
    app_user_id: string;
    aliases?: string[];
    original_app_user_id?: string;
    product_id: string;
    period_type: string;
    purchased_at_ms: number;
    expiration_at_ms?: number;
    environment: string;
    entitlement_id?: string;
    entitlement_ids?: string[];
    presented_offering_id?: string;
    transaction_id: string;
    original_transaction_id: string;
    is_family_share?: boolean;
    country_code?: string;
    app_id: string;
    offer_code?: string;
    currency?: string;
    price?: number;
    price_in_purchased_currency?: number;
    subscriber_attributes?: Record<string, any>;
    store?: string;
    takehome_percentage?: number;
    commission_percentage?: number;
  };
}

export interface IWebhookProcessingResult {
  success: boolean;
  eventId: string;
  eventType: RevenueCatEventType;
  appUserId: string;
  error?: string;
}
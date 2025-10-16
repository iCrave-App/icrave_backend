import { RevenueCatEventType } from './webhook-service.interface';

export interface IWebhookEventDto {
  signature: string;
  payload: string;
}

export interface IWebhookResponseDto {
  success: boolean;
  message: string;
  eventId?: string;
}

export interface IProcessedWebhookEvent {
  eventId: string;
  eventType: RevenueCatEventType;
  appUserId: string;
  productId: string;
  transactionId: string;
  timestamp: Date;
  processed: boolean;
  error?: string;
}
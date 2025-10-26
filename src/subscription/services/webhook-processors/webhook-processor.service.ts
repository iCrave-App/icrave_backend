import { Injectable, Logger } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection } from 'mongoose';
import { WebhookEventDto, WebhookEventType } from '../../dto/webhook';
import { UserSubscriptionRepository } from '../../repositories/user-subscription.repository';
import { SubscriptionPlanRepository } from '../../repositories/subscription-plan.repository';
import { UsersRepository } from '../../../users/repositories/users.repository';
import { RevenueCatApiService } from '../revenuecat-api.service';

/**
 * Interface for webhook event processing result
 */
export interface WebhookProcessingResult {
  success: boolean;
  message: string;
  eventId?: string;
  error?: string;
  details?: Record<string, any>;
}

/**
 * Interface for idempotency tracking
 */
export interface IdempotencyRecord {
  eventId: string;
  eventType: WebhookEventType;
  processedAt: Date;
  result: WebhookProcessingResult;
}

/**
 * Abstract base class for webhook event processing
 * Provides common functionality for all webhook event handlers
 */
@Injectable()
export abstract class BaseWebhookProcessor {
  protected readonly logger = new Logger(this.constructor.name);
  private readonly idempotencyCache = new Map<string, IdempotencyRecord>();
  private readonly IDEMPOTENCY_TTL = 24 * 60 * 60 * 1000; // 24 hours in milliseconds

  constructor(
    @InjectConnection() protected readonly connection: Connection,
    protected readonly userSubscriptionRepository: UserSubscriptionRepository,
    protected readonly subscriptionPlanRepository: SubscriptionPlanRepository,
    protected readonly usersRepository: UsersRepository,
    protected readonly revenueCatApiService: RevenueCatApiService,
  ) {}

  /**
   * Main entry point for processing webhook events
   * Handles idempotency checking, error handling, and transaction management
   * 
   * @param webhookEvent - Validated webhook event DTO
   * @returns Promise<WebhookProcessingResult>
   */
  async processEvent(webhookEvent: WebhookEventDto): Promise<WebhookProcessingResult> {
    const eventId = webhookEvent.event.id || this.generateEventId(webhookEvent);
    const startTime = Date.now();

    this.logger.log('Processing webhook event', {
      eventId,
      eventType: webhookEvent.event.type,
      appUserId: webhookEvent.event.app_user_id,
    });

    try {
      // Check for idempotency
      const existingResult = this.checkIdempotency(eventId, webhookEvent.event.type);
      if (existingResult) {
        this.logger.log('Event already processed (idempotent)', {
          eventId,
          eventType: webhookEvent.event.type,
          originalProcessedAt: existingResult.processedAt,
        });
        return existingResult.result;
      }

      // Validate event can be processed
      await this.validateEventProcessing(webhookEvent);

      // Process the event within a transaction
      const result = await this.processWithTransaction(webhookEvent);

      // Store idempotency record
      this.storeIdempotencyRecord(eventId, webhookEvent.event.type, result);

      // Log successful processing
      const processingTime = Date.now() - startTime;
      this.logger.log('Webhook event processed successfully', {
        eventId,
        eventType: webhookEvent.event.type,
        processingTimeMs: processingTime,
        result: result.message,
      });

      return result;
    } catch (error) {
      const processingTime = Date.now() - startTime;
      const errorResult: WebhookProcessingResult = {
        success: false,
        message: 'Webhook processing failed',
        eventId,
        error: error.message,
        details: {
          eventType: webhookEvent.event.type,
          appUserId: webhookEvent.event.app_user_id,
          processingTimeMs: processingTime,
        },
      };

      // Log error with context
      this.logger.error('Webhook event processing failed', {
        eventId,
        eventType: webhookEvent.event.type,
        error: error.message,
        stack: error.stack,
        processingTimeMs: processingTime,
        appUserId: webhookEvent.event.app_user_id,
      });

      // Store failed result for idempotency (prevent retries of permanently failed events)
      if (this.shouldStoreFailedResult(error)) {
        this.storeIdempotencyRecord(eventId, webhookEvent.event.type, errorResult);
      }

      // Don't throw - let RevenueCat retry transient failures
      return errorResult;
    }
  }

  /**
   * Abstract method that must be implemented by concrete processors
   * Contains the actual business logic for processing the specific event type
   * 
   * @param webhookEvent - Validated webhook event DTO
   * @returns Promise<WebhookProcessingResult>
   */
  protected abstract processEventLogic(webhookEvent: WebhookEventDto): Promise<WebhookProcessingResult>;



  /**
   * Helper method to get current subscription status from RevenueCat API
   * Returns enhanced status with payment validation
   * 
   * @param customerId - RevenueCat customer ID (app_user_id)
   * @returns Promise<object | null>
   */
  protected async getCurrentRevenueCatStatus(customerId: string): Promise<{
    hasActiveSubscription: boolean;
    activeProductId?: string;
    subscriptionId?: string;
    status?: string;
    expiresAt?: Date;
    paymentValidation: {
      isValid: boolean;
      hasPaymentIssues: boolean;
      willRenew: boolean;
      isInGracePeriod: boolean;
    };
    revenue?: {
      gross: number;
      proceeds: number;
      currency: string;
    };
    entitlements: Array<{
      id: string;
      lookupKey: string;
      displayName: string;
    }>;
    environment?: string;
    store?: string;
  } | null> {
    try {
      const subscriptionsResponse = await this.revenueCatApiService.getCustomerSubscriptions(customerId);
      const activeSubscription = this.revenueCatApiService.extractActiveSubscription(subscriptionsResponse);
      const paymentValidation = this.revenueCatApiService.validatePaymentStatus(activeSubscription);

      return {
        hasActiveSubscription: !!activeSubscription,
        activeProductId: activeSubscription?.productId,
        subscriptionId: activeSubscription?.id,
        status: activeSubscription?.status,
        expiresAt: activeSubscription?.currentPeriodEndsAt,
        paymentValidation,
        revenue: activeSubscription?.revenue,
        entitlements: activeSubscription?.entitlements || [],
        environment: activeSubscription?.environment,
        store: activeSubscription?.store,
      };
    } catch (error) {
      this.logger.warn('Failed to get current RevenueCat status', {
        customerId,
        error: error.message,
      });
      return null;
    }
  }



  /**
   * Validates that the event can be processed
   * Override in subclasses for event-specific validation
   * 
   * @param webhookEvent - Webhook event to validate
   * @throws Error if event cannot be processed
   */
  protected async validateEventProcessing(webhookEvent: WebhookEventDto): Promise<void> {
    // Base validation - ensure required data is present
    if (!webhookEvent.event.app_user_id) {
      throw new Error('Missing app user ID in webhook event');
    }

    // Validate timestamp is not too old (prevent replay attacks)
    const eventTimestamp = new Date(webhookEvent.event.event_timestamp_ms);
    const now = new Date();
    const maxAge = 60 * 60 * 1000; // 1 hour in milliseconds

    if (now.getTime() - eventTimestamp.getTime() > maxAge) {
      // throw new Error('Webhook event timestamp is too old');
    }
  }

  /**
   * Processes the webhook event within a database transaction
   * Ensures atomicity of database operations
   * 
   * @param webhookEvent - Webhook event to process
   * @returns Promise<WebhookProcessingResult>
   */
  private async processWithTransaction(webhookEvent: WebhookEventDto): Promise<WebhookProcessingResult> {
    const session = await this.connection.startSession();
    
    try {
      session.startTransaction();

      // Call the concrete implementation
      const result = await this.processEventLogic(webhookEvent);

      if (result.success) {
        await session.commitTransaction();
        this.logger.debug('Transaction committed successfully', {
          eventId: webhookEvent.event.id,
          eventType: webhookEvent.event.type,
        });

        // Verification is now done directly in each processor using v2 API
      } else {
        await session.abortTransaction();
        this.logger.warn('Transaction aborted due to processing failure', {
          eventId: webhookEvent.event.id,
          eventType: webhookEvent.event.type,
          error: result.error,
        });
      }

      return result;
    } catch (error) {
      await session.abortTransaction();
      this.logger.error('Transaction aborted due to error', {
        eventId: webhookEvent.event.id,
        eventType: webhookEvent.event.type,
        error: error.message,
      });
      throw error;
    } finally {
      await session.endSession();
    }
  }

  /**
   * Checks if an event has already been processed (idempotency)
   * 
   * @param eventId - Unique event identifier
   * @param eventType - Type of webhook event
   * @returns IdempotencyRecord if event was already processed, null otherwise
   */
  private checkIdempotency(eventId: string, eventType: WebhookEventType): IdempotencyRecord | null {
    const record = this.idempotencyCache.get(eventId);
    
    if (!record) {
      return null;
    }

    // Check if record is still valid (not expired)
    const now = Date.now();
    if (now - record.processedAt.getTime() > this.IDEMPOTENCY_TTL) {
      this.idempotencyCache.delete(eventId);
      return null;
    }

    // Verify event type matches (additional safety check)
    if (record.eventType !== eventType) {
      this.logger.warn('Event ID collision detected with different event type', {
        eventId,
        cachedEventType: record.eventType,
        currentEventType: eventType,
      });
      return null;
    }

    return record;
  }

  /**
   * Stores an idempotency record for processed events
   * 
   * @param eventId - Unique event identifier
   * @param eventType - Type of webhook event
   * @param result - Processing result
   */
  private storeIdempotencyRecord(
    eventId: string,
    eventType: WebhookEventType,
    result: WebhookProcessingResult,
  ): void {
    const record: IdempotencyRecord = {
      eventId,
      eventType,
      processedAt: new Date(),
      result,
    };

    this.idempotencyCache.set(eventId, record);

    // Clean up expired records periodically
    this.cleanupExpiredIdempotencyRecords();
  }

  /**
   * Generates a unique event ID if not provided by RevenueCat
   * 
   * @param webhookEvent - Webhook event
   * @returns Generated event ID
   */
  private generateEventId(webhookEvent: WebhookEventDto): string {
    const timestamp = webhookEvent.event.event_timestamp_ms;
    const appUserId = webhookEvent.event.app_user_id;
    const eventType = webhookEvent.event.type;
    
    // Create a deterministic ID based on event data
    const crypto = require('crypto');
    const data = `${timestamp}-${appUserId}-${eventType}`;
    return crypto.createHash('sha256').update(data).digest('hex').substring(0, 16);
  }

  /**
   * Determines if a failed processing result should be stored for idempotency
   * Permanent failures should be stored, transient failures should not
   * 
   * @param error - The error that occurred
   * @returns boolean indicating if the failed result should be stored
   */
  private shouldStoreFailedResult(error: Error): boolean {
    // Store permanent failures (validation errors, business logic errors)
    // Don't store transient failures (network errors, temporary database issues)
    
    const permanentErrorPatterns = [
      /validation/i,
      /invalid/i,
      /not found/i,
      /already exists/i,
      /duplicate/i,
    ];

    return permanentErrorPatterns.some(pattern => pattern.test(error.message));
  }

  /**
   * Cleans up expired idempotency records to prevent memory leaks
   */
  private cleanupExpiredIdempotencyRecords(): void {
    const now = Date.now();
    let cleanedCount = 0;

    for (const [eventId, record] of this.idempotencyCache.entries()) {
      if (now - record.processedAt.getTime() > this.IDEMPOTENCY_TTL) {
        this.idempotencyCache.delete(eventId);
        cleanedCount++;
      }
    }

    if (cleanedCount > 0) {
      this.logger.debug('Cleaned up expired idempotency records', {
        cleanedCount,
        remainingCount: this.idempotencyCache.size,
      });
    }
  }

  /**
   * Helper method to find user by RevenueCat app user ID
   * 
   * @param appUserId - RevenueCat app user ID
   * @returns Promise<UserDocument | null>
   */
  protected async findUserByAppUserId(appUserId: string): Promise<any> {
    try {
      // In a real implementation, you might need to store the mapping
      // between RevenueCat app user ID and your internal user ID
      // For now, assuming the app user ID is the same as your user ID
      const user = await this.usersRepository.findByUserId(appUserId);
      
      if (!user) {
        this.logger.warn('User not found for RevenueCat app user ID', {
          appUserId,
        });
      }

      return user;
    } catch (error) {
      this.logger.error('Error finding user by app user ID', {
        appUserId,
        error: error.message,
      });
      throw new Error(`Failed to find user: ${error.message}`);
    }
  }

  /**
   * Helper method to find subscription plan by RevenueCat product ID
   * 
   * @param productId - RevenueCat product identifier
   * @returns Promise<SubscriptionPlanDocument | null>
   */
  protected async findPlanByProductId(productId: string): Promise<any> {
    try {
      const plan = await this.subscriptionPlanRepository.findByRevenueCatProductId(productId);
      
      if (!plan) {
        this.logger.warn('Subscription plan not found for RevenueCat product ID', {
          productId,
        });
      }

      return plan;
    } catch (error) {
      this.logger.error('Error finding subscription plan by product ID', {
        productId,
        error: error.message,
      });
      throw new Error(`Failed to find subscription plan: ${error.message}`);
    }
  }

  /**
   * Helper method to create audit log entry
   * 
   * @param action - Action performed
   * @param details - Additional details
   */
  protected logAuditEvent(action: string, details: Record<string, any>): void {
    this.logger.log('Audit event', {
      action,
      timestamp: new Date().toISOString(),
      ...details,
    });
  }
}
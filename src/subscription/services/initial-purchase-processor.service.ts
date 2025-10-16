import { Injectable, Logger } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection } from 'mongoose';
import { BaseWebhookProcessor, WebhookProcessingResult } from './webhook-processor.service';
import { WebhookEventDto } from '../dto/webhook';
import { UserSubscriptionRepository } from '../repositories/user-subscription.repository';
import { SubscriptionPlanRepository } from '../repositories/subscription-plan.repository';
import { UsersRepository } from '../../users/repositories/users.repository';
import { SubscriptionStatus } from '../schemas/user-subscription.schema';

/**
 * Processes INITIAL_PURCHASE webhook events from RevenueCat
 * Creates new user subscription records when users make their first purchase
 */
@Injectable()
export class InitialPurchaseProcessor extends BaseWebhookProcessor {
  protected readonly logger = new Logger(InitialPurchaseProcessor.name);

  constructor(
    @InjectConnection() connection: Connection,
    userSubscriptionRepository: UserSubscriptionRepository,
    subscriptionPlanRepository: SubscriptionPlanRepository,
    usersRepository: UsersRepository,
  ) {
    super(connection, userSubscriptionRepository, subscriptionPlanRepository, usersRepository);
  }

  /**
   * Validates that the INITIAL_PURCHASE event can be processed
   * 
   * @param webhookEvent - Webhook event to validate
   * @throws Error if event cannot be processed
   */
  protected async validateEventProcessing(webhookEvent: WebhookEventDto): Promise<void> {
    await super.validateEventProcessing(webhookEvent);

    // Validate required transaction data for INITIAL_PURCHASE
    if (!webhookEvent.event.transaction) {
      throw new Error('Transaction data is required for INITIAL_PURCHASE events');
    }

    if (!webhookEvent.event.transaction.product_id) {
      throw new Error('Product ID is required in transaction data');
    }

    if (!webhookEvent.event.transaction.purchase_date) {
      throw new Error('Purchase date is required in transaction data');
    }

    // Validate that this is truly an initial purchase (no existing subscription)
    const appUserId = webhookEvent.event.subscriber.original_app_user_id;
    const existingSubscription = await this.userSubscriptionRepository.findByRevenueCatAppUserId(appUserId);
    
    if (existingSubscription) {
      this.logger.warn('INITIAL_PURCHASE event received for user with existing subscription', {
        appUserId,
        existingSubscriptionId: existingSubscription._id,
        existingStatus: existingSubscription.status,
      });
      
      // This might be a legitimate case if the user had a subscription that expired
      // and they're purchasing again, so we'll allow it but log it
    }
  }

  /**
   * Processes the INITIAL_PURCHASE event logic
   * Creates a new user subscription record
   * 
   * @param webhookEvent - Validated webhook event DTO
   * @returns Promise<WebhookProcessingResult>
   */
  protected async processEventLogic(webhookEvent: WebhookEventDto): Promise<WebhookProcessingResult> {
    const appUserId = webhookEvent.event.subscriber.original_app_user_id;
    const transaction = webhookEvent.event.transaction!;
    const productId = transaction.product_id;

    this.logger.log('Processing INITIAL_PURCHASE event', {
      appUserId,
      productId,
      transactionId: transaction.id,
      purchaseDate: transaction.purchase_date,
    });

    try {
      // Find the user
      const user = await this.findUserByAppUserId(appUserId);
      if (!user) {
        throw new Error(`User not found for app user ID: ${appUserId}`);
      }

      // Find the subscription plan
      const subscriptionPlan = await this.findPlanByProductId(productId);
      if (!subscriptionPlan) {
        throw new Error(`Subscription plan not found for product ID: ${productId}`);
      }

      // Check if user already has an active subscription
      const existingActiveSubscription = await this.userSubscriptionRepository.findActiveByUserId(user._id.toString());
      if (existingActiveSubscription) {
        // Handle case where user already has active subscription
        // This could happen if they upgrade or if there's a race condition
        this.logger.warn('User already has active subscription during INITIAL_PURCHASE', {
          userId: user._id,
          existingSubscriptionId: existingActiveSubscription._id,
          newProductId: productId,
        });

        // Cancel the existing subscription and create a new one
        await this.userSubscriptionRepository.updateStatus(
          existingActiveSubscription._id.toString(),
          SubscriptionStatus.CANCELED,
          { canceledAt: new Date() }
        );

        this.logAuditEvent('subscription_replaced_on_initial_purchase', {
          userId: user._id,
          oldSubscriptionId: existingActiveSubscription._id,
          oldPlanId: existingActiveSubscription.subscriptionPlanId,
          newPlanId: subscriptionPlan._id,
          productId,
          transactionId: transaction.id,
        });
      }

      // Calculate expiration date
      const purchaseDate = new Date(transaction.purchase_date);
      const expirationDate = transaction.expires_date ? new Date(transaction.expires_date) : null;

      // Create new subscription record
      const subscriptionData = {
        userId: user._id,
        subscriptionPlanId: subscriptionPlan._id,
        revenueCatAppUserId: appUserId,
        status: SubscriptionStatus.ACTIVE,
        startedAt: purchaseDate,
        expiresAt: expirationDate,
        revenueCatData: {
          transactionId: transaction.id,
          originalTransactionId: transaction.original_transaction_id,
          productId: transaction.product_id,
          store: transaction.store,
          environment: transaction.environment,
          price: webhookEvent.event.price,
          purchaseDate: transaction.purchase_date,
          expiresDate: transaction.expires_date,
          eventTimestamp: webhookEvent.event_timestamp_ms,
          eventId: webhookEvent.id,
        },
      };

      const newSubscription = await this.userSubscriptionRepository.create(subscriptionData);

      // Log audit event
      this.logAuditEvent('subscription_created', {
        userId: user._id,
        subscriptionId: newSubscription._id,
        planId: subscriptionPlan._id,
        planName: subscriptionPlan.name,
        productId,
        transactionId: transaction.id,
        purchaseDate: purchaseDate.toISOString(),
        expirationDate: expirationDate?.toISOString(),
        store: transaction.store,
        environment: transaction.environment,
      });

      this.logger.log('Successfully created new subscription', {
        userId: user._id,
        subscriptionId: newSubscription._id,
        planName: subscriptionPlan.name,
        productId,
        transactionId: transaction.id,
        expirationDate: expirationDate?.toISOString(),
      });

      return {
        success: true,
        message: 'Initial purchase processed successfully',
        eventId: webhookEvent.id,
        details: {
          userId: user._id,
          subscriptionId: newSubscription._id,
          planId: subscriptionPlan._id,
          planName: subscriptionPlan.name,
          transactionId: transaction.id,
          expirationDate: expirationDate?.toISOString(),
        },
      };
    } catch (error) {
      this.logger.error('Failed to process INITIAL_PURCHASE event', {
        appUserId,
        productId,
        transactionId: transaction.id,
        error: error.message,
        stack: error.stack,
      });

      return {
        success: false,
        message: 'Failed to process initial purchase',
        eventId: webhookEvent.id,
        error: error.message,
        details: {
          appUserId,
          productId,
          transactionId: transaction.id,
        },
      };
    }
  }

  /**
   * Helper method to handle subscription conflicts
   * Determines the appropriate action when a user already has a subscription
   * 
   * @param existingSubscription - The existing subscription
   * @param newProductId - The new product ID being purchased
   * @returns Action to take ('replace', 'upgrade', 'error')
   */
  private determineConflictResolution(existingSubscription: any, newProductId: string): 'replace' | 'upgrade' | 'error' {
    // In a real implementation, you might have business logic to determine
    // if this is an upgrade, downgrade, or replacement
    
    // For now, we'll always replace the existing subscription
    // This ensures the user gets the new subscription they purchased
    return 'replace';
  }

  /**
   * Helper method to validate subscription plan compatibility
   * Ensures the plan can be assigned to the user
   * 
   * @param user - The user document
   * @param subscriptionPlan - The subscription plan document
   * @throws Error if plan is not compatible
   */
  private validatePlanCompatibility(user: any, subscriptionPlan: any): void {
    // Check if plan is active
    if (!subscriptionPlan.isActive) {
      throw new Error(`Subscription plan is not active: ${subscriptionPlan.name}`);
    }

    // Add any additional business logic validation here
    // For example, checking user eligibility, geographic restrictions, etc.
  }

  /**
   * Helper method to extract additional metadata from the webhook event
   * 
   * @param webhookEvent - The webhook event
   * @returns Additional metadata object
   */
  private extractAdditionalMetadata(webhookEvent: WebhookEventDto): Record<string, any> {
    return {
      presentedOfferingIdentifier: webhookEvent.event.presented_offering_identifier,
      subscriberAttributes: webhookEvent.event.subscriber.subscriber_attributes,
      originalApplicationVersion: webhookEvent.event.subscriber.original_application_version,
      firstSeen: webhookEvent.event.subscriber.first_seen,
      rcAttribution: webhookEvent.event.subscriber.rc_attribution,
    };
  }
}
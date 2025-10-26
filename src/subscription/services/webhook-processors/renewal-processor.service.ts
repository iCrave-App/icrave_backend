import { Injectable, Logger } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection } from 'mongoose';
import { BaseWebhookProcessor, WebhookProcessingResult } from './webhook-processor.service';
import { WebhookEventDto } from '../../dto/webhook';
import { UserSubscriptionRepository } from '../../repositories/user-subscription.repository';
import { SubscriptionPlanRepository } from '../../repositories/subscription-plan.repository';
import { UsersRepository } from '../../../users/repositories/users.repository';
import { RevenueCatApiService } from '../revenuecat-api.service';
import { SubscriptionStatus } from '../../schemas/user-subscription.schema';

/**
 * Processes RENEWAL webhook events from RevenueCat
 * Extends subscription expiration dates when users renew their subscriptions
 */
@Injectable()
export class RenewalProcessor extends BaseWebhookProcessor {
  protected readonly logger = new Logger(RenewalProcessor.name);

  constructor(
    @InjectConnection() connection: Connection,
    userSubscriptionRepository: UserSubscriptionRepository,
    subscriptionPlanRepository: SubscriptionPlanRepository,
    usersRepository: UsersRepository,
    revenueCatApiService: RevenueCatApiService,
  ) {
    super(connection, userSubscriptionRepository, subscriptionPlanRepository, usersRepository, revenueCatApiService);
  }

  /**
   * Validates that the RENEWAL event can be processed
   * 
   * @param webhookEvent - Webhook event to validate
   * @throws Error if event cannot be processed
   */
  protected async validateEventProcessing(webhookEvent: WebhookEventDto): Promise<void> {
    await super.validateEventProcessing(webhookEvent);

    // Validate required fields for RENEWAL
    if (!webhookEvent.event.transaction_id) {
      throw new Error('Transaction ID is required for RENEWAL events');
    }

    if (!webhookEvent.event.expiration_at_ms) {
      throw new Error('Expiration date is required for RENEWAL events');
    }

    if (!webhookEvent.event.product_id) {
      throw new Error('Product ID is required for RENEWAL events');
    }

    // Validate that the user has an existing subscription to renew
    const appUserId = webhookEvent.event.app_user_id;
    const existingSubscription = await this.userSubscriptionRepository.findByRevenueCatAppUserId(appUserId);
    
    if (!existingSubscription) {
      throw new Error(`No existing subscription found for renewal. App User ID: ${appUserId}`);
    }

    // Validate that the subscription is in a renewable state
    if (!this.isSubscriptionRenewable(existingSubscription)) {
      throw new Error(`Subscription is not in a renewable state. Status: ${existingSubscription.status}`);
    }
  }

  /**
   * Processes the RENEWAL event logic
   * Extends the subscription expiration date and updates status
   * 
   * @param webhookEvent - Validated webhook event DTO
   * @returns Promise<WebhookProcessingResult>
   */
  protected async processEventLogic(webhookEvent: WebhookEventDto): Promise<WebhookProcessingResult> {
    const appUserId = webhookEvent.event.app_user_id;
    const transactionId = webhookEvent.event.transaction_id!;
    const productId = webhookEvent.event.product_id!;
    const newExpirationDate = new Date(webhookEvent.event.expiration_at_ms!);

    this.logger.log('Processing RENEWAL event', {
      appUserId,
      productId,
      transactionId,
      newExpirationDate: newExpirationDate.toISOString(),
    });

    try {
      // Verify with RevenueCat API and validate product exists
      const subscriptionPlan = await this.findPlanByProductId(productId);
      if (!subscriptionPlan) {
        throw new Error(
          `Subscription plan not found for product ID: ${productId}`,
        );
      }

      const subscriptionsResponse = await this.revenueCatApiService.getCustomerSubscriptions(appUserId);
      const isValidProduct = this.revenueCatApiService.validateProductInSubscriptions(
        subscriptionsResponse,
        subscriptionPlan.revenueCatProductId
      );

      if (!isValidProduct) {
        throw new Error(
          `Product ID ${productId} not found in RevenueCat subscriptions for user ${appUserId}`
        );
      }

      this.logger.log('RevenueCat verification for renewal', {
        appUserId,
        productId,
        isValidProduct,
      });

      // Find the existing subscription
      const existingSubscription = await this.userSubscriptionRepository.findByRevenueCatAppUserId(appUserId);
      if (!existingSubscription) {
        throw new Error(`Subscription not found for app user ID: ${appUserId}`);
      }

      // Verify the product ID matches (or handle product changes)
      const currentPlan = await this.subscriptionPlanRepository.findOne({ _id: existingSubscription.subscriptionPlanId });
      if (!currentPlan) {
        throw new Error(`Current subscription plan not found: ${existingSubscription.subscriptionPlanId}`);
      }

      let targetPlan = currentPlan;
      let planChanged = false;

      // Check if the product ID has changed (plan change during renewal)
      if (currentPlan.revenueCatProductId !== productId) {
        this.logger.log('Product change detected during renewal', {
          appUserId,
          oldProductId: currentPlan.revenueCatProductId,
          newProductId: productId,
        });

        // Find the new plan
        const newPlan = await this.findPlanByProductId(productId);
        if (!newPlan) {
          throw new Error(`New subscription plan not found for product ID: ${productId}`);
        }

        targetPlan = newPlan;
        planChanged = true;
      }

      // Validate the renewal timing
      this.validateRenewalTiming(existingSubscription, newExpirationDate);

      // Prepare update data
      const updateData: any = {
        expiresAt: newExpirationDate,
        status: SubscriptionStatus.ACTIVE,
        revenueCatData: {
          ...existingSubscription.revenueCatData,
          lastRenewalTransactionId: transactionId,
          lastRenewalDate: webhookEvent.event.purchased_at_ms,
          lastRenewalExpiresDate: webhookEvent.event.expiration_at_ms,
          renewalCount: (existingSubscription.revenueCatData?.renewalCount || 0) + 1,
          eventTimestamp: webhookEvent.event.event_timestamp_ms,
          eventId: webhookEvent.event.id,
        },
      };

      // If plan changed, update the subscription plan ID
      if (planChanged) {
        updateData.subscriptionPlanId = targetPlan._id;
      }

      // Update the subscription
      const updatedSubscription = await this.userSubscriptionRepository.updateRevenueCatData(
        existingSubscription._id.toString(),
        updateData.revenueCatData
      );
      
      // Update other fields using the existing methods
      if (planChanged) {
        // For plan changes, we need to use a different approach since there's no direct method
        // We'll use the model directly through the repository
        await this.userSubscriptionRepository['userSubscriptionModel'].findByIdAndUpdate(
          existingSubscription._id,
          { 
            subscriptionPlanId: targetPlan._id,
            expiresAt: newExpirationDate,
            status: SubscriptionStatus.ACTIVE
          },
          { new: true }
        );
      } else {
        await this.userSubscriptionRepository.extendSubscription(
          existingSubscription._id.toString(),
          newExpirationDate
        );
      }

      if (!updatedSubscription) {
        throw new Error('Failed to update subscription during renewal');
      }

      // Log audit event
      this.logAuditEvent('subscription_renewed', {
        userId: existingSubscription.userId,
        subscriptionId: existingSubscription._id,
        oldExpirationDate: existingSubscription.expiresAt?.toISOString(),
        newExpirationDate: newExpirationDate.toISOString(),
        planId: targetPlan._id,
        planName: targetPlan.name,
        planChanged,
        oldPlanId: planChanged ? currentPlan._id : undefined,
        oldPlanName: planChanged ? currentPlan.name : undefined,
        productId,
        transactionId,
        renewalCount: updateData.revenueCatData.renewalCount,
        store: webhookEvent.event.store,
        environment: webhookEvent.event.environment,
      });

      this.logger.log('Successfully processed subscription renewal', {
        subscriptionId: existingSubscription._id,
        userId: existingSubscription.userId,
        oldExpirationDate: existingSubscription.expiresAt?.toISOString(),
        newExpirationDate: newExpirationDate.toISOString(),
        planChanged,
        planName: targetPlan.name,
        renewalCount: updateData.revenueCatData.renewalCount,
      });

      return {
        success: true,
        message: 'Subscription renewal processed successfully',
        eventId: webhookEvent.event.id,
        details: {
          subscriptionId: existingSubscription._id,
          userId: existingSubscription.userId,
          oldExpirationDate: existingSubscription.expiresAt?.toISOString(),
          newExpirationDate: newExpirationDate.toISOString(),
          planId: targetPlan._id,
          planName: targetPlan.name,
          planChanged,
          renewalCount: updateData.revenueCatData.renewalCount,
          transactionId,
        },
      };
    } catch (error) {
      this.logger.error('Failed to process RENEWAL event', {
        appUserId,
        productId,
        transactionId,
        error: error.message,
        stack: error.stack,
      });

      return {
        success: false,
        message: 'Failed to process subscription renewal',
        eventId: webhookEvent.event.id,
        error: error.message,
        details: {
          appUserId,
          productId,
          transactionId,
          newExpirationDate: newExpirationDate.toISOString(),
        },
      };
    }
  }

  /**
   * Checks if a subscription is in a renewable state
   * 
   * @param subscription - The subscription to check
   * @returns boolean indicating if subscription can be renewed
   */
  private isSubscriptionRenewable(subscription: any): boolean {
    const renewableStatuses = [SubscriptionStatus.ACTIVE, SubscriptionStatus.CANCELED]; // Canceled subscriptions can be renewed
    return renewableStatuses.includes(subscription.status);
  }

  /**
   * Validates the timing of the renewal
   * Ensures the renewal makes sense given the current subscription state
   * 
   * @param subscription - Current subscription
   * @param newExpirationDate - New expiration date from renewal
   * @throws Error if renewal timing is invalid
   */
  private validateRenewalTiming(subscription: any, newExpirationDate: Date): void {
    const now = new Date();
    
    // Check that new expiration is in the future
    if (newExpirationDate <= now) {
      throw new Error('New expiration date must be in the future');
    }

    // If subscription has an existing expiration date, validate the renewal timing
    if (subscription.expiresAt) {
      const currentExpiration = new Date(subscription.expiresAt);
      
      // Allow renewals that extend the subscription
      // The new expiration should typically be after the current expiration
      // But we'll be flexible to handle edge cases like early renewals
      
      // Check for suspicious backwards renewals (more than 1 day backwards)
      const oneDayInMs = 24 * 60 * 60 * 1000;
      if (newExpirationDate.getTime() < currentExpiration.getTime() - oneDayInMs) {
        this.logger.warn('Renewal with significantly earlier expiration date', {
          subscriptionId: subscription._id,
          currentExpiration: currentExpiration.toISOString(),
          newExpiration: newExpirationDate.toISOString(),
          differenceHours: (currentExpiration.getTime() - newExpirationDate.getTime()) / (60 * 60 * 1000),
        });
        
        // Don't throw an error, but log it for investigation
        // RevenueCat might have legitimate reasons for this
      }
    }

    // Validate that the renewal isn't too far in the future (prevent abuse)
    const maxFutureYears = 5;
    const maxFutureDate = new Date(now.getTime() + (maxFutureYears * 365 * 24 * 60 * 60 * 1000));
    
    if (newExpirationDate > maxFutureDate) {
      throw new Error(`Renewal expiration date is too far in the future (max ${maxFutureYears} years)`);
    }
  }

  /**
   * Calculates renewal statistics for audit logging
   * 
   * @param subscription - Current subscription
   * @param newExpirationDate - New expiration date
   * @returns Renewal statistics object
   */
  private calculateRenewalStats(subscription: any, newExpirationDate: Date): Record<string, any> {
    const stats: Record<string, any> = {};

    if (subscription.expiresAt) {
      const currentExpiration = new Date(subscription.expiresAt);
      const extensionMs = newExpirationDate.getTime() - currentExpiration.getTime();
      stats.extensionDays = Math.round(extensionMs / (24 * 60 * 60 * 1000));
    }

    if (subscription.startedAt) {
      const startDate = new Date(subscription.startedAt);
      const totalDurationMs = newExpirationDate.getTime() - startDate.getTime();
      stats.totalSubscriptionDays = Math.round(totalDurationMs / (24 * 60 * 60 * 1000));
    }

    const renewalCount = subscription.revenueCatData?.renewalCount || 0;
    stats.renewalNumber = renewalCount + 1;

    return stats;
  }

  /**
   * Handles plan changes that occur during renewal
   * 
   * @param oldPlan - The previous subscription plan
   * @param newPlan - The new subscription plan
   * @param subscription - The subscription being renewed
   */
  private handlePlanChangeOnRenewal(oldPlan: any, newPlan: any, subscription: any): void {
    this.logAuditEvent('plan_changed_on_renewal', {
      userId: subscription.userId,
      subscriptionId: subscription._id,
      oldPlanId: oldPlan._id,
      oldPlanName: oldPlan.name,
      newPlanId: newPlan._id,
      newPlanName: newPlan.name,
      oldProductId: oldPlan.revenueCatProductId,
      newProductId: newPlan.revenueCatProductId,
    });

    this.logger.log('Plan changed during renewal', {
      subscriptionId: subscription._id,
      userId: subscription.userId,
      oldPlan: oldPlan.name,
      newPlan: newPlan.name,
    });
  }
}
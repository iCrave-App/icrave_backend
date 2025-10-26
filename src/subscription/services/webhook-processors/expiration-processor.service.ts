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
 * Processes EXPIRATION webhook events from RevenueCat
 * Updates subscription status to expired and handles feature access removal
 */
@Injectable()
export class ExpirationProcessor extends BaseWebhookProcessor {
  protected readonly logger = new Logger(ExpirationProcessor.name);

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
   * Validates that the EXPIRATION event can be processed
   * 
   * @param webhookEvent - Webhook event to validate
   * @throws Error if event cannot be processed
   */
  protected async validateEventProcessing(webhookEvent: WebhookEventDto): Promise<void> {
    await super.validateEventProcessing(webhookEvent);

    // Validate that the user has an existing subscription to expire
    const appUserId = webhookEvent.event.app_user_id;
    const existingSubscription = await this.userSubscriptionRepository.findByRevenueCatAppUserId(appUserId);
    
    if (!existingSubscription) {
      throw new Error(`No existing subscription found for expiration. App User ID: ${appUserId}`);
    }

    // Validate that the subscription is in an expirable state
    if (!this.isSubscriptionExpirable(existingSubscription)) {
      throw new Error(`Subscription is not in an expirable state. Status: ${existingSubscription.status}`);
    }
  }

  /**
   * Processes the EXPIRATION event logic
   * Updates subscription status to expired and handles cleanup
   * 
   * @param webhookEvent - Validated webhook event DTO
   * @returns Promise<WebhookProcessingResult>
   */
  protected async processEventLogic(webhookEvent: WebhookEventDto): Promise<WebhookProcessingResult> {
    const appUserId = webhookEvent.event.app_user_id;
    const expirationDate = new Date(webhookEvent.event.event_timestamp_ms);

    this.logger.log('Processing EXPIRATION event', {
      appUserId,
      expirationDate: expirationDate.toISOString(),
      eventId: webhookEvent.event.id,
    });

    try {
      // Find the existing subscription
      const existingSubscription = await this.userSubscriptionRepository.findByRevenueCatAppUserId(appUserId);
      if (!existingSubscription) {
        throw new Error(`Subscription not found for app user ID: ${appUserId}`);
      }

      // Get subscription plan details for logging
      const subscriptionPlan = await this.subscriptionPlanRepository.findOne({ _id: existingSubscription.subscriptionPlanId });
      if (!subscriptionPlan) {
        this.logger.warn('Subscription plan not found during expiration', {
          subscriptionId: existingSubscription._id,
          planId: existingSubscription.subscriptionPlanId,
        });
      }

      // Validate expiration timing
      this.validateExpirationTiming(existingSubscription, expirationDate);

      // Calculate expiration statistics
      const expirationStats = this.calculateExpirationStats(existingSubscription, expirationDate);

      // Prepare update data
      const updateData: any = {
        status: SubscriptionStatus.EXPIRED,
        revenueCatData: {
          ...existingSubscription.revenueCatData,
          expirationEventId: webhookEvent.event.id,
          expirationEventTimestamp: webhookEvent.event.event_timestamp_ms,
          actualExpirationDate: expirationDate.toISOString(),
          gracePeriodUsed: expirationStats.gracePeriodUsed,
        },
      };

      // Ensure expiration date is set correctly
      if (!existingSubscription.expiresAt || new Date(existingSubscription.expiresAt) > expirationDate) {
        updateData.expiresAt = expirationDate;
      }

      // Update the subscription using the existing updateStatus method
      const updatedSubscription = await this.userSubscriptionRepository.updateStatus(
        existingSubscription._id.toString(),
        SubscriptionStatus.EXPIRED,
        {
          expiresAt: updateData.expiresAt || existingSubscription.expiresAt,
          revenueCatData: updateData.revenueCatData
        }
      );

      if (!updatedSubscription) {
        throw new Error('Failed to update subscription during expiration');
      }

      // Handle feature access removal
      await this.handleFeatureAccessRemoval(updatedSubscription);

      // Handle expired subscription cleanup
      await this.handleExpiredSubscriptionCleanup(updatedSubscription);

      // Log audit event
      this.logAuditEvent('subscription_expired', {
        userId: existingSubscription.userId,
        subscriptionId: existingSubscription._id,
        planId: subscriptionPlan?._id,
        planName: subscriptionPlan?.name,
        expirationDate: expirationDate.toISOString(),
        originalExpirationDate: existingSubscription.expiresAt?.toISOString(),
        subscriptionDurationDays: expirationStats.subscriptionDurationDays,
        renewalCount: expirationStats.renewalCount,
        gracePeriodUsed: expirationStats.gracePeriodUsed,
        wasAutoRenewing: expirationStats.wasAutoRenewing,
        eventId: webhookEvent.event.id,
      });

      // Check if this is a churned user (had active subscription that expired)
      if (existingSubscription.status === SubscriptionStatus.ACTIVE) {
        await this.handleUserChurn(updatedSubscription, expirationStats);
      }

      this.logger.log('Successfully processed subscription expiration', {
        subscriptionId: existingSubscription._id,
        userId: existingSubscription.userId,
        planName: subscriptionPlan?.name,
        expirationDate: expirationDate.toISOString(),
        subscriptionDurationDays: expirationStats.subscriptionDurationDays,
        renewalCount: expirationStats.renewalCount,
      });

      return {
        success: true,
        message: 'Subscription expiration processed successfully',
        eventId: webhookEvent.event.id,
        details: {
          subscriptionId: existingSubscription._id,
          userId: existingSubscription.userId,
          planId: subscriptionPlan?._id,
          planName: subscriptionPlan?.name,
          expirationDate: expirationDate.toISOString(),
          subscriptionDurationDays: expirationStats.subscriptionDurationDays,
          renewalCount: expirationStats.renewalCount,
          gracePeriodUsed: expirationStats.gracePeriodUsed,
          wasAutoRenewing: expirationStats.wasAutoRenewing,
        },
      };
    } catch (error) {
      this.logger.error('Failed to process EXPIRATION event', {
        appUserId,
        expirationDate: expirationDate.toISOString(),
        eventId: webhookEvent.event.id,
        error: error.message,
        stack: error.stack,
      });

      return {
        success: false,
        message: 'Failed to process subscription expiration',
        eventId: webhookEvent.event.id,
        error: error.message,
        details: {
          appUserId,
          expirationDate: expirationDate.toISOString(),
        },
      };
    }
  }

  /**
   * Checks if a subscription is in an expirable state
   * 
   * @param subscription - The subscription to check
   * @returns boolean indicating if subscription can expire
   */
  private isSubscriptionExpirable(subscription: any): boolean {
    const expirableStatuses = [SubscriptionStatus.ACTIVE, SubscriptionStatus.CANCELED, SubscriptionStatus.TRIAL];
    return expirableStatuses.includes(subscription.status);
  }

  /**
   * Validates the timing of the expiration
   * Ensures the expiration makes sense given the current subscription state
   * 
   * @param subscription - Current subscription
   * @param expirationDate - Expiration date from webhook
   * @throws Error if expiration timing is invalid
   */
  private validateExpirationTiming(subscription: any, expirationDate: Date): void {
    const now = new Date();
    
    // Check that expiration date is not too far in the future
    const maxFutureDays = 7; // Allow up to 7 days in the future for clock skew
    const maxFutureDate = new Date(now.getTime() + (maxFutureDays * 24 * 60 * 60 * 1000));
    
    if (expirationDate > maxFutureDate) {
      throw new Error(`Expiration date is too far in the future: ${expirationDate.toISOString()}`);
    }

    // If subscription has an existing expiration date, validate it's reasonable
    if (subscription.expiresAt) {
      const expectedExpiration = new Date(subscription.expiresAt);
      const timeDifferenceMs = Math.abs(expirationDate.getTime() - expectedExpiration.getTime());
      const timeDifferenceHours = timeDifferenceMs / (60 * 60 * 1000);
      
      // Allow some variance for grace periods and clock skew
      const maxVarianceHours = 72; // 3 days
      
      if (timeDifferenceHours > maxVarianceHours) {
        this.logger.warn('Expiration date differs significantly from expected', {
          subscriptionId: subscription._id,
          expectedExpiration: expectedExpiration.toISOString(),
          actualExpiration: expirationDate.toISOString(),
          differenceHours: Math.round(timeDifferenceHours),
        });
        
        // Don't throw an error, but log it for investigation
        // RevenueCat might have legitimate reasons for this (grace periods, etc.)
      }
    }
  }

  /**
   * Calculates statistics about the expiration for audit and analytics
   * 
   * @param subscription - The subscription being expired
   * @param expirationDate - Date of expiration
   * @returns Expiration statistics object
   */
  private calculateExpirationStats(subscription: any, expirationDate: Date): Record<string, any> {
    const stats: Record<string, any> = {};

    // Calculate subscription duration
    if (subscription.startedAt) {
      const startDate = new Date(subscription.startedAt);
      const durationMs = expirationDate.getTime() - startDate.getTime();
      stats.subscriptionDurationDays = Math.round(durationMs / (24 * 60 * 60 * 1000));
    }

    // Calculate renewal count
    stats.renewalCount = subscription.revenueCatData?.renewalCount || 0;

    // Check if grace period was used
    if (subscription.expiresAt) {
      const originalExpiration = new Date(subscription.expiresAt);
      stats.gracePeriodUsed = expirationDate > originalExpiration;
      
      if (stats.gracePeriodUsed) {
        const gracePeriodMs = expirationDate.getTime() - originalExpiration.getTime();
        stats.gracePeriodDays = Math.round(gracePeriodMs / (24 * 60 * 60 * 1000));
      }
    }

    // Determine if subscription was auto-renewing
    stats.wasAutoRenewing = subscription.status === SubscriptionStatus.ACTIVE;

    // Check if this was a trial expiration
    stats.wasTrialExpiration = subscription.status === SubscriptionStatus.TRIAL;

    return stats;
  }

  /**
   * Handles removal of feature access when subscription expires
   * 
   * @param subscription - The expired subscription
   */
  private async handleFeatureAccessRemoval(subscription: any): Promise<void> {
    try {
      this.logger.log('Handling feature access removal for expired subscription', {
        subscriptionId: subscription._id,
        userId: subscription.userId,
      });

      // In a real implementation, you might need to:
      // 1. Clear user's feature cache
      // 2. Notify other services about the expiration
      // 3. Update user's access permissions
      // 4. Revoke API keys or tokens if applicable
      // 5. Send notifications to the user

      // Log the feature removal for audit purposes
      this.logAuditEvent('features_removed_on_expiration', {
        userId: subscription.userId,
        subscriptionId: subscription._id,
        removalDate: new Date().toISOString(),
        reason: 'subscription_expired',
      });

      // TODO: Implement actual feature removal logic
      // This might involve:
      // - Clearing Redis cache entries for user features
      // - Publishing events to other microservices
      // - Updating user permissions in the database
      // - Revoking access tokens
      
    } catch (error) {
      this.logger.error('Failed to handle feature access removal', {
        subscriptionId: subscription._id,
        userId: subscription.userId,
        error: error.message,
      });
      
      // Don't throw the error - the expiration should still succeed
      // Feature removal can be handled separately if needed
    }
  }

  /**
   * Handles cleanup of expired subscription data
   * 
   * @param subscription - The expired subscription
   */
  private async handleExpiredSubscriptionCleanup(subscription: any): Promise<void> {
    try {
      this.logger.debug('Handling expired subscription cleanup', {
        subscriptionId: subscription._id,
        userId: subscription.userId,
      });

      // In a real implementation, you might:
      // 1. Archive old subscription data
      // 2. Clean up temporary files or resources
      // 3. Update user's subscription tier to free
      // 4. Schedule follow-up actions (win-back campaigns, etc.)

      // For now, just log the cleanup
      this.logAuditEvent('expired_subscription_cleanup', {
        userId: subscription.userId,
        subscriptionId: subscription._id,
        cleanupDate: new Date().toISOString(),
      });

    } catch (error) {
      this.logger.error('Failed to handle expired subscription cleanup', {
        subscriptionId: subscription._id,
        userId: subscription.userId,
        error: error.message,
      });
      
      // Don't throw the error - cleanup failures shouldn't prevent expiration processing
    }
  }

  /**
   * Handles user churn analytics and follow-up actions
   * 
   * @param subscription - The expired subscription
   * @param expirationStats - Statistics about the expiration
   */
  private async handleUserChurn(subscription: any, expirationStats: Record<string, any>): Promise<void> {
    try {
      this.logger.log('Handling user churn for expired subscription', {
        subscriptionId: subscription._id,
        userId: subscription.userId,
        subscriptionDurationDays: expirationStats.subscriptionDurationDays,
        renewalCount: expirationStats.renewalCount,
      });

      // Log churn event for analytics
      this.logAuditEvent('user_churned', {
        userId: subscription.userId,
        subscriptionId: subscription._id,
        churnDate: new Date().toISOString(),
        subscriptionDurationDays: expirationStats.subscriptionDurationDays,
        renewalCount: expirationStats.renewalCount,
        wasAutoRenewing: expirationStats.wasAutoRenewing,
        gracePeriodUsed: expirationStats.gracePeriodUsed,
      });

      // In a real implementation, you might:
      // 1. Trigger win-back email campaigns
      // 2. Update user segmentation for marketing
      // 3. Schedule follow-up surveys
      // 4. Update churn prediction models
      // 5. Notify customer success team for high-value users

    } catch (error) {
      this.logger.error('Failed to handle user churn processing', {
        subscriptionId: subscription._id,
        userId: subscription.userId,
        error: error.message,
      });
      
      // Don't throw the error - churn handling failures shouldn't prevent expiration processing
    }
  }

  /**
   * Determines the type of expiration for analytics
   * 
   * @param subscription - The subscription that expired
   * @param expirationStats - Statistics about the expiration
   * @returns Expiration type classification
   */
  private classifyExpirationType(subscription: any, expirationStats: Record<string, any>): string {
    if (expirationStats.wasTrialExpiration) {
      return 'trial_expiration';
    }
    
    if (subscription.status === SubscriptionStatus.CANCELED) {
      return 'canceled_subscription_expiration';
    }
    
    if (expirationStats.renewalCount === 0) {
      return 'first_subscription_expiration';
    }
    
    if (expirationStats.gracePeriodUsed) {
      return 'grace_period_expiration';
    }
    
    return 'auto_renewal_failure_expiration';
  }

  /**
   * Checks if the user should receive a win-back offer
   * 
   * @param subscription - The expired subscription
   * @param expirationStats - Statistics about the expiration
   * @returns boolean indicating if user is eligible for win-back
   */
  private isEligibleForWinBack(subscription: any, expirationStats: Record<string, any>): boolean {
    // Don't offer win-back for trial expirations
    if (expirationStats.wasTrialExpiration) {
      return false;
    }
    
    // Don't offer win-back if subscription was very short
    if (expirationStats.subscriptionDurationDays < 7) {
      return false;
    }
    
    // Offer win-back for users who had at least one renewal
    if (expirationStats.renewalCount > 0) {
      return true;
    }
    
    // Offer win-back for users who had subscription for at least 30 days
    if (expirationStats.subscriptionDurationDays >= 30) {
      return true;
    }
    
    return false;
  }
}
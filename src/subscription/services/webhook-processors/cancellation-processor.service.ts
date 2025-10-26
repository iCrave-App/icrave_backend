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
 * Processes CANCELLATION webhook events from RevenueCat
 * Updates subscription status to canceled and tracks cancellation date
 */
@Injectable()
export class CancellationProcessor extends BaseWebhookProcessor {
  protected readonly logger = new Logger(CancellationProcessor.name);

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
   * Validates that the CANCELLATION event can be processed
   * 
   * @param webhookEvent - Webhook event to validate
   * @throws Error if event cannot be processed
   */
  protected async validateEventProcessing(webhookEvent: WebhookEventDto): Promise<void> {
    await super.validateEventProcessing(webhookEvent);

    // Validate that the user has an existing subscription to cancel
    const appUserId = webhookEvent.event.app_user_id;
    const existingSubscription = await this.userSubscriptionRepository.findByRevenueCatAppUserId(appUserId);
    
    if (!existingSubscription) {
      throw new Error(`No existing subscription found for cancellation. App User ID: ${appUserId}`);
    }

    // Validate that the subscription is in a cancellable state
    if (!this.isSubscriptionCancellable(existingSubscription)) {
      throw new Error(`Subscription is not in a cancellable state. Status: ${existingSubscription.status}`);
    }
  }

  /**
   * Processes the CANCELLATION event logic
   * Updates subscription status to canceled and tracks cancellation details
   * 
   * @param webhookEvent - Validated webhook event DTO
   * @returns Promise<WebhookProcessingResult>
   */
  protected async processEventLogic(webhookEvent: WebhookEventDto): Promise<WebhookProcessingResult> {
    const appUserId = webhookEvent.event.app_user_id;
    const cancellationDate = new Date(webhookEvent.event.event_timestamp_ms);

    this.logger.log('Processing CANCELLATION event', {
      appUserId,
      cancellationDate: cancellationDate.toISOString(),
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
        this.logger.warn('Subscription plan not found during cancellation', {
          subscriptionId: existingSubscription._id,
          planId: existingSubscription.subscriptionPlanId,
        });
      }

      // Determine cancellation behavior based on subscription type and timing
      const cancellationStrategy = this.determineCancellationStrategy(existingSubscription, cancellationDate);

      // Prepare update data
      const updateData: any = {
        status: SubscriptionStatus.CANCELED,
        canceledAt: cancellationDate,
        revenueCatData: {
          ...existingSubscription.revenueCatData,
          cancellationEventId: webhookEvent.event.id,
          cancellationEventTimestamp: webhookEvent.event.event_timestamp_ms,
          cancellationStrategy,
        },
      };

      // Handle immediate vs. end-of-period cancellation
      if (cancellationStrategy === 'immediate') {
        // Immediate cancellation - remove access right away
        updateData.expiresAt = cancellationDate;
        this.logger.log('Processing immediate cancellation', {
          subscriptionId: existingSubscription._id,
          originalExpiration: existingSubscription.expiresAt?.toISOString(),
          newExpiration: cancellationDate.toISOString(),
        });
      } else {
        // End-of-period cancellation - keep existing expiration date
        this.logger.log('Processing end-of-period cancellation', {
          subscriptionId: existingSubscription._id,
          expirationDate: existingSubscription.expiresAt?.toISOString(),
        });
      }

      // Update the subscription using the existing updateStatus method
      const updatedSubscription = await this.userSubscriptionRepository.updateStatus(
        existingSubscription._id.toString(),
        SubscriptionStatus.CANCELED,
        {
          canceledAt: cancellationDate,
          expiresAt: cancellationStrategy === 'immediate' ? cancellationDate : existingSubscription.expiresAt,
          revenueCatData: updateData.revenueCatData
        }
      );

      if (!updatedSubscription) {
        throw new Error('Failed to update subscription during cancellation');
      }

      // Calculate cancellation statistics
      const cancellationStats = this.calculateCancellationStats(existingSubscription, cancellationDate);

      // Log audit event
      this.logAuditEvent('subscription_canceled', {
        userId: existingSubscription.userId,
        subscriptionId: existingSubscription._id,
        planId: subscriptionPlan?._id,
        planName: subscriptionPlan?.name,
        cancellationDate: cancellationDate.toISOString(),
        originalExpirationDate: existingSubscription.expiresAt?.toISOString(),
        finalExpirationDate: updatedSubscription.expiresAt?.toISOString(),
        cancellationStrategy,
        subscriptionDurationDays: cancellationStats.subscriptionDurationDays,
        remainingDays: cancellationStats.remainingDays,
        wasInTrial: cancellationStats.wasInTrial,
        eventId: webhookEvent.event.id,
      });

      // Handle feature access revocation if immediate cancellation
      if (cancellationStrategy === 'immediate') {
        await this.handleImmediateFeatureRevocation(updatedSubscription);
      }

      this.logger.log('Successfully processed subscription cancellation', {
        subscriptionId: existingSubscription._id,
        userId: existingSubscription.userId,
        planName: subscriptionPlan?.name,
        cancellationStrategy,
        finalExpirationDate: updatedSubscription.expiresAt?.toISOString(),
        remainingDays: cancellationStats.remainingDays,
      });

      return {
        success: true,
        message: 'Subscription cancellation processed successfully',
        eventId: webhookEvent.event.id,
        details: {
          subscriptionId: existingSubscription._id,
          userId: existingSubscription.userId,
          planId: subscriptionPlan?._id,
          planName: subscriptionPlan?.name,
          cancellationDate: cancellationDate.toISOString(),
          cancellationStrategy,
          finalExpirationDate: updatedSubscription.expiresAt?.toISOString(),
          remainingDays: cancellationStats.remainingDays,
          wasInTrial: cancellationStats.wasInTrial,
        },
      };
    } catch (error) {
      this.logger.error('Failed to process CANCELLATION event', {
        appUserId,
        cancellationDate: cancellationDate.toISOString(),
        eventId: webhookEvent.event.id,
        error: error.message,
        stack: error.stack,
      });

      return {
        success: false,
        message: 'Failed to process subscription cancellation',
        eventId: webhookEvent.event.id,
        error: error.message,
        details: {
          appUserId,
          cancellationDate: cancellationDate.toISOString(),
        },
      };
    }
  }

  /**
   * Checks if a subscription is in a cancellable state
   * 
   * @param subscription - The subscription to check
   * @returns boolean indicating if subscription can be canceled
   */
  private isSubscriptionCancellable(subscription: any): boolean {
    const cancellableStatuses = [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIAL];
    return cancellableStatuses.includes(subscription.status);
  }

  /**
   * Determines the cancellation strategy based on subscription state and business rules
   * 
   * @param subscription - Current subscription
   * @param cancellationDate - Date of cancellation
   * @returns 'immediate' or 'end_of_period'
   */
  private determineCancellationStrategy(subscription: any, cancellationDate: Date): 'immediate' | 'end_of_period' {
    // Check if subscription is in trial period
    if (subscription.status === SubscriptionStatus.TRIAL) {
      return 'immediate'; // Trial cancellations are typically immediate
    }

    // Check if subscription has already expired
    if (subscription.expiresAt && new Date(subscription.expiresAt) <= cancellationDate) {
      return 'immediate'; // Already expired, so immediate
    }

    // For paid subscriptions, typically allow access until end of billing period
    // This is the most common and user-friendly approach
    return 'end_of_period';
  }

  /**
   * Calculates statistics about the cancellation for audit and analytics
   * 
   * @param subscription - The subscription being canceled
   * @param cancellationDate - Date of cancellation
   * @returns Cancellation statistics object
   */
  private calculateCancellationStats(subscription: any, cancellationDate: Date): Record<string, any> {
    const stats: Record<string, any> = {};

    // Calculate subscription duration
    if (subscription.startedAt) {
      const startDate = new Date(subscription.startedAt);
      const durationMs = cancellationDate.getTime() - startDate.getTime();
      stats.subscriptionDurationDays = Math.round(durationMs / (24 * 60 * 60 * 1000));
    }

    // Calculate remaining days if subscription has expiration
    if (subscription.expiresAt) {
      const expirationDate = new Date(subscription.expiresAt);
      const remainingMs = expirationDate.getTime() - cancellationDate.getTime();
      stats.remainingDays = Math.max(0, Math.round(remainingMs / (24 * 60 * 60 * 1000)));
    }

    // Check if subscription was in trial
    stats.wasInTrial = subscription.status === SubscriptionStatus.TRIAL;

    // Calculate renewal count
    stats.renewalCount = subscription.revenueCatData?.renewalCount || 0;

    return stats;
  }

  /**
   * Handles immediate feature access revocation for immediate cancellations
   * 
   * @param subscription - The canceled subscription
   */
  private async handleImmediateFeatureRevocation(subscription: any): Promise<void> {
    try {
      // In a real implementation, you might need to:
      // 1. Clear user's feature cache
      // 2. Notify other services about the cancellation
      // 3. Update user's access permissions
      // 4. Send notifications to the user

      this.logger.log('Handling immediate feature revocation', {
        subscriptionId: subscription._id,
        userId: subscription.userId,
      });

      // Log the feature revocation for audit purposes
      this.logAuditEvent('features_revoked_immediately', {
        userId: subscription.userId,
        subscriptionId: subscription._id,
        revocationDate: new Date().toISOString(),
        reason: 'immediate_cancellation',
      });

      // TODO: Implement actual feature revocation logic
      // This might involve:
      // - Clearing Redis cache entries for user features
      // - Publishing events to other microservices
      // - Updating user permissions in the database
      
    } catch (error) {
      this.logger.error('Failed to handle immediate feature revocation', {
        subscriptionId: subscription._id,
        userId: subscription.userId,
        error: error.message,
      });
      
      // Don't throw the error - the cancellation should still succeed
      // Feature revocation can be handled separately if needed
    }
  }

  /**
   * Determines if a cancellation should trigger immediate access revocation
   * 
   * @param subscription - The subscription being canceled
   * @param cancellationDate - Date of cancellation
   * @returns boolean indicating if access should be revoked immediately
   */
  private shouldRevokeAccessImmediately(subscription: any, cancellationDate: Date): boolean {
    // Revoke immediately for trial subscriptions
    if (subscription.status === SubscriptionStatus.TRIAL) {
      return true;
    }

    // Revoke immediately if subscription has already expired
    if (subscription.expiresAt && new Date(subscription.expiresAt) <= cancellationDate) {
      return true;
    }

    // For refunds or chargebacks, might want immediate revocation
    // This would need to be determined from additional webhook data
    // For now, default to end-of-period for paid subscriptions
    return false;
  }

  /**
   * Handles special cancellation scenarios
   * 
   * @param subscription - The subscription being canceled
   * @param webhookEvent - The webhook event
   * @returns Additional processing notes
   */
  private handleSpecialCancellationScenarios(subscription: any, webhookEvent: WebhookEventDto): string[] {
    const notes: string[] = [];

    // Check for rapid cancellation (canceled very soon after purchase)
    if (subscription.startedAt) {
      const startDate = new Date(subscription.startedAt);
      const cancellationDate = new Date(webhookEvent.event.event_timestamp_ms);
      const hoursSinceStart = (cancellationDate.getTime() - startDate.getTime()) / (60 * 60 * 1000);
      
      if (hoursSinceStart < 24) {
        notes.push(`rapid_cancellation_${Math.round(hoursSinceStart)}_hours`);
        this.logger.warn('Rapid subscription cancellation detected', {
          subscriptionId: subscription._id,
          hoursSinceStart: Math.round(hoursSinceStart),
        });
      }
    }

    // Check for multiple cancellations (if this user has a history)
    // This would require additional data tracking
    
    return notes;
  }
}
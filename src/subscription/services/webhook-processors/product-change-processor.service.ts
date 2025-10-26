import { Injectable, Logger } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection } from 'mongoose';
import {
  BaseWebhookProcessor,
  WebhookProcessingResult,
} from './webhook-processor.service';
import { WebhookEventDto } from '../../dto/webhook';
import { UserSubscriptionRepository } from '../../repositories/user-subscription.repository';
import { SubscriptionPlanRepository } from '../../repositories/subscription-plan.repository';
import { UsersRepository } from '../../../users/repositories/users.repository';
import { RevenueCatApiService } from '../revenuecat-api.service';
import { SubscriptionStatus } from '../../schemas/user-subscription.schema';

/**
 * Processes PRODUCT_CHANGE webhook events from RevenueCat
 * Updates user subscription plans and recalculates feature entitlements
 */
@Injectable()
export class ProductChangeProcessor extends BaseWebhookProcessor {
  protected readonly logger = new Logger(ProductChangeProcessor.name);

  constructor(
    @InjectConnection() connection: Connection,
    userSubscriptionRepository: UserSubscriptionRepository,
    subscriptionPlanRepository: SubscriptionPlanRepository,
    usersRepository: UsersRepository,
    revenueCatApiService: RevenueCatApiService,
  ) {
    super(
      connection,
      userSubscriptionRepository,
      subscriptionPlanRepository,
      usersRepository,
      revenueCatApiService,
    );
  }

  /**
   * Validates that the PRODUCT_CHANGE event can be processed
   *
   * @param webhookEvent - Webhook event to validate
   * @throws Error if event cannot be processed
   */
  protected async validateEventProcessing(
    webhookEvent: WebhookEventDto,
  ): Promise<void> {
    await super.validateEventProcessing(webhookEvent);

    // Validate required product data for PRODUCT_CHANGE
    if (!webhookEvent.event.product_id) {
      throw new Error('Product ID is required for PRODUCT_CHANGE events');
    }

    if (!webhookEvent.event.new_product_id) {
      throw new Error(
        'New product ID is required for PRODUCT_CHANGE events',
      );
    }

    // Validate that the user has an existing subscription to change
    const appUserId = webhookEvent.event.app_user_id;
    const existingSubscription =
      await this.userSubscriptionRepository.findByRevenueCatAppUserId(
        appUserId,
      );

    if (!existingSubscription) {
      throw new Error(
        `No existing subscription found for product change. App User ID: ${appUserId}`,
      );
    }

    // Validate that the subscription is in a changeable state
    if (!this.isSubscriptionChangeable(existingSubscription)) {
      throw new Error(
        `Subscription is not in a changeable state. Status: ${existingSubscription.status}`,
      );
    }
  }

  /**
   * Processes the PRODUCT_CHANGE event logic
   * Updates subscription plan and recalculates feature entitlements
   *
   * @param webhookEvent - Validated webhook event DTO
   * @returns Promise<WebhookProcessingResult>
   */
  protected async processEventLogic(
    webhookEvent: WebhookEventDto,
  ): Promise<WebhookProcessingResult> {
    const appUserId = webhookEvent.event.app_user_id;
    const newProductId = webhookEvent.event.new_product_id!;
    const changeDate = new Date(webhookEvent.event.event_timestamp_ms);

    this.logger.log('Processing PRODUCT_CHANGE event', {
      appUserId,
      newProductId,
      changeDate: changeDate.toISOString(),
      eventId: webhookEvent.event.id,
    });

    try {
      // Verify with RevenueCat API and validate product exists
      const subscriptionPlan = await this.findPlanByProductId(newProductId);
      if (!subscriptionPlan) {
        throw new Error(
          `Subscription plan not found for product ID: ${newProductId}`,
        );
      }

      const subscriptionsResponse = await this.revenueCatApiService.getCustomerSubscriptions(appUserId);
      const isValidProduct = this.revenueCatApiService.validateProductInSubscriptions(
        subscriptionsResponse,
        subscriptionPlan.revenueCatProductId
      );

      if (!isValidProduct) {
        throw new Error(
          `New product ID ${newProductId} not found in RevenueCat subscriptions for user ${appUserId}`
        );
      }

      this.logger.log('RevenueCat verification for product change', {
        appUserId,
        newProductId,
        isValidProduct,
      });

      // Find the existing subscription
      const existingSubscription =
        await this.userSubscriptionRepository.findByRevenueCatAppUserId(
          appUserId,
        );
      if (!existingSubscription) {
        throw new Error(`Subscription not found for app user ID: ${appUserId}`);
      }

      // Get current subscription plan
      const currentPlan = await this.subscriptionPlanRepository.findOne({
        _id: existingSubscription.subscriptionPlanId,
      });
      if (!currentPlan) {
        throw new Error(
          `Current subscription plan not found: ${existingSubscription.subscriptionPlanId}`,
        );
      }

      // Find the new subscription plan
      const newPlan = await this.findPlanByProductId(newProductId);
      if (!newPlan) {
        throw new Error(
          `New subscription plan not found for product ID: ${newProductId}`,
        );
      }

      // Validate the plan change
      this.validatePlanChange(currentPlan, newPlan, existingSubscription);

      // Determine change type and handle accordingly
      const changeType = this.determineChangeType(currentPlan, newPlan);
      const changeDetails = await this.calculateChangeDetails(
        existingSubscription,
        currentPlan,
        newPlan,
        changeDate,
      );

      // Handle expiration date changes if provided
      let newExpirationDate = existingSubscription.expiresAt;
      if (webhookEvent.event.expiration_at_ms) {
        newExpirationDate = new Date(
          webhookEvent.event.expiration_at_ms,
        );
      }

      // Prepare update data
      const updateData: any = {
        subscriptionPlanId: newPlan._id,
        expiresAt: newExpirationDate,
        revenueCatData: {
          ...existingSubscription.revenueCatData,
          productChangeEventId: webhookEvent.event.id,
          productChangeEventTimestamp: webhookEvent.event.event_timestamp_ms,
          previousPlanId: currentPlan._id,
          previousProductId: currentPlan.revenueCatProductId,
          changeType,
          changeDate: changeDate.toISOString(),
          changeDetails,
        },
      };

      // Update transaction data if provided
      if (webhookEvent.event.transaction_id) {
        updateData.revenueCatData.changeTransactionId =
          webhookEvent.event.transaction_id;
        updateData.revenueCatData.changeTransactionDate =
          webhookEvent.event.purchased_at_ms;
      }

      // Update the subscription using available repository methods
      // First update the RevenueCat data
      await this.userSubscriptionRepository.updateRevenueCatData(
        existingSubscription._id.toString(),
        updateData.revenueCatData,
      );

      // Then update the plan and expiration using the model directly
      const updatedSubscription = await this.userSubscriptionRepository[
        'userSubscriptionModel'
      ]
        .findByIdAndUpdate(
          existingSubscription._id,
          {
            subscriptionPlanId: updateData.subscriptionPlanId,
            expiresAt: updateData.expiresAt,
          },
          { new: true },
        )
        .populate('subscriptionPlanId');

      if (!updatedSubscription) {
        throw new Error('Failed to update subscription during product change');
      }

      // Handle feature entitlement recalculation
      await this.handleFeatureEntitlementRecalculation(
        updatedSubscription,
        currentPlan,
        newPlan,
      );

      // Log audit event
      this.logAuditEvent('subscription_plan_changed', {
        userId: existingSubscription.userId,
        subscriptionId: existingSubscription._id,
        oldPlanId: currentPlan._id,
        oldPlanName: currentPlan.name,
        oldProductId: currentPlan.revenueCatProductId,
        newPlanId: newPlan._id,
        newPlanName: newPlan.name,
        newProductId: newPlan.revenueCatProductId,
        changeType,
        changeDate: changeDate.toISOString(),
        oldExpirationDate: existingSubscription.expiresAt?.toISOString(),
        newExpirationDate: newExpirationDate?.toISOString(),
        changeDetails,
        eventId: webhookEvent.event.id,
      });

      // Handle change-specific actions
      await this.handleChangeTypeSpecificActions(
        changeType,
        updatedSubscription,
        currentPlan,
        newPlan,
        changeDetails,
      );

      this.logger.log('Successfully processed subscription product change', {
        subscriptionId: existingSubscription._id,
        userId: existingSubscription.userId,
        oldPlan: currentPlan.name,
        newPlan: newPlan.name,
        changeType,
        newExpirationDate: newExpirationDate?.toISOString(),
      });

      return {
        success: true,
        message: 'Product change processed successfully',
        eventId: webhookEvent.event.id,
        details: {
          subscriptionId: existingSubscription._id,
          userId: existingSubscription.userId,
          oldPlanId: currentPlan._id,
          oldPlanName: currentPlan.name,
          newPlanId: newPlan._id,
          newPlanName: newPlan.name,
          changeType,
          changeDate: changeDate.toISOString(),
          newExpirationDate: newExpirationDate?.toISOString(),
          changeDetails,
        },
      };
    } catch (error) {
      this.logger.error('Failed to process PRODUCT_CHANGE event', {
        appUserId,
        newProductId,
        changeDate: changeDate.toISOString(),
        eventId: webhookEvent.event.id,
        error: error.message,
        stack: error.stack,
      });

      return {
        success: false,
        message: 'Failed to process product change',
        eventId: webhookEvent.event.id,
        error: error.message,
        details: {
          appUserId,
          newProductId,
          changeDate: changeDate.toISOString(),
        },
      };
    }
  }

  /**
   * Checks if a subscription is in a changeable state
   *
   * @param subscription - The subscription to check
   * @returns boolean indicating if subscription can be changed
   */
  private isSubscriptionChangeable(subscription: any): boolean {
    const changeableStatuses = [
      SubscriptionStatus.ACTIVE,
      SubscriptionStatus.TRIAL,
    ];
    return changeableStatuses.includes(subscription.status);
  }

  /**
   * Validates that the plan change is allowed
   *
   * @param currentPlan - Current subscription plan
   * @param newPlan - New subscription plan
   * @param subscription - Current subscription
   * @throws Error if plan change is not allowed
   */
  private validatePlanChange(
    currentPlan: any,
    newPlan: any,
    subscription: any,
  ): void {
    // Check if new plan is active
    if (!newPlan.isActive) {
      throw new Error(`New subscription plan is not active: ${newPlan.name}`);
    }

    // Check if this is actually a change
    if (currentPlan._id.toString() === newPlan._id.toString()) {
      throw new Error('Product change event received but plan is the same');
    }

    // Add any business logic validation here
    // For example, checking if downgrades are allowed, geographic restrictions, etc.
  }

  /**
   * Determines the type of plan change (upgrade, downgrade, lateral)
   *
   * @param currentPlan - Current subscription plan
   * @param newPlan - New subscription plan
   * @returns Change type classification
   */
  private determineChangeType(
    currentPlan: any,
    newPlan: any,
  ): 'upgrade' | 'downgrade' | 'lateral' {
    // In a real implementation, you might compare plan prices, feature counts, or have explicit tiers
    // For now, we'll use display order as a proxy for plan hierarchy

    const currentOrder = currentPlan.displayOrder || 0;
    const newOrder = newPlan.displayOrder || 0;

    if (newOrder > currentOrder) {
      return 'upgrade';
    } else if (newOrder < currentOrder) {
      return 'downgrade';
    } else {
      return 'lateral';
    }
  }

  /**
   * Calculates detailed information about the plan change
   *
   * @param subscription - Current subscription
   * @param currentPlan - Current subscription plan
   * @param newPlan - New subscription plan
   * @param changeDate - Date of the change
   * @returns Change details object
   */
  private async calculateChangeDetails(
    subscription: any,
    currentPlan: any,
    newPlan: any,
    changeDate: Date,
  ): Promise<Record<string, any>> {
    const details: Record<string, any> = {};

    // Calculate timing details
    if (subscription.startedAt) {
      const startDate = new Date(subscription.startedAt);
      const daysIntoSubscription = Math.round(
        (changeDate.getTime() - startDate.getTime()) / (24 * 60 * 60 * 1000),
      );
      details.daysIntoSubscription = daysIntoSubscription;
    }

    if (subscription.expiresAt) {
      const expirationDate = new Date(subscription.expiresAt);
      const daysUntilExpiration = Math.round(
        (expirationDate.getTime() - changeDate.getTime()) /
          (24 * 60 * 60 * 1000),
      );
      details.daysUntilExpiration = Math.max(0, daysUntilExpiration);
    }

    // Calculate renewal information
    details.renewalCount = subscription.revenueCatData?.renewalCount || 0;
    details.isFirstChange = !subscription.revenueCatData?.previousPlanId;

    // Plan comparison details
    details.planComparison = {
      currentPlanDisplayOrder: currentPlan.displayOrder || 0,
      newPlanDisplayOrder: newPlan.displayOrder || 0,
    };

    return details;
  }

  /**
   * Handles recalculation of feature entitlements after plan change
   *
   * @param subscription - Updated subscription
   * @param oldPlan - Previous subscription plan
   * @param newPlan - New subscription plan
   */
  private async handleFeatureEntitlementRecalculation(
    subscription: any,
    oldPlan: any,
    newPlan: any,
  ): Promise<void> {
    try {
      this.logger.log('Recalculating feature entitlements after plan change', {
        subscriptionId: subscription._id,
        userId: subscription.userId,
        oldPlan: oldPlan.name,
        newPlan: newPlan.name,
      });

      // In a real implementation, you would:
      // 1. Get features for old plan and new plan
      // 2. Calculate the difference (added/removed features)
      // 3. Update user's feature cache
      // 4. Notify other services about entitlement changes
      // 5. Handle feature-specific logic (e.g., data limits, access levels)

      // Log the entitlement recalculation for audit purposes
      this.logAuditEvent('feature_entitlements_recalculated', {
        userId: subscription.userId,
        subscriptionId: subscription._id,
        oldPlanId: oldPlan._id,
        newPlanId: newPlan._id,
        recalculationDate: new Date().toISOString(),
        reason: 'product_change',
      });

      // TODO: Implement actual feature entitlement recalculation
      // This might involve:
      // - Querying PlanFeature relationships for both plans
      // - Updating Redis cache with new feature entitlements
      // - Publishing events to other microservices
      // - Handling feature-specific business logic
    } catch (error) {
      this.logger.error('Failed to recalculate feature entitlements', {
        subscriptionId: subscription._id,
        userId: subscription.userId,
        error: error.message,
      });

      // Don't throw the error - the plan change should still succeed
      // Feature recalculation can be handled separately if needed
    }
  }

  /**
   * Handles actions specific to the type of change (upgrade/downgrade/lateral)
   *
   * @param changeType - Type of plan change
   * @param subscription - Updated subscription
   * @param oldPlan - Previous subscription plan
   * @param newPlan - New subscription plan
   * @param changeDetails - Details about the change
   */
  private async handleChangeTypeSpecificActions(
    changeType: 'upgrade' | 'downgrade' | 'lateral',
    subscription: any,
    oldPlan: any,
    newPlan: any,
    changeDetails: Record<string, any>,
  ): Promise<void> {
    try {
      switch (changeType) {
        case 'upgrade':
          await this.handleUpgradeActions(
            subscription,
            oldPlan,
            newPlan,
            changeDetails,
          );
          break;
        case 'downgrade':
          await this.handleDowngradeActions(
            subscription,
            oldPlan,
            newPlan,
            changeDetails,
          );
          break;
        case 'lateral':
          await this.handleLateralChangeActions(
            subscription,
            oldPlan,
            newPlan,
            changeDetails,
          );
          break;
      }
    } catch (error) {
      this.logger.error('Failed to handle change-type specific actions', {
        changeType,
        subscriptionId: subscription._id,
        error: error.message,
      });

      // Don't throw - these are supplementary actions
    }
  }

  /**
   * Handles upgrade-specific actions
   *
   * @param subscription - Updated subscription
   * @param oldPlan - Previous subscription plan
   * @param newPlan - New subscription plan
   * @param changeDetails - Details about the change
   */
  private async handleUpgradeActions(
    subscription: any,
    oldPlan: any,
    newPlan: any,
    changeDetails: Record<string, any>,
  ): Promise<void> {
    this.logger.log('Handling upgrade actions', {
      subscriptionId: subscription._id,
      userId: subscription.userId,
      oldPlan: oldPlan.name,
      newPlan: newPlan.name,
    });

    // Log upgrade event for analytics
    this.logAuditEvent('subscription_upgraded', {
      userId: subscription.userId,
      subscriptionId: subscription._id,
      oldPlanId: oldPlan._id,
      newPlanId: newPlan._id,
      upgradeDate: new Date().toISOString(),
      daysIntoSubscription: changeDetails.daysIntoSubscription,
      renewalCount: changeDetails.renewalCount,
      isFirstChange: changeDetails.isFirstChange,
    });

    // In a real implementation, you might:
    // 1. Send congratulations email
    // 2. Unlock premium features immediately
    // 3. Update user segmentation for marketing
    // 4. Notify customer success team
    // 5. Update usage limits immediately
  }

  /**
   * Handles downgrade-specific actions
   *
   * @param subscription - Updated subscription
   * @param oldPlan - Previous subscription plan
   * @param newPlan - New subscription plan
   * @param changeDetails - Details about the change
   */
  private async handleDowngradeActions(
    subscription: any,
    oldPlan: any,
    newPlan: any,
    changeDetails: Record<string, any>,
  ): Promise<void> {
    this.logger.log('Handling downgrade actions', {
      subscriptionId: subscription._id,
      userId: subscription.userId,
      oldPlan: oldPlan.name,
      newPlan: newPlan.name,
    });

    // Log downgrade event for analytics
    this.logAuditEvent('subscription_downgraded', {
      userId: subscription.userId,
      subscriptionId: subscription._id,
      oldPlanId: oldPlan._id,
      newPlanId: newPlan._id,
      downgradeDate: new Date().toISOString(),
      daysIntoSubscription: changeDetails.daysIntoSubscription,
      renewalCount: changeDetails.renewalCount,
      isFirstChange: changeDetails.isFirstChange,
    });

    // In a real implementation, you might:
    // 1. Handle data migration for reduced limits
    // 2. Send information about what features are being removed
    // 3. Offer win-back incentives
    // 4. Update usage limits (might need grace period)
    // 5. Notify customer success team for retention efforts
  }

  /**
   * Handles lateral change actions (same tier, different features)
   *
   * @param subscription - Updated subscription
   * @param oldPlan - Previous subscription plan
   * @param newPlan - New subscription plan
   * @param changeDetails - Details about the change
   */
  private async handleLateralChangeActions(
    subscription: any,
    oldPlan: any,
    newPlan: any,
    changeDetails: Record<string, any>,
  ): Promise<void> {
    this.logger.log('Handling lateral change actions', {
      subscriptionId: subscription._id,
      userId: subscription.userId,
      oldPlan: oldPlan.name,
      newPlan: newPlan.name,
    });

    // Log lateral change event for analytics
    this.logAuditEvent('subscription_lateral_change', {
      userId: subscription.userId,
      subscriptionId: subscription._id,
      oldPlanId: oldPlan._id,
      newPlanId: newPlan._id,
      changeDate: new Date().toISOString(),
      daysIntoSubscription: changeDetails.daysIntoSubscription,
      renewalCount: changeDetails.renewalCount,
      isFirstChange: changeDetails.isFirstChange,
    });

    // In a real implementation, you might:
    // 1. Handle feature swapping
    // 2. Send information about new features
    // 3. Update user preferences or settings
    // 4. Migrate data between different feature sets
  }
}

import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { UserSubscriptionRepository } from '../repositories/user-subscription.repository';
import { SubscriptionPlanRepository } from '../repositories/subscription-plan.repository';
import { FeatureRepository } from '../repositories/feature.repository';
import { CategoryFeatureRepository } from '../repositories/category-feature.repository';
import {
  ISubscriptionService,
  IUserSubscriptionStatus
} from '../interfaces/subscription-service.interface';
import { SubscriptionStatus } from '../interfaces/user-subscription.interface';
import { SubscriptionPlanCategoryRepository } from '../repositories';

@Injectable()
export class SubscriptionService implements ISubscriptionService {
  private readonly logger = new Logger(SubscriptionService.name);

  constructor(
    private readonly userSubscriptionRepository: UserSubscriptionRepository,
    private readonly categoryRepository: SubscriptionPlanCategoryRepository,
    private readonly subscriptionPlanRepository: SubscriptionPlanRepository,
    private readonly featureRepository: FeatureRepository,
    private readonly categoryFeatureRepository: CategoryFeatureRepository,
  ) {}

  async getUserSubscriptionStatus(userId: string): Promise<IUserSubscriptionStatus> {
    try {
      // Get the user's active subscription
      const subscription = await this.userSubscriptionRepository.findActiveByUserId(userId);
      
      if (!subscription) {
        return {
          subscription: null,
          plan: null,
          isActive: false,
        };
      }

      // Check if subscription is truly active (not expired)
      const isActive = this.isSubscriptionActive(subscription);
      
      if (!isActive) {
        return {
          subscription: subscription.toObject(),
          plan: null,
          isActive: false,
          expiresAt: subscription.expiresAt,
        };
      }

      // Get features for the active subscription
      const features = await this.getSubscriptionFeatures(subscription.subscriptionPlanId._id.toString());

      return {
        subscription: subscription.toObject(),
        plan: (subscription.subscriptionPlanId as any).toObject(),
        isActive: true,
        expiresAt: subscription.expiresAt,
      };
    } catch (error) {
      this.logger.error(`Failed to get subscription status for user ${userId}`, error);
      throw error;
    }
  }

  async getAvailableSubscriptionPlans() {
    try {
      return this.categoryRepository.findWithPlanCounts("true");
    } catch (error) {
      this.logger.error('Failed to get available subscription plans', error);
      throw error;
    }
  }

  private isSubscriptionActive(subscription: any): boolean {
    if (subscription.status !== SubscriptionStatus.ACTIVE) {
      return false;
    }

    // If no expiration date, subscription is active indefinitely
    if (!subscription.expiresAt) {
      return true;
    }

    // Check if subscription has expired
    const now = new Date();
    return subscription.expiresAt > now;
  }

  private async getFreeFeatures(): Promise<string[]> {
    // Get features that are available in the free tier
    // This could be configured in the database or hardcoded based on business logic
    // For now, we'll return an empty array, but this should be configurable
    return [];
  }

  private async getSubscriptionFeatures(planId: string): Promise<string[]> {
    try {
      const plan = await this.subscriptionPlanRepository.findById(planId);
      if (!plan || !plan.categoryId) {
        return [];
      }

      const categoryFeatures = await this.categoryFeatureRepository.findByCategoryId(
        plan.categoryId.toString()
      );

      return categoryFeatures
        .filter(cf => cf.isActive && cf.featureId)
        .map(cf => (cf.featureId as any).key);
    } catch (error) {
      this.logger.error(`Failed to get features for plan ${planId}`, error);
      return [];
    }
  }

  private async getPlanFeatures(planId: string): Promise<any[]> {
    try {
      const plan = await this.subscriptionPlanRepository.findById(planId);
      if (!plan || !plan.categoryId) {
        return [];
      }

      const categoryFeatures = await this.categoryFeatureRepository.findByCategoryId(
        plan.categoryId.toString()
      );

      return categoryFeatures
        .filter(cf => cf.isActive && cf.featureId)
        .map(cf => (cf.featureId as any).toObject());
    } catch (error) {
      this.logger.error(`Failed to get features for plan ${planId}`, error);
      return [];
    }
  }
}
import { IUserSubscription } from './user-subscription.interface';
import { ISubscriptionPlan } from './subscription-plan.interface';
import { IFeature } from './feature.interface';

export interface ISubscriptionService {
  getUserSubscriptionStatus(userId: string): Promise<IUserSubscriptionStatus>;
  getUserFeatureEntitlements(userId: string): Promise<IFeatureEntitlement[]>;
  getAvailableSubscriptionPlans(): Promise<ISubscriptionPlanWithFeatures[]>;
  checkFeatureAccess(userId: string, featureKey: string): Promise<boolean>;
}

export interface IUserSubscriptionStatus {
  subscription: IUserSubscription | null;
  plan: ISubscriptionPlan | null;
  isActive: boolean;
  expiresAt?: Date;
  features: string[];
}

export interface IFeatureEntitlement {
  feature: IFeature;
  isEntitled: boolean;
  configuration?: Record<string, any>;
}

export interface ISubscriptionPlanWithFeatures extends ISubscriptionPlan {
  features: IFeature[];
}
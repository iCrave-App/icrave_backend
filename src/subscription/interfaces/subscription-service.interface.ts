import { IUserSubscription } from './user-subscription.interface';
import { ISubscriptionPlan } from './subscription-plan.interface';
import { IFeature } from './feature.interface';

export interface ISubscriptionService {
  getUserSubscriptionStatus(userId: string): Promise<IUserSubscriptionStatus>;
  getAvailableSubscriptionPlans(): Promise<ISubscriptionPlanWithFeatures[]>;
}

export interface IUserSubscriptionStatus {
  subscription: IUserSubscription | null;
  plan: ISubscriptionPlan | null;
  isActive: boolean;
  expiresAt?: Date;
}

export interface IFeatureEntitlement {
  feature: IFeature;
  isEntitled: boolean;
  configuration?: Record<string, any>;
}

export interface ISubscriptionPlanWithFeatures extends ISubscriptionPlan {
  features: IFeature[];
}
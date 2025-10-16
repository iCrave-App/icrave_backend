import { SubscriptionStatus } from './user-subscription.interface';

export interface ISubscriptionStatusResponseDto {
  subscription: {
    id: string;
    planName: string;
    status: SubscriptionStatus;
    startedAt: Date;
    expiresAt?: Date;
    canceledAt?: Date;
  } | null;
  isActive: boolean;
  features: string[];
}

export interface ISubscriptionPlanResponseDto {
  id: string;
  name: string;
  description: string;
  revenueCatProductId: string;
  displayOrder: number;
  features: IFeatureResponseDto[];
}

export interface IFeatureResponseDto {
  id: string;
  key: string;
  name: string;
  description: string;
  configuration?: Record<string, any>;
}
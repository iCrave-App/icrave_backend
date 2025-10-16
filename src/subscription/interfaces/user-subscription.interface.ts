import { Document } from 'mongoose';
import { Types } from 'mongoose';

export enum SubscriptionStatus {
  ACTIVE = 'active',
  CANCELED = 'canceled',
  EXPIRED = 'expired',
  TRIAL = 'trial',
}

export interface IUserSubscription {
  userId: Types.ObjectId;
  subscriptionPlanId: Types.ObjectId;
  revenueCatAppUserId: string;
  status: SubscriptionStatus;
  startedAt: Date;
  expiresAt?: Date;
  canceledAt?: Date;
  revenueCatData?: Record<string, any>;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IUserSubscriptionDocument extends IUserSubscription, Document {
  _id: string;
}

export interface ICreateUserSubscriptionDto {
  userId: string;
  subscriptionPlanId: string;
  revenueCatAppUserId: string;
  status: SubscriptionStatus;
  startedAt: Date;
  expiresAt?: Date;
  revenueCatData?: Record<string, any>;
}

export interface IUpdateUserSubscriptionDto {
  subscriptionPlanId?: string;
  status?: SubscriptionStatus;
  expiresAt?: Date;
  canceledAt?: Date;
  revenueCatData?: Record<string, any>;
}
import { Document } from 'mongoose';

export interface ISubscriptionPlan {
  name: string;
  description: string;
  revenueCatProductId: string;
  isActive: boolean;
  metadata?: Record<string, any>;
  displayOrder: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface ISubscriptionPlanDocument extends ISubscriptionPlan, Document {
  _id: string;
}

export interface ICreateSubscriptionPlanDto {
  name: string;
  description: string;
  revenueCatProductId: string;
  isActive?: boolean;
  metadata?: Record<string, any>;
  displayOrder?: number;
}

export interface IUpdateSubscriptionPlanDto {
  name?: string;
  description?: string;
  revenueCatProductId?: string;
  isActive?: boolean;
  metadata?: Record<string, any>;
  displayOrder?: number;
}
import { Document } from 'mongoose';
import { Types } from 'mongoose';

export interface IPlanFeature {
  subscriptionPlanId: Types.ObjectId;
  featureId: Types.ObjectId;
  isActive: boolean;
  configuration?: Record<string, any>;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IPlanFeatureDocument extends IPlanFeature, Document {
  _id: string;
}

export interface ICreatePlanFeatureDto {
  subscriptionPlanId: string;
  featureId: string;
  isActive?: boolean;
  configuration?: Record<string, any>;
}

export interface IUpdatePlanFeatureDto {
  isActive?: boolean;
  configuration?: Record<string, any>;
}

export interface IBulkPlanFeatureDto {
  subscriptionPlanId: string;
  featureIds: string[];
  isActive?: boolean;
  configuration?: Record<string, any>;
}
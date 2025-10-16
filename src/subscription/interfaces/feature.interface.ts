import { Document } from 'mongoose';

export interface IFeature {
  key: string;
  name: string;
  description: string;
  isActive: boolean;
  metadata?: Record<string, any>;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IFeatureDocument extends IFeature, Document {
  _id: string;
}

export interface ICreateFeatureDto {
  key: string;
  name: string;
  description: string;
  isActive?: boolean;
  metadata?: Record<string, any>;
}

export interface IUpdateFeatureDto {
  key?: string;
  name?: string;
  description?: string;
  isActive?: boolean;
  metadata?: Record<string, any>;
}
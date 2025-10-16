import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type SubscriptionPlanCategoryDocument = SubscriptionPlanCategory & Document;

@Schema({ 
  timestamps: true,
  collection: 'subscription_plan_categories'
})
export class SubscriptionPlanCategory {
  @Prop({ 
    required: true, 
    unique: true,
    trim: true,
    maxlength: 100
  })
  name: string;

  @Prop({ 
    required: true,
    trim: true,
    maxlength: 500
  })
  description: string;

  @Prop({ 
    required: true, 
    unique: true,
    trim: true,
    lowercase: true,
    match: /^[a-z0-9_-]+$/,
    maxlength: 50
  })
  slug: string;

  @Prop({ 
    default: true,
    index: true
  })
  isActive: boolean;

  @Prop({ 
    default: 0,
    min: 0,
    index: true
  })
  displayOrder: number;

  @Prop({ 
    type: Object,
    default: {}
  })
  metadata?: Record<string, any>;

  @Prop({ 
    type: String,
    maxlength: 7,
    match: /^#[0-9A-Fa-f]{6}$/,
    default: '#6B7280'
  })
  color?: string;

  @Prop({ 
    type: String,
    maxlength: 100
  })
  icon?: string;

  @Prop({ 
    default: true,
    index: true
  })
  canBeUpgraded: boolean;

  // Timestamps are automatically added by Mongoose when timestamps: true
  createdAt?: Date;
  updatedAt?: Date;
}

export const SubscriptionPlanCategorySchema = SchemaFactory.createForClass(SubscriptionPlanCategory);

// Indexes for performance optimization
SubscriptionPlanCategorySchema.index({ isActive: 1, displayOrder: 1 });
SubscriptionPlanCategorySchema.index({ slug: 1 }, { unique: true });
SubscriptionPlanCategorySchema.index({ name: 1 }, { unique: true });
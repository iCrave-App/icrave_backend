import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type SubscriptionPlanDocument = SubscriptionPlan & Document;

@Schema({ 
  timestamps: true,
  collection: 'subscription_plans'
})
export class SubscriptionPlan {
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
    index: true
  })
  revenueCatProductId: string;

  @Prop({ 
    default: true,
    index: true
  })
  isActive: boolean;

  @Prop({ 
    type: Object,
    default: {}
  })
  metadata?: Record<string, any>;

  @Prop({ 
    default: 0,
    min: 0,
    index: true
  })
  displayOrder: number;

  @Prop({ 
    type: Number,
    min: 0
  })
  price?: number;

  @Prop({ 
    type: String,
    enum: ['monthly', 'yearly', 'lifetime', 'weekly'],
    default: 'monthly'
  })
  billingPeriod?: string;

  // Timestamps are automatically added by Mongoose when timestamps: true
  createdAt?: Date;
  updatedAt?: Date;
}

export const SubscriptionPlanSchema = SchemaFactory.createForClass(SubscriptionPlan);

// Compound indexes for performance optimization
SubscriptionPlanSchema.index({ isActive: 1, displayOrder: 1 });
SubscriptionPlanSchema.index({ revenueCatProductId: 1 }, { unique: true });
SubscriptionPlanSchema.index({ name: 1 }, { unique: true });
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type PlanFeatureDocument = PlanFeature & Document;

@Schema({ 
  timestamps: true,
  collection: 'plan_features'
})
export class PlanFeature {
  @Prop({ 
    type: Types.ObjectId, 
    ref: 'SubscriptionPlan', 
    required: true,
    index: true
  })
  subscriptionPlanId: Types.ObjectId;

  @Prop({ 
    type: Types.ObjectId, 
    ref: 'Feature', 
    required: true,
    index: true
  })
  featureId: Types.ObjectId;

  @Prop({ 
    default: true,
    index: true
  })
  isActive: boolean;

  @Prop({ 
    type: Object,
    default: {}
  })
  configuration?: Record<string, any>;

  @Prop({ 
    type: Number,
    min: 0
  })
  limit?: number;

  @Prop({ 
    type: String,
    enum: ['unlimited', 'limited', 'disabled'],
    default: 'unlimited'
  })
  accessType?: string;

  @Prop({ 
    type: Number,
    default: 0,
    min: 0
  })
  priority?: number;

  @Prop({ 
    type: Date
  })
  validFrom?: Date;

  @Prop({ 
    type: Date
  })
  validUntil?: Date;

  // Timestamps are automatically added by Mongoose when timestamps: true
  createdAt?: Date;
  updatedAt?: Date;
}

export const PlanFeatureSchema = SchemaFactory.createForClass(PlanFeature);

// Unique compound index for plan-feature pairs
PlanFeatureSchema.index(
  { subscriptionPlanId: 1, featureId: 1 }, 
  { unique: true }
);

// Additional indexes for performance optimization
PlanFeatureSchema.index({ subscriptionPlanId: 1, isActive: 1 });
PlanFeatureSchema.index({ featureId: 1, isActive: 1 });
PlanFeatureSchema.index({ subscriptionPlanId: 1, priority: 1 });
PlanFeatureSchema.index({ validFrom: 1, validUntil: 1 });
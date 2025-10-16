import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type UserSubscriptionDocument = UserSubscription & Document;

export enum SubscriptionStatus {
  ACTIVE = 'active',
  CANCELED = 'canceled',
  EXPIRED = 'expired',
  TRIAL = 'trial',
  PENDING = 'pending',
  PAUSED = 'paused'
}

@Schema({ 
  timestamps: true,
  collection: 'user_subscriptions'
})
export class UserSubscription {
  @Prop({ 
    type: Types.ObjectId, 
    ref: 'User', 
    required: true,
    index: true
  })
  userId: Types.ObjectId;

  @Prop({ 
    type: Types.ObjectId, 
    ref: 'SubscriptionPlan', 
    required: true,
    index: true
  })
  subscriptionPlanId: Types.ObjectId;

  @Prop({ 
    required: true,
    trim: true,
    index: true
  })
  revenueCatAppUserId: string;

  @Prop({ 
    required: true, 
    enum: Object.values(SubscriptionStatus),
    index: true
  })
  status: SubscriptionStatus;

  @Prop({ 
    required: true,
    index: true
  })
  startedAt: Date;

  @Prop({ 
    type: Date,
    index: true
  })
  expiresAt?: Date;

  @Prop({ 
    type: Date
  })
  canceledAt?: Date;

  @Prop({ 
    type: Date
  })
  pausedAt?: Date;

  @Prop({ 
    type: Date
  })
  resumedAt?: Date;

  @Prop({ 
    type: Object,
    default: {}
  })
  revenueCatData?: Record<string, any>;

  @Prop({ 
    type: String,
    trim: true
  })
  originalTransactionId?: string;

  @Prop({ 
    type: String,
    trim: true
  })
  productIdentifier?: string;

  @Prop({ 
    type: Boolean,
    default: false
  })
  isTrialPeriod?: boolean;

  @Prop({ 
    type: Date
  })
  trialEndDate?: Date;

  @Prop({ 
    type: Boolean,
    default: true
  })
  autoRenewEnabled?: boolean;

  // Timestamps are automatically added by Mongoose when timestamps: true
  createdAt?: Date;
  updatedAt?: Date;
}

export const UserSubscriptionSchema = SchemaFactory.createForClass(UserSubscription);

// Compound indexes for performance optimization
UserSubscriptionSchema.index({ userId: 1, status: 1 });
UserSubscriptionSchema.index({ revenueCatAppUserId: 1 });
UserSubscriptionSchema.index({ expiresAt: 1 });
UserSubscriptionSchema.index({ userId: 1, subscriptionPlanId: 1 });
UserSubscriptionSchema.index({ status: 1, expiresAt: 1 });
UserSubscriptionSchema.index({ originalTransactionId: 1 });

// Ensure only one active subscription per user
UserSubscriptionSchema.index(
  { userId: 1, status: 1 }, 
  { 
    unique: true, 
    partialFilterExpression: { 
      status: { $in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIAL] } 
    } 
  }
);
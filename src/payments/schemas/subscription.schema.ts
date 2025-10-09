import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { PaymentPlatform, SubscriptionStatus, SubscriptionPlan } from '../enums/payment-platform.enum';

export type SubscriptionDocument = HydratedDocument<Subscription>;

@Schema({ versionKey: false, timestamps: true })
export class Subscription {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ type: String, enum: SubscriptionPlan, required: true })
  plan: SubscriptionPlan;

  @Prop({ type: String, enum: PaymentPlatform, required: true })
  platform: PaymentPlatform;

  @Prop({ type: String, required: true })
  transactionId: string;

  @Prop({ type: String })
  originalTransactionId?: string;

  @Prop({ type: String, enum: SubscriptionStatus, default: SubscriptionStatus.PENDING })
  status: SubscriptionStatus;

  @Prop({ type: Date, required: true })
  startDate: Date;

  @Prop({ type: Date, required: true })
  endDate: Date;

  @Prop({ type: Number, required: true })
  amount: number;

  @Prop({ type: String, default: 'USD' })
  currency: string;

  @Prop({ type: Boolean, default: true })
  autoRenew: boolean;

  @Prop({ type: Object })
  platformData?: Record<string, any>;

  @Prop({ type: Date })
  cancelledAt?: Date;

  @Prop({ type: String })
  cancellationReason?: string;
}

export const SubscriptionSchema = SchemaFactory.createForClass(Subscription);
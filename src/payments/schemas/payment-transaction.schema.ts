import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type PaymentTransactionDocument = HydratedDocument<PaymentTransaction>;

@Schema({ versionKey: false, timestamps: true })
export class PaymentTransaction {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  @Prop({ type: String, required: true, unique: true, index: true })
  stripeSessionId: string;

  @Prop({ type: String, default: null })
  stripeCustomerId?: string;

  @Prop({ type: String, default: null })
  stripeSubscriptionId?: string;

  @Prop({ type: String, enum: ['subscription', 'coins'], required: true })
  purchaseType: 'subscription' | 'coins';

  @Prop({ type: String, default: null })
  tier?: string;

  @Prop({ type: String, default: null })
  billingCycle?: string;

  @Prop({ type: String, default: null })
  packageId?: string;

  @Prop({ type: Number, default: 0 })
  coinsCredited: number;

  @Prop({ type: Number, required: true })
  amountCents: number;

  @Prop({ type: String, default: 'usd' })
  currency: string;

  @Prop({
    type: String,
    enum: ['pending', 'completed', 'cancelled', 'failed', 'refunded'],
    default: 'pending',
  })
  status: string;
}

export const PaymentTransactionSchema = SchemaFactory.createForClass(PaymentTransaction);

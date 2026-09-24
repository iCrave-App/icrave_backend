import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose, { Document } from 'mongoose';

export type GiftTransactionDocument = GiftTransaction & Document;

@Schema({ versionKey: false, timestamps: true })
export class GiftTransaction {
  @Prop({ type: mongoose.Types.ObjectId, ref: 'User', required: true })
  sender: mongoose.Types.ObjectId;

  @Prop({ type: mongoose.Types.ObjectId, ref: 'User', required: true })
  receiver: mongoose.Types.ObjectId;

  @Prop({ type: mongoose.Types.ObjectId, ref: 'ChatRoom', required: false, default: null })
  chatRoom?: mongoose.Types.ObjectId;

  @Prop({ required: true, trim: true })
  giftId: string;

  @Prop({ required: true, trim: true })
  giftName: string;

  @Prop({ required: true, trim: true })
  giftIcon: string;

  @Prop({ type: Number, required: true, min: 1 })
  coins: number;

  @Prop({ type: String, trim: true, default: '' })
  message?: string;

  @Prop({ type: Date, default: Date.now })
  createdAt: Date;
}

export const GiftTransactionSchema = SchemaFactory.createForClass(GiftTransaction);
GiftTransactionSchema.index({ sender: 1, createdAt: -1 });
GiftTransactionSchema.index({ receiver: 1, createdAt: -1 });
GiftTransactionSchema.index({ chatRoom: 1, createdAt: -1 });

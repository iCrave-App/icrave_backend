import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose, { Document } from 'mongoose';

export type FlashCravingDocument = FlashCraving & Document;

export enum FlashCravingCategory {
  FOOD = 'food',
  NIGHTLIFE = 'nightlife',
  FITNESS = 'fitness',
  EVENTS = 'events',
  COFFEE = 'coffee',
  TRAVEL = 'travel',
  MOVIES = 'movies',
  CHILL = 'chill',
  COCKTAILS = 'cocktails',
  DINNER = 'dinner',
  CINEMA = 'cinema',
  SPONTANEOUS = 'spontaneous',
  OTHER = 'other',
}

export enum FlashCravingStatus {
  ACTIVE = 'active',
  EXPIRED = 'expired',
  FULFILLED = 'fulfilled',
  DELETED = 'deleted',
}

@Schema({ _id: false })
export class FlashCravingLocation {
  @Prop({ type: String, enum: ['Point'], default: 'Point' })
  type: string;

  @Prop({ type: [Number], default: [0, 0] })
  coordinates: number[]; // [longitude, latitude]
}

@Schema({ _id: true, timestamps: true })
export class FlashCravingResponse {
  @Prop({ type: mongoose.Types.ObjectId, ref: 'User', required: true })
  userId: mongoose.Types.ObjectId;

  @Prop({ type: String, default: 'I Crave This Too! 🔥' })
  message: string;

  @Prop({ type: Date, default: Date.now })
  createdAt: Date;
}

@Schema({ versionKey: false, timestamps: true })
export class FlashCraving {
  @Prop({ type: mongoose.Types.ObjectId, ref: 'User', required: true })
  userId: mongoose.Types.ObjectId;

  @Prop({ required: true, trim: true })
  cravingText: string;

  @Prop({ type: String, enum: FlashCravingCategory, default: FlashCravingCategory.FOOD })
  category: FlashCravingCategory;

  @Prop({ type: String, default: '' })
  locationName: string;

  @Prop({ type: FlashCravingLocation, default: () => ({ type: 'Point', coordinates: [0, 0] }) })
  location: FlashCravingLocation;

  @Prop({
    type: Date,
    default: () => new Date(Date.now() + 24 * 60 * 60 * 1000),
  })
  expiresAt: Date;

  @Prop({ type: String, enum: FlashCravingStatus, default: FlashCravingStatus.ACTIVE })
  status: FlashCravingStatus;

  @Prop({ type: [FlashCravingResponse], default: [] })
  responses: FlashCravingResponse[];

  @Prop({ type: Number, default: 0 })
  responseCount: number;
}

export const FlashCravingSchema = SchemaFactory.createForClass(FlashCraving);
FlashCravingSchema.index({ expiresAt: 1 });
FlashCravingSchema.index({ status: 1 });
FlashCravingSchema.index({ category: 1 });
FlashCravingSchema.index({ userId: 1 });
FlashCravingSchema.index({ location: '2dsphere' });

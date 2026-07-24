import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose, { Document } from 'mongoose';
import { NotificationType } from '../enums';

export type NotificationDocument = Notification & Document;

@Schema({ versionKey: false, timestamps: true })
export class Notification {
  @Prop({
    type: mongoose.Types.ObjectId,
    ref: 'User',
    required: true,
  })
  userId: mongoose.Types.ObjectId;

  @Prop({ type: String, required: true, trim: true })
  title: string;

  @Prop({ type: String, required: true, trim: true })
  content: string;

  @Prop({ type: Boolean, default: false })
  read: boolean;

  @Prop({ type: Object, default: {} })
  metadata: object; 

  @Prop({ type: String, default: null })
  entityId: string;

  @Prop({ type: String, enum: NotificationType, default: NotificationType.GENERAL })
  type: NotificationType;
}

export const NotificationSchema = SchemaFactory.createForClass(Notification);

// Performance indexes
NotificationSchema.index({ userId: 1, read: 1 }); // unread notifications per user
NotificationSchema.index({ userId: 1, createdAt: -1 }); // paginated notification list

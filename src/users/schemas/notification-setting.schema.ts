import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type NotificationSettingDocument = HydratedDocument<NotificationSetting>;

@Schema({ versionKey: false, timestamps: true })
export class NotificationSetting {
  @Prop({ required: true, unique: true, trim: true })
  name: string;

  @Prop({ required: true, trim: true })
  description: string;

  @Prop({ default: true })
  isActive: boolean;
}

export const NotificationSettingSchema = SchemaFactory.createForClass(NotificationSetting);
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type UserNotificationPreferenceDocument = HydratedDocument<UserNotificationPreference>;

@Schema({ versionKey: false, timestamps: true })
export class UserNotificationPreference {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'NotificationSetting', required: true })
  settingId: Types.ObjectId;

  @Prop({ default: true })
  isEnabled: boolean;
}

export const UserNotificationPreferenceSchema = SchemaFactory.createForClass(UserNotificationPreference);

UserNotificationPreferenceSchema.index({ userId: 1, settingId: 1 }, { unique: true });
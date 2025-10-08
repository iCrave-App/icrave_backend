import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type UserSettingsDocument = HydratedDocument<UserSettings>;

@Schema({ versionKey: false, timestamps: true })
export class UserSettings {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, unique: true })
  userId: Types.ObjectId;

  // Notification Settings
  @Prop({ type: Boolean, default: true })
  pushNotifications: boolean;

  @Prop({ type: Boolean, default: true })
  emailNotifications: boolean;

  @Prop({
    type: {
      newMatches: { type: Boolean, default: true },
      messages: { type: Boolean, default: true },
      messageLikes: { type: Boolean, default: true },
      theRoom: { type: Boolean, default: true },
      blindDate: { type: Boolean, default: true },
      newLikes: { type: Boolean, default: true },
      offersPromotions: { type: Boolean, default: false }
    },
    default: {}
  })
  pushNotificationTypes: {
    newMatches: boolean;
    messages: boolean;
    messageLikes: boolean;
    theRoom: boolean;
    blindDate: boolean;
    newLikes: boolean;
    offersPromotions: boolean;
  };

  @Prop({
    type: {
      newMatches: { type: Boolean, default: false },
      messages: { type: Boolean, default: false },
      theRoom: { type: Boolean, default: false },
      blindDate: { type: Boolean, default: false },
      offersPromotions: { type: Boolean, default: false }
    },
    default: {}
  })
  emailNotificationTypes: {
    newMatches: boolean;
    messages: boolean;
    theRoom: boolean;
    blindDate: boolean;
    offersPromotions: boolean;
  };

  // Privacy Settings
  @Prop({ type: Boolean, default: false })
  incognitoMode: boolean;

  @Prop({ type: Boolean, default: true })
  showOnline: boolean;

  @Prop({ type: Boolean, default: true })
  showDistance: boolean;

  @Prop({ type: Boolean, default: true })
  showAge: boolean;

  // Search Settings
  @Prop({ type: Number, min: 18, max: 100, default: 18 })
  minAge: number;

  @Prop({ type: Number, min: 18, max: 100, default: 35 })
  maxAge: number;

  @Prop({ type: Number, min: 1, max: 100, default: 25 })
  searchRadius: number;

  @Prop({ type: [String], enum: ['male', 'female', 'other'], default: ['male', 'female'] })
  interestedIn: string[];

  // App Settings
  @Prop({ type: String, enum: ['en', 'es', 'fr', 'de'], default: 'en' })
  language: string;

  @Prop({ type: String, enum: ['metric', 'imperial'], default: 'metric' })
  units: string;

  @Prop({ type: Boolean, default: true })
  autoPlayVideos: boolean;

  @Prop({ type: Boolean, default: true })
  soundEffects: boolean;
}

export const UserSettingsSchema = SchemaFactory.createForClass(UserSettings);
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { AccountStatus, AccountType } from '../enums';

export type UserDocument = HydratedDocument<User>;

@Schema({ versionKey: false, timestamps: true })
export class User {
  @Prop({ required: false })
  firstName: string;

  @Prop({ required: false })
  lastName: string;

  @Prop({ trim: true })
  googleId: string;

  @Prop({ select: false })
  password: string;

  @Prop({
    trim: true,
    lowercase: true,
    sparse: true,
    match: [/\S+@\S+\.\S+/, 'is invalid'],
  })
  email: string;

  @Prop({ default: false })
  isEmailVerified: boolean;

  @Prop({ default: false })
  isPhoneVerified: boolean;

  @Prop({ type: String, enum: AccountType, default: AccountType.USER })
  accountType: AccountType;

  @Prop({ type: String, enum: AccountStatus, default: AccountStatus.ACTIVE })
  accountStatus: AccountStatus;

  @Prop({ type: String, select: false })
  refreshToken?: string;

  @Prop({ type: String, trim: true })
  profilePic?: string;

  @Prop({ type: String, trim: true })
  phoneNumber: string;

  @Prop({ type: String, trim: true })
  countryCode: string;

  @Prop({ type: String, trim: true })
  partPhoneNumber: string;

  @Prop({ type: String, trim: true })
  gender?: string;

  @Prop({ type: Date })
  dob?: Date;

  @Prop({ type: Date })
  lastLoginAt?: Date;

  @Prop({ type: String, trim: true })
  pushToken?: string;
  
  @Prop({ type: String, trim: true })
  agoraUsername?: string;

  @Prop({ type: Boolean, default: false })
  hasCompletedProfile: boolean;

  @Prop({ type: Boolean, default: false })
  deleted: boolean;

  @Prop({ type: Number })
  preferredDistance?: number;

  @Prop({ type: String, trim: true })
  objective?: string;

}

export const UserSchema = SchemaFactory.createForClass(User);

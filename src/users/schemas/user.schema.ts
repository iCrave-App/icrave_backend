import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { AccountStatus, AccountType } from '../enums';

export type UserDocument = HydratedDocument<User>;

@Schema({ versionKey: false, timestamps: true })
export class User {
  @Prop({ required: true })
  firstName: string;

  @Prop({ required: true })
  lastName: string;

  @Prop({ trim: true })
  googleId: string;

  @Prop({ select: false })
  password: string;

  @Prop({
    required: true,
    trim: true,
    lowercase: true,
    index: true,
    sparse: true,
    match: [/\S+@\S+\.\S+/, 'is invalid'],
  })
  email: string;

  @Prop({ default: false })
  isEmailVerified: boolean;

  @Prop({ type: String, enum: AccountType, default: AccountType.USER })
  accountType: AccountType;

  @Prop({ type: String, enum: AccountStatus, default: AccountStatus.ACTIVE })
  accountStatus: AccountStatus;

  @Prop({ type: String, select: false })
  refreshToken?: string;

  @Prop({ type: String, trim: true })
  profilePic?: string;

  @Prop({ type: String, trim: true })
  phoneNumber?: string;

  @Prop({ type: String, trim: true, default: "NG" })
  country: string;

  @Prop({ type: String, trim: true })
  gender?: string;

  @Prop({ type: Date })
  dob?: Date;

  @Prop({ type: Date })
  lastLoginAt?: Date;

  @Prop({ type: String, trim: true })
  pushToken?: string;

  @Prop({ type: Boolean, default: false })
  hasCompletedProfile: boolean;

  @Prop({ type: Boolean, default: false })
  deleted: boolean;
}

export const UserSchema = SchemaFactory.createForClass(User);

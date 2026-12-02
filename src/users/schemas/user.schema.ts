import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { AccountStatus, AccountType, Gender } from '../enums';
import { IUserPicture, IOnboardingResponses, IUserMatchScore, IOnboardingResponseModel } from '../interfaces';

export type UserDocument = HydratedDocument<User>;

@Schema({ versionKey: false, timestamps: true })
export class User {
  @Prop({ required: false })
  firstName: string;

  @Prop({ required: false })
  lastName: string;

  @Prop({ required: false, default: null })
  bio?: string;

  @Prop({ trim: true })
  googleId: string;

  @Prop({ trim: true, sparse: true, index: true })
  appleId?: string;

  @Prop({ type: String, trim: true, default: null })
  stripeCustomerId?: string;

  @Prop({ type: Boolean, default: false })
  isSubscribed?: boolean;

  @Prop({ type: String, enum: ['free', 'gold', 'vip'], default: 'free' })
  subscriptionTier?: string;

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

  @Prop({ default: true })
  isPhoneVerified: boolean;

  @Prop({ default: false })
  isVerified: boolean;

  @Prop({ type: String, default: null })
  verificationSelfie?: string;

  @Prop({ type: String, enum: ['none', 'pending', 'approved', 'rejected'], default: 'none' })
  verificationStatus: string;

  @Prop({ type: Number, default: 0 })
  verificationRejectionCount: number;

  @Prop({ type: String, default: null })
  voiceBioUrl?: string;

  @Prop({ type: Number, default: 0 })
  voiceBioDuration?: number;

  @Prop({ type: String, enum: AccountType, default: AccountType.USER })
  accountType: AccountType;

  @Prop({ type: String, enum: AccountStatus, default: AccountStatus.ACTIVE })
  accountStatus: AccountStatus;

  @Prop({ type: String, select: false })
  refreshToken?: string;

  @Prop({ type: Array })
  pictures: IUserPicture[];

  @Prop({ type: String, trim: true })
  phoneNumber: string;

  @Prop({ type: String, trim: true })
  countryCode: string;

  @Prop({ type: String, trim: true })
  partPhoneNumber: string;

  @Prop({ 
    type: String, 
    trim: true,  
    lowercase: true,
    index: true, 
    enum: Gender 
  })
  gender?: string;

  @Prop({ type: Date, index: true  })
  dob?: Date;

  @Prop({ type: Date })
  lastLoginAt?: Date;

  @Prop({ 
    type: Date,
    default: Date.now,
    index: true // For activity-based matching
  })
  lastActive: Date;

  @Prop({
    type: {
      type: String,
      enum: ['Point'],
      required: false
    },
    coordinates: {
      type: [Number],
      required: false
    },
  })
  location: {
    type: "Point";
    coordinates: [number, number];
  };

  @Prop({ type: String, trim: true, default: null })
  address?: string;

  @Prop({ type: String, trim: true })
  pushToken?: string;
  
  @Prop({ type: String, trim: true, default: null })
  agoraUsername?: string;

  @Prop({ type: Boolean, default: false })
  hasCompletedProfile: boolean;

  @Prop({ type: Boolean, default: false })
  deleted: boolean;

  @Prop({ type: Number, min: 1 })
  preferredDistance?: number;

  @Prop({ type: String, trim: true })
  objective?: string;

  @Prop({ 
    type: [{ type: Types.ObjectId, ref: 'Interest' }],
    default: [],
    index: true
  })
  interests: Types.ObjectId[];

  @Prop({ 
    type: [{ type: Types.ObjectId, ref: 'PhysicalAppearance' }],
    default: [],
    index: true
  })
  physicalAppearance: Types.ObjectId[];

  @Prop({
    type: [{
      question: { type: Types.ObjectId, ref: 'OnboardingQuestion' },
      answer: String,
      category: String // Denormalized for faster querying
    }],
    default: []
  })
  onboardingResponses: IOnboardingResponseModel[];

  @Prop({
    type: [{
      userId: { type: Types.ObjectId, ref: 'User' },
      score: Number,
      timestamp: Date
    }],
    select: false // Don't include in regular queries
  })
  matchScores?: IUserMatchScore[];

  @Prop({ type: Number, default: 200 })
  coins: number;

  @Prop({ type: Number, default: 0 })
  receivedGiftsCount: number;
}

export const UserSchema = SchemaFactory.createForClass(User);

// Compound indexes for efficient querying
UserSchema.index({ gender: 1, hasCompletedProfile: 1, lastActive: -1 });
UserSchema.index({ location: '2dsphere' }); // Geospatial index for location-based matching
UserSchema.index({ 'matchScores.score': -1 });

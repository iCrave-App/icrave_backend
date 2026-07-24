import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';
import { BlindDateStatus, AgePreferenceType, BlindDateVenueType, DateType } from '../enums';
import { BlindDateMatch} from './blind-date-match.schema'

export type BlindDateRequestDocument = HydratedDocument<BlindDateRequest>;

@Schema({
  _id: false,
  versionKey: false,
})
export class BlindDatePreferences {
  @Prop({ type: String, enum: AgePreferenceType })
  agePreferenceType?: string;
  
  @Prop({ type: Number, min: 18, max: 99 })
  minAge?: number;
  
  @Prop({ type: Number, min: 18, max: 99 })
  maxAge?: number;
  
  @Prop({ type: Number, min: 1, max: 500 })
  maxDistance?: number;
  
  @Prop({ type: String })
  gender?: string;
  
  @Prop({ type: [{ type: MongooseSchema.Types.ObjectId, ref: "Interest" }] })
  interests?: Types.ObjectId[];
  
  @Prop({ type: [String] })
  personalityTraits?: string[];
  
  @Prop({ type: [{ type: MongooseSchema.Types.ObjectId, ref: "PhysicalAppearance" }] })
  physicalAppearances?: Types.ObjectId[];
  
  @Prop({ type: String, required: true })
  dateType: string;
  
  @Prop({ type: [String], enum: DateType })
  venueType: string[];
  
  @Prop({ type: [Date] })
  proposedDates?: Date[];
}

@Schema({
  _id: false,
  versionKey: false,
})
class BlindDateVenue {
  @Prop({ type: String, enum: BlindDateVenueType, required: true })
  type: string;
  
  @Prop({ type: String, required: true })
  name: string;
  
  @Prop({ type: String })
  address?: string;
  
  @Prop({ type: Object })
  location?: {
    type: string;
    coordinates: number[];
  };
}

@Schema({
  timestamps: true,
  versionKey: false
})
export class BlindDateRequest {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  requesterId: Types.ObjectId;
  
  @Prop({ type: BlindDatePreferences, required: true })
  preferences: BlindDatePreferences;
  
  @Prop({ type: String, enum: BlindDateStatus, default: BlindDateStatus.PENDING })
  status: BlindDateStatus;
  
  @Prop({ type: String })
  transactionRef: string;
  
  @Prop({ type: [BlindDateMatch], default: [] })
  suggestedMatches?: BlindDateMatch[];

  @Prop({ type: [Types.ObjectId], ref: 'User' })
  rejectedMatches: Types.ObjectId[];
  
  @Prop({ type: Date })
  matchesSuggestedAt?: Date;
  
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', default: null })
  selectedMatchId?: Types.ObjectId;
  
  @Prop({ type: Number })
  selectedMatchScore?: number;
  
  @Prop({ type: Date })
  matchSelectedAt?: Date;
  
  @Prop({ type: Boolean })
  isMatchAccepted?: boolean;
  
  @Prop({ type: Date })
  matchRespondedAt?: Date;
  
  @Prop({ type: Date })
  proposedDate?: Date;
  
  @Prop({ type: Date })
  confirmedDate?: Date;
  
  @Prop({ type: BlindDateVenue })
  venue?: BlindDateVenue;
  
  @Prop({ type: Date })
  dateDetailsConfirmedAt?: Date;
  
  @Prop({ type: String })
  requesterFeedback?: string;
  
  @Prop({ type: Number, min: 1, max: 5 })
  requesterRating?: number;
  
  @Prop({ type: String })
  matchFeedback?: string;
  
  @Prop({ type: Number, min: 1, max: 5 })
  matchRating?: number;
  
  @Prop({ type: Date })
  completedAt?: Date;
  
  @Prop({ type: Boolean, default: false })
  processingStarted?: boolean;
  
  @Prop({ type: String })
  adminNote?: string;
}

export const BlindDateRequestSchema = SchemaFactory.createForClass(BlindDateRequest);

// Create indexes for efficient querying
BlindDateRequestSchema.index({ requesterId: 1, status: 1 }); // fixed: was userId (non-existent field)
BlindDateRequestSchema.index({ requesterId: 1, createdAt: -1 }); // pagination by requester
BlindDateRequestSchema.index({ selectedMatchId: 1, status: 1 });
BlindDateRequestSchema.index({ status: 1, processingStarted: 1, createdAt: 1 });
BlindDateRequestSchema.index({ status: 1, confirmedDate: 1 });


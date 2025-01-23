import { Prop, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type UserMatchDocument = HydratedDocument<UserMatch>;

export class UserMatch {
  @Prop({ type: Types.ObjectId, ref: 'User' })
  userId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  matchUserId: Types.ObjectId;

  @Prop({ type: Number, index: true })
  matchScore: number;

  @Prop({ type: Number })
  interestOverlap: number;

  @Prop({ type: Number })
  questionCompatibility: number;

  @Prop({ type: Date, default: Date.now })
  lastCalculated: Date;
}

export const UserMatchSchema = SchemaFactory.createForClass(UserMatch);
UserMatchSchema.index({ userId: 1, matchScore: -1 });
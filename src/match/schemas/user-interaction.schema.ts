import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { InteractionType } from '../enums';

export type UserInteractionDocument = HydratedDocument<UserInteraction>;

@Schema({
  versionKey: false,
  timestamps: true
})
export class UserInteraction {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  fromUserId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  toUserId: Types.ObjectId;

  @Prop({ 
    type: String, 
    enum: InteractionType,
    required: true,
    index: true 
  })
  interactionType: string;

  @Prop({ default: false })
  isMatch: boolean;

  @Prop({ type: Date })
  matchedAt: Date;

  @Prop({ default: false })
  isBlindDateMatch: boolean;

  @Prop({ type: Types.ObjectId, ref: 'BlindDateRequest' })
  blindDateId?: Types.ObjectId;
}

export const UserInteractionSchema = SchemaFactory.createForClass(UserInteraction);
UserInteractionSchema.index({ fromUserId: 1, toUserId: 1 }, { unique: true });
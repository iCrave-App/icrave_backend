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

  @Prop({ type: String, maxlength: 280, default: null })
  comment?: string;
}

export const UserInteractionSchema = SchemaFactory.createForClass(UserInteraction);
UserInteractionSchema.index({ fromUserId: 1, toUserId: 1 }, { unique: true });

// Additional performance indexes
UserInteractionSchema.index({ toUserId: 1, isMatch: 1 }); // who matched with me
UserInteractionSchema.index({ toUserId: 1, interactionType: 1 }); // who liked me
UserInteractionSchema.index({ fromUserId: 1, createdAt: -1 }); // my recent interactions
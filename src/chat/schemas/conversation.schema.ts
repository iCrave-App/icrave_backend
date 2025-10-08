import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose, { Document } from 'mongoose';

export type ConversationDocument = Conversation & Document;

@Schema({ versionKey: false, timestamps: true })
export class Conversation {
  @Prop({  type: mongoose.Types.ObjectId, ref: 'Message' })
  latestMessage?: mongoose.Types.ObjectId;

  @Prop({ required: true, type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }] })
  users: mongoose.Types.ObjectId[]

  @Prop({ default: false })
  isBlindDate: boolean;

  @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'BlindDateRequest' })
  blindDateId?: mongoose.Types.ObjectId;
}

export const ConversationSchema = SchemaFactory.createForClass(Conversation);

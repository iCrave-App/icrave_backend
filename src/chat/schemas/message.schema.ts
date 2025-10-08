import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose, { Document } from 'mongoose';
import { ChatActionType } from '../enums';

export type MessageDocument = Message & Document;

@Schema({ versionKey: false, timestamps: true })
export class Message {
  @Prop({
    type: mongoose.Types.ObjectId, 
    ref: 'User',
    required: true,
  })
  sender: mongoose.Types.ObjectId;

  @Prop({
    type: mongoose.Types.ObjectId, 
    ref: 'User',
    required: true,
  })
  receiver: mongoose.Types.ObjectId;

  @Prop({ trim: true })
  header?: string;

  @Prop({ trim: true })
  message?: string;

  @Prop()
  imageUrl?: string; 

  @Prop({ type: String, enum: ChatActionType, default: ChatActionType.NORMAL_MESSAGE })
  actionType: ChatActionType;

  @Prop({ type: Object })
  metadata?: object; 

  @Prop({
    type: mongoose.Types.ObjectId, 
    ref: 'Conversation',
    required: true,
  })
  conversation: mongoose.Types.ObjectId;
  
  @Prop({ type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }] })
  readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }]

  @Prop({ default: false })
  isSystemMessage: boolean;

  @Prop({ type: String })
  messageType?: string;
}

export const MessageSchema = SchemaFactory.createForClass(Message);

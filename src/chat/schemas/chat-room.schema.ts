import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose, { Document } from 'mongoose';
import { ChatRoomType } from '../enums';

export type ChatRoomDocument = ChatRoom & Document;

@Schema({ versionKey: false, timestamps: true })
export class ChatRoom {
  @Prop({ trim: true, required: true })
  roomName: string;

  @Prop({ trim: true, required: true })
  groupId: string;

  @Prop({ trim: true })
  avatar: string;

  @Prop({ trim: true })
  description?: string;

  @Prop({ type: String, enum: ChatRoomType, default: ChatRoomType.FREE })
  roomType: ChatRoomType;

  @Prop({  type: mongoose.Types.ObjectId, ref: 'User', required: true })
  createdBy: mongoose.Types.ObjectId;

  @Prop({  type: mongoose.Types.ObjectId, ref: 'ChatRoomCategory', required: true })
  category: mongoose.Types.ObjectId;

  @Prop({ type: Number, default: 0 })
  memberCount: number;

  @Prop({ type: Boolean, default: true })
  isActive: boolean;

  @Prop({ type: String, default: 'Sunset' })
  vibeTheme: string;
}

export const ChatRoomSchema = SchemaFactory.createForClass(ChatRoom);
ChatRoomSchema.index({ roomName: 'text', description: 'text'});



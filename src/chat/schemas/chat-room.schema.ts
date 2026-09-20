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

  @Prop({ type: Boolean, default: false })
  isLiveStageActive: boolean;

  @Prop({ type: String, default: '' })
  liveStageTitle: string;

  @Prop({ type: String, default: '' })
  liveStageChannelName: string;

  @Prop({ type: mongoose.Types.ObjectId, ref: 'User' })
  liveStageHost?: mongoose.Types.ObjectId;

  @Prop({
    type: [
      {
        userId: { type: mongoose.Types.ObjectId, ref: 'User' },
        role: { type: String, enum: ['host', 'speaker'], default: 'speaker' },
        joinedAt: { type: Date, default: Date.now },
        isMuted: { type: Boolean, default: false },
      },
    ],
    default: [],
  })
  liveStageSpeakers: {
    userId: mongoose.Types.ObjectId;
    role: string;
    joinedAt: Date;
    isMuted: boolean;
  }[];

  @Prop({ type: Number, default: 0 })
  liveStageListenersCount: number;

  @Prop({
    type: [
      {
        userId: { type: mongoose.Types.ObjectId, ref: 'User' },
        requestedAt: { type: Date, default: Date.now },
      },
    ],
    default: [],
  })
  liveStageHandRaises: {
    userId: mongoose.Types.ObjectId;
    requestedAt: Date;
  }[];

  @Prop({ type: Date })
  liveStageStartedAt?: Date;
}

export const ChatRoomSchema = SchemaFactory.createForClass(ChatRoom);
ChatRoomSchema.index({ roomName: 'text', description: 'text'});



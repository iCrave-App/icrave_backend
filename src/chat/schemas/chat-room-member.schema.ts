import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose, { Document } from 'mongoose';
import { ChatRoomMemberRole } from '../enums';

export type ChatRoomMemberDocument = ChatRoomMember & Document;

@Schema({ versionKey: false, timestamps: true })
export class ChatRoomMember {
  @Prop({ type: mongoose.Types.ObjectId, ref: 'ChatRoom', required: true })
  chatRoomId: mongoose.Types.ObjectId;

  @Prop({ type: mongoose.Types.ObjectId, ref: 'User', required: true })
  userId: mongoose.Types.ObjectId;

  @Prop({ type: String, enum: ChatRoomMemberRole, default: ChatRoomMemberRole.MEMBER })
  role: string;

  @Prop({ type: Boolean, default: false })
  isMuted: boolean;

  @Prop({ type: Boolean, default: false })
  isBlocked: boolean;

  @Prop({ type: Date, default: null })
  lastReadAt: Date;

  @Prop({ type: Boolean, default: true })
  isActive: boolean;

  @Prop({ type: Date })
  joinedAt: Date;

  @Prop({ type: Date })
  leftAt: Date;
}

export const ChatRoomMemberSchema = SchemaFactory.createForClass(ChatRoomMember);

// Create compound index to ensure unique membership and optimize queries
ChatRoomMemberSchema.index({ chatRoomId: 1, userId: 1 }, { unique: true });
// Index to optimize finding members of a specific chat room
ChatRoomMemberSchema.index({ chatRoomId: 1, isActive: 1 });
// Index to find all chat rooms for a specific user
ChatRoomMemberSchema.index({ userId: 1, isActive: 1 });

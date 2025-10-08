import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type ChatRoomDocument = ChatRoom & Document;

@Schema({ timestamps: true })
export class ChatRoom {
  @Prop({ required: true, unique: true })
  agoraRoomId: string;

  @Prop({ required: true })
  name: string;

  @Prop({ required: true })
  description: string;

  @Prop()
  category: string;

  @Prop({ default: false })
  isPrivate: boolean;

  @Prop({ default: 100 })
  maxMembers: number;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  createdBy: Types.ObjectId;

  @Prop({ type: [{ type: Types.ObjectId, ref: 'User' }], default: [] })
  members: Types.ObjectId[];

  @Prop({ default: 0 })
  memberCount: number;

  @Prop({ default: true })
  isActive: boolean;

  @Prop()
  lastActivity: Date;

  @Prop({ type: Object })
  metadata: Record<string, any>;
}

export const ChatRoomSchema = SchemaFactory.createForClass(ChatRoom);
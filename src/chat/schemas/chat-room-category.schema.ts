import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose, { HydratedDocument } from 'mongoose';

export type ChatRoomCategoryDocument = HydratedDocument<ChatRoomCategory>;

@Schema({
  versionKey: false,
  timestamps: true,
})
export class ChatRoomCategory {
  @Prop({ 
    required: true, 
    unique: true, 
    trim: true,
    index: true 
  })
  name: string;

  @Prop({ trim: true })
  description?: string;

  @Prop({ 
    required: true,
    default: true,
    index: true 
  })
  isActive?: boolean;

  @Prop({  type: mongoose.Types.ObjectId, ref: 'User', required: true })
  createdBy: mongoose.Types.ObjectId;
}

export const ChatRoomCategorySchema = SchemaFactory.createForClass(ChatRoomCategory);
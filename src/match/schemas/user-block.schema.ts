import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type UserBlockDocument = HydratedDocument<UserBlock>;

@Schema({
  versionKey: false,
  timestamps: true
})
export class UserBlock {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  blockedBy: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  blockedUser: Types.ObjectId;

  @Prop({ type: String, default: '' })
  reason: string;
}

export const UserBlockSchema = SchemaFactory.createForClass(UserBlock);
UserBlockSchema.index({ blockedBy: 1, blockedUser: 1 }, { unique: true });
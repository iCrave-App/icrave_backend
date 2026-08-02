import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type SpeedDateSessionDocument = HydratedDocument<SpeedDateSession>;

@Schema({
  timestamps: true,
  versionKey: false,
})
export class SpeedDateSession {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userA: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userB: Types.ObjectId;

  @Prop({ type: String, required: true })
  channelId: string;

  @Prop({ type: Boolean, default: false })
  userARevealed: boolean;

  @Prop({ type: Boolean, default: false })
  userBRevealed: boolean;

  @Prop({ type: Boolean, default: false })
  isCompleted: boolean;
}

export const SpeedDateSessionSchema = SchemaFactory.createForClass(SpeedDateSession);

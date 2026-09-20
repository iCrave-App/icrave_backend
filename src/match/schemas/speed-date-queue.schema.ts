import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type SpeedDateQueueDocument = HydratedDocument<SpeedDateQueue>;

@Schema({
  timestamps: true,
  versionKey: false,
})
export class SpeedDateQueue {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, unique: true, index: true })
  userId: Types.ObjectId;

  @Prop({ type: String, required: true })
  gender: string;

  @Prop({ type: String, required: true })
  lookingFor: string;
}

export const SpeedDateQueueSchema = SchemaFactory.createForClass(SpeedDateQueue);

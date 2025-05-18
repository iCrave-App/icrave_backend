import { Prop, Schema } from '@nestjs/mongoose';
import { Schema as MongooseSchema, Types } from 'mongoose';
import { MatchStatus } from '../enums';


@Schema({
  _id: false,
  versionKey: false,
})
export class BlindDateMatch {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;
  
  @Prop({ type: Number, required: true, min: 0, max: 100 })
  score: number;
  
  @Prop({ type: String, default: MatchStatus.PENDING, enum: MatchStatus })
  status: string;

  @Prop({ type: Boolean, default: false })
  viewed?: boolean;
}
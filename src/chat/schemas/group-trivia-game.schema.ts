import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type GroupTriviaGameDocument = HydratedDocument<GroupTriviaGame>;

@Schema({
  _id: false,
})
class TriviaAnswer {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ type: String, required: true })
  username: string;

  @Prop({ type: Number, required: true })
  answerIndex: number;

  @Prop({ type: Boolean, required: true })
  isCorrect: boolean;
}

@Schema({
  timestamps: true,
  versionKey: false,
})
export class GroupTriviaGame {
  @Prop({ type: Types.ObjectId, ref: 'ChatRoom', required: true, unique: true, index: true })
  roomId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'TriviaQuestion', required: true })
  questionId: Types.ObjectId;

  @Prop({ type: String, required: true })
  questionText: string;

  @Prop({ type: [String], required: true })
  options: string[];

  @Prop({ type: Date, required: true })
  expiresAt: Date;

  @Prop({ type: [TriviaAnswer], default: [] })
  answers: TriviaAnswer[];
}

export const GroupTriviaGameSchema = SchemaFactory.createForClass(GroupTriviaGame);

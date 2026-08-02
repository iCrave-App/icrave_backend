import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type TriviaQuestionDocument = HydratedDocument<TriviaQuestion>;

@Schema({
  timestamps: true,
  versionKey: false,
})
export class TriviaQuestion {
  @Prop({ type: String, required: true })
  question: string;

  @Prop({ type: [String], required: true })
  options: string[];

  @Prop({ type: Number, required: true })
  correctAnswerIndex: number;

  @Prop({ type: String, required: true })
  category: string;
}

export const TriviaQuestionSchema = SchemaFactory.createForClass(TriviaQuestion);

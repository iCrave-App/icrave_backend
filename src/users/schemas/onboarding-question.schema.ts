import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { OnboardingQuestionCategory } from '../enums';

export type OnboardingQuestionDocument = HydratedDocument<OnboardingQuestion>;

@Schema({
  versionKey: false,
  timestamps: true
})
export class OnboardingQuestion {
  @Prop({ required: true, unique: true })
  question: string;

  @Prop({ required: true, type: [String] })
  options: string[];

  @Prop({ 
    required: true,
    enum: OnboardingQuestionCategory,
    index: true
  })
  category: string;

  @Prop({ 
    type: Number,
    default: 1,
    min: 1,
    max: 10
  })
  weightage?: number; // Importance in matching algorithm

  @Prop({ default: false })
  isMandatory?: boolean;

  @Prop({ default: true })
  isActive?: boolean;
}

export const OnboardingQuestionSchema = SchemaFactory.createForClass(OnboardingQuestion);
OnboardingQuestionSchema.index({ category: 1, isActive: 1 });
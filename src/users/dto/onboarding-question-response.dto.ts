import { IsEnum, IsMongoId, IsNotEmpty, IsOptional, IsString } from "class-validator";
import { Types } from "mongoose";
import { OnboardingQuestionCategory } from "../enums";

export class OnboardingResponseDto {
  @IsMongoId()
  @IsNotEmpty()
  questionId: Types.ObjectId;

  @IsString()
  @IsNotEmpty()
  answer: string;
}

export class GetOnboardingQuestionDto {
  @IsOptional()
  @IsString()
  @IsEnum(OnboardingQuestionCategory)
  category: string;
}
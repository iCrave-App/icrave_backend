import { Types } from "mongoose";

export interface IOnboardingResponses {
  questionId: Types.ObjectId;
  answer: string;
  category: string;
}
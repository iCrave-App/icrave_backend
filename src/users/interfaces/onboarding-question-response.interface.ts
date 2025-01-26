import { Types } from "mongoose";

export interface IOnboardingResponses {
  questionId: Types.ObjectId;
  answer: string;
  category: string;
}

export interface IOnboardingResponseModel {
  _id: Types.ObjectId;
  answer: string;
  category: string;
}
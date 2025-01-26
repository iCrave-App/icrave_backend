import { Types } from "mongoose";

export interface IUserMatchScore {
  userId: Types.ObjectId;
  score: number;
  timestamp: Date;
}

export interface IUserUpdateMatchStatEvent {
  userId: string;
  targetUserId?: string;
}
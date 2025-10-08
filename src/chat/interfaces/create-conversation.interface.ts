import mongoose from "mongoose";
import { ConversationDocument } from "../schemas";

export interface ICreateConversation {
  senderId: string;
  receiverId: string;
  isBlindDate?: boolean;
  blindDateId?: string;
}

export interface IConversationResult {
  conversation: Partial<ConversationDocument>;
}
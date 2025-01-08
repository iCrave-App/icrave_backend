import { ChatActionType } from "../enums";

export interface IChatSystemMessage {
  message: string;
  taskId?: string;
  actionType: ChatActionType;
  metadata?: object;
  senderId: string;
  receiverId: string;
}
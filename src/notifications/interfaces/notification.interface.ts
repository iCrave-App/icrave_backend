import { NotificationType } from "../enums";

export interface INotification {
  userId: string;
  title: string;
  content: string;
  type?: NotificationType;
  metadata?: object;
  entityId?: string;
}
export interface ISendPushNotification {
  pushToken?: string;
  pushTokens?: string[];
  title: string;
  message: string;
  data: object;
}
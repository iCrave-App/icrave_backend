
import { Injectable, Logger } from '@nestjs/common';
import { OneSignalService } from 'onesignal-api-client-nest';
import { NotificationByDeviceBuilder } from 'onesignal-api-client-core';
import { INotification, ISendPushNotification } from './interfaces';
import { NotificationRepository } from './repositories';
import { convertToObjectId } from 'src/common/helpers/helpers';
import { GetNotificationsDto } from './dto';
import { SendPushNotificationDto, BulkPushNotificationDto } from './dto/send-push-notification.dto';
import { IUserVerifiedEvent } from 'src/auth/events/user-verified.event';
import { IPhoneVerificationPayload } from 'src/auth/interfaces/phone-verification-payload';

@Injectable()
export class NotificationsService {
  protected readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly oneSignalService: OneSignalService,
    private readonly notificationRepository: NotificationRepository,
  ) {}

  async createNotification(payload: INotification) {
    const notification = await this.notificationRepository.create({ 
      ...payload, userId: convertToObjectId(payload.userId) });
    return notification;
  }

  async sendPhoneVerificationCode(payload: IPhoneVerificationPayload) {
    try {
      // TODO: Send SMS
      console.log(payload);
    } catch (error) {
      this.logger.error(error);
    }
  }

  async sendWelcomeNotification(payload: IUserVerifiedEvent) {
    try {
      const notification: INotification = {
        title: "Welcome to ICrave!",
        content: `Hello ${payload.name}! We’re thrilled to have you on board.`,
        userId: payload.userId
       };
       await this.createNotification(notification);
    } catch (error) {
      this.logger.error(error);
    }
  }

  async getNotifications(userId: string, payload: GetNotificationsDto) {
    const notifications = await this.notificationRepository.getNotifications(payload, userId);
    return notifications;
  }

  async getUnreadNotificationsCount(userId: string) {
    const count = await this.notificationRepository.getUnreadNotificationsCount(userId);
    return { count };
  }

  async markNotificationAsRead(notificationId: string, userId: string) {
    await this.notificationRepository.updateOne(
      { _id: convertToObjectId(notificationId), userId: convertToObjectId(userId) }, { read: true });
  }

  async markAllNotificationAsRead(userId: string) {
    await this.notificationRepository.updateMany(
      { userId: convertToObjectId(userId) }, { read: true });
  }

  async sendPushNotification(payload: ISendPushNotification) {
    try {
      this.logger.log(payload);
      if(!payload?.pushToken) return
      const { title, message, pushToken, data = {} } = payload;
      const input = new NotificationByDeviceBuilder()
          .setIncludePlayerIds([pushToken])
          .notification()
          .setContents({ en: message })
          .setHeadings({ en: `${title}` })
          .setAttachments({ data })
          .build();
        
      await this.oneSignalService.createNotification(input);
    } catch (error) {
      this.logger.error(error);
    }
  }

  async sendPushNotificationToUser(userId: string, payload: SendPushNotificationDto) {
    try {
      // Get user's push token and settings
      const user = await this.getUserPushToken(userId);
      if (!user?.pushToken) return;

      // Check if user has enabled this notification type
      const settings = await this.getUserNotificationSettings(userId);
      if (!this.shouldSendNotification(settings, payload.notificationType)) return;

      const pushPayload: ISendPushNotification = {
        title: payload.title,
        message: payload.message,
        pushToken: user.pushToken,
        data: payload.data
      };

      await this.sendPushNotification(pushPayload);
      
      // Create in-app notification
      await this.createNotification({
        userId,
        title: payload.title,
        content: payload.message
      });
    } catch (error) {
      this.logger.error(error);
    }
  }

  async sendBulkPushNotification(payload: BulkPushNotificationDto) {
    try {
      const users = await this.getUsersPushTokens(payload.userIds);
      const validTokens = users
        .filter(user => user.pushToken && this.shouldSendNotificationToUser(user, payload.notificationType))
        .map(user => user.pushToken);

      if (validTokens.length === 0) return;

      const pushPayload: ISendPushNotification = {
        title: payload.title,
        message: payload.message,
        pushTokens: validTokens,
        data: payload.data
      };

      await this.sendMultiplePushNotification(pushPayload);
      
      // Create in-app notifications for all users
      const notifications = payload.userIds.map(userId => ({
        userId,
        title: payload.title,
        content: payload.message
      }));
      
      await Promise.all(notifications.map(notif => this.createNotification(notif)));
    } catch (error) {
      this.logger.error(error);
    }
  }

  private async getUserPushToken(userId: string) {
    // This would typically come from your user service
    // For now, returning a mock structure
    return { pushToken: 'mock-token' };
  }

  private async getUsersPushTokens(userIds: string[]) {
    // This would typically come from your user service
    return userIds.map(id => ({ id, pushToken: 'mock-token' }));
  }

  private async getUserNotificationSettings(userId: string) {
    // This would integrate with your settings service
    return { pushNotifications: true };
  }

  private shouldSendNotification(settings: any, notificationType?: string): boolean {
    if (!settings?.pushNotifications) return false;
    if (!notificationType) return true;
    
    // Check specific notification type preferences
    return settings.pushNotificationTypes?.[notificationType] ?? true;
  }

  private shouldSendNotificationToUser(user: any, notificationType?: string): boolean {
    // Add user-specific notification logic here
    return true;
  }

  async sendMultiplePushNotification(payload: ISendPushNotification) {
    try {
      if(!payload?.pushTokens || payload.pushTokens.length == 0) return

      this.logger.log(payload);
      const { title, message, pushTokens, data = {} } = payload;
  
      // Define the batch size as 2,000
      const batchSize = 2000;
      
      // Split the player IDs into batches of 2,000
      const tokenBatches = this.chunkArray(pushTokens, batchSize);
  
      // Prepare the notifications for each batch and send them
      const sendPromises = tokenBatches.map(async (tokens) => {
        const input = new NotificationByDeviceBuilder()
          .setIncludePlayerIds(tokens)
          .notification()
          .setContents({ en: message })
          .setHeadings({ en: `${title}` })
          .setAttachments({ data })
          .build();
  
        // Send the notification for the current batch
        return this.oneSignalService.createNotification(input);
      });
  
      // Wait for all the notifications to be sent
      await Promise.all(sendPromises);
      this.logger.log(`Push notifications sent successfully to ${pushTokens.length} recipients.`);
    } catch (error) {
      this.logger.error(error);
    }
  }

  private chunkArray<T>(array: T[], size: number): T[][] {
    const result: T[][] = [];
    for (let i = 0; i < array.length; i += size) {
      result.push(array.slice(i, i + size));
    }
    return result;
  }
}

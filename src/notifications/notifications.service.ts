
import { Injectable, Logger } from '@nestjs/common';
import { OneSignalService } from 'onesignal-api-client-nest';
import { NotificationByDeviceBuilder } from 'onesignal-api-client-core';
import { INotification, ISendPushNotification } from './interfaces';
import { NotificationRepository } from './repositories';
import { convertToObjectId } from 'src/common/helpers/helpers';
import { GetNotificationsDto } from './dto';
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

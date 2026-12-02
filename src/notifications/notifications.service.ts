
import { Injectable, Logger } from '@nestjs/common';
import { OneSignalService } from 'onesignal-api-client-nest';
import { NotificationByDeviceBuilder } from 'onesignal-api-client-core';
import { INotification, ISendPushNotification } from './interfaces';
import { NotificationRepository } from './repositories';
import { convertToObjectId } from 'src/common/helpers/helpers';
import { GetNotificationsDto } from './dto';
import { IUserVerifiedEvent } from 'src/auth/events/user-verified.event';
import { IPhoneVerificationPayload } from 'src/auth/interfaces/phone-verification-payload';
import { NotificationHelper } from './notification.helper';
import { TwilioService } from './twilio.service';

@Injectable()
export class NotificationsService {
  protected readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly oneSignalService: OneSignalService,
    private readonly notificationRepository: NotificationRepository,
    private readonly notificationHelper: NotificationHelper,
    private readonly twilioService: TwilioService,
  ) {}

  async createNotification(payload: INotification) {
    const notification = await this.notificationRepository.create({ 
      ...payload, userId: convertToObjectId(payload.userId) });
    return notification;
  }

  async createNotificationWithPush(payload: INotification & { notificationType?: string; pushTitle?: string; pushMessage?: string }) {
    const notification = await this.createNotification(payload);
    
    if (payload.notificationType && payload.pushTitle && payload.pushMessage) {
      await this.notificationHelper.sendNotificationByType(
        payload.userId,
        payload.notificationType,
        payload.pushTitle,
        payload.pushMessage,
        { notificationId: notification._id.toString() }
      );
    }
    
    return notification;
  }

  async sendPhoneVerificationCode(payload: IPhoneVerificationPayload) {
    try {
      await this.twilioService.sendVerificationOtp(
        payload.phoneNumber,
        payload.verificationCode,
        payload.countryCode,
      );
    } catch (error) {
      this.logger.error(`Failed to send phone OTP via Twilio: ${error?.message || error}`);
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

  async sendNewMatchNotification(userId: string, matchUserName: string) {
    const notification: INotification = {
      title: "New Match!",
      content: `You have a new match with ${matchUserName}`,
      userId
    };
    await this.createNotification(notification);
    await this.notificationHelper.sendNewMatchNotification(userId, matchUserName);
  }

  async sendMessageNotification(userId: string, senderName: string, message: string) {
    const notification: INotification = {
      title: `Message from ${senderName}`,
      content: message,
      userId
    };
    await this.createNotification(notification);
    await this.notificationHelper.sendMessageNotification(userId, senderName, message);
  }

  async sendMessageLikeNotification(userId: string, likerName: string) {
    const notification: INotification = {
      title: "Message Liked!",
      content: `${likerName} liked your message`,
      userId
    };
    await this.createNotification(notification);
    await this.notificationHelper.sendMessageLikeNotification(userId, likerName);
  }

  async sendNewLikeNotification(userId: string, likerName: string) {
    const notification: INotification = {
      title: "Someone likes you!",
      content: `${likerName} liked your profile`,
      userId
    };
    await this.createNotification(notification);
    await this.notificationHelper.sendNewLikeNotification(userId, likerName);
  }

  async sendBlindDateNotification(notification: INotification) {
    await this.createNotification(notification);
    await this.notificationHelper.sendBlindDateNotification(notification);
  }

  async sendRoomLiveNotification(payload: { roomId: string; roomName: string; creatorName: string; creatorId: string }) {
    await this.notificationHelper.sendRoomLiveNotification(
      payload.roomId,
      payload.roomName,
      payload.creatorName,
      payload.creatorId
    );
  }

  private chunkArray<T>(array: T[], size: number): T[][] {
    const result: T[][] = [];
    for (let i = 0; i < array.length; i += size) {
      result.push(array.slice(i, i + size));
    }
    return result;
  }
}

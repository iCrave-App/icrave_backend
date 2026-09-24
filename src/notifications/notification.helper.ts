import { Injectable, Logger } from '@nestjs/common';
import { Types } from 'mongoose';
import { PushNotificationService } from './push-notification.service';
import { NOTIFICATION_TYPES } from './notification-types.constants';
import { UsersRepository } from 'src/users/repositories/users.repository';
import { INotification } from './interfaces';
import { convertToObjectId } from 'src/common/helpers/helpers';

@Injectable()
export class NotificationHelper {
  private readonly logger = new Logger(NotificationHelper.name);

  constructor(
    private readonly pushNotificationService: PushNotificationService,
    private readonly usersRepository: UsersRepository,
  ) { }

  async sendNewMatchNotification(userId: string | Types.ObjectId, matchUserName: string) {
    const user = await this.usersRepository.findById(userId.toString());
    if (!user?.pushToken) return;

    await this.pushNotificationService.sendPushNotificationWithPreference({
      userId,
      notificationType: NOTIFICATION_TYPES.NEW_MATCHES,
      pushToken: user.pushToken,
      title: 'New Match!',
      message: `You have a new match with ${matchUserName}`,
      data: { type: 'new_match' }
    });
  }

  async sendMessageNotification(userId: string | Types.ObjectId, senderName: string, message: string) {
    const user = await this.usersRepository.findById(userId.toString());
    if (!user?.pushToken) return;

    await this.pushNotificationService.sendPushNotificationWithPreference({
      userId,
      notificationType: NOTIFICATION_TYPES.MESSAGES,
      pushToken: user.pushToken,
      title: `Message from ${senderName}`,
      message: message.length > 50 ? message.substring(0, 50) + '...' : message,
      data: { type: 'message', senderId: senderName }
    });
  }

  async sendMessageLikeNotification(userId: string | Types.ObjectId, likerName: string) {
    const user = await this.usersRepository.findById(userId.toString());
    if (!user?.pushToken) return;

    await this.pushNotificationService.sendPushNotificationWithPreference({
      userId,
      notificationType: NOTIFICATION_TYPES.MESSAGE_LIKES,
      pushToken: user.pushToken,
      title: 'Message Liked!',
      message: `${likerName} liked your message`,
      data: { type: 'message_like' }
    });
  }

  async sendBlindDateNotification(notification: INotification) {
    try {
      const user = await this.usersRepository.findById(notification.userId.toString());
      if (!user?.pushToken) return;

      await this.pushNotificationService.sendPushNotificationWithPreference({
        userId: notification.userId,
        notificationType: NOTIFICATION_TYPES.BLIND_DATE,
        pushToken: user.pushToken,
        title: notification.title,
        message: notification.content,
        data: { type: 'blind_date', ...notification?.metadata }
      });
    } catch (error) {
      this.logger.error(`Failed to send notification: ${error.message}`);
    }
  }

  async sendNewLikeNotification(userId: string | Types.ObjectId, likerName: string) {
    const user = await this.usersRepository.findById(userId.toString());
    if (!user?.pushToken) return;

    await this.pushNotificationService.sendPushNotificationWithPreference({
      userId,
      notificationType: NOTIFICATION_TYPES.NEW_LIKES,
      pushToken: user.pushToken,
      title: 'Someone likes you!',
      message: `${likerName} liked your profile`,
      data: { type: 'new_like' }
    });
  }

  async sendPromotionalNotification(userIds: (string | Types.ObjectId)[], title: string, message: string) {
    await this.pushNotificationService.sendMultiplePushNotificationWithPreference(
      userIds,
      NOTIFICATION_TYPES.OFFERS_PROMOTIONS,
      { title, message, data: { type: 'promotion' } }
    );
  }

  async sendNotificationByType(userId: string | Types.ObjectId, notificationType: string, title: string, message: string, data: object = {}) {
    const user = await this.usersRepository.findById(userId.toString());
    if (!user?.pushToken) return;

    await this.pushNotificationService.sendPushNotificationWithPreference({
      userId,
      notificationType,
      pushToken: user.pushToken,
      title,
      message,
      data
    });
  }

  async sendRoomLiveNotification(roomId: string, roomName: string, creatorName: string, creatorId: string) {
    try {
      const users = await this.usersRepository.find({
        _id: { $ne: convertToObjectId(creatorId) },
        deleted: false,
        pushToken: { $exists: true, $ne: '' }
      });
      const userIds = users.map(u => u._id);

      if (userIds.length > 0) {
        await this.pushNotificationService.sendMultiplePushNotificationWithPreference(
          userIds,
          NOTIFICATION_TYPES.THE_ROOM,
          {
            title: `Live in The Room! 🎙️`,
            message: `${creatorName} started "${roomName}". Join the conversation!`,
            data: { type: 'room', roomId }
          }
        );
      }
    } catch (e) {
      this.logger.error(`Error in sendRoomLiveNotification: ${e.message}`);
    }
  }
}
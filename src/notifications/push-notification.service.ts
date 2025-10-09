import { Injectable, Logger, Inject, forwardRef } from '@nestjs/common';
import { Types } from 'mongoose';
import { UserNotificationPreferenceRepository } from 'src/users/repositories/user-notification-preference.repository';
import { UsersRepository } from 'src/users/repositories/users.repository';
import { ISendPushNotification } from './interfaces';
import { OneSignalService } from 'onesignal-api-client-nest';
import { NotificationByDeviceBuilder } from 'onesignal-api-client-core';

export interface IPushNotificationWithPreference extends Omit<ISendPushNotification, 'data'> {
  userId: string | Types.ObjectId;
  notificationType: string;
  data?: object;
}

@Injectable()
export class PushNotificationService {
  protected readonly logger = new Logger(PushNotificationService.name);

  constructor(
    private readonly oneSignalService: OneSignalService,
    private readonly userNotificationPreferenceRepository: UserNotificationPreferenceRepository,
    private readonly usersRepository: UsersRepository,
  ) {}

  async sendPushNotificationWithPreference(payload: IPushNotificationWithPreference) {
    const { userId, notificationType, ...notificationPayload } = payload;
    
    const isEnabled = await this.checkUserPreference(userId, notificationType);
    if (!isEnabled) {
      this.logger.log(`Push notification blocked for user ${userId}, type: ${notificationType}`);
      return;
    }

    if (!notificationPayload.pushToken) return;
    
    const { title, message, pushToken, data = {} } = notificationPayload;
    const input = new NotificationByDeviceBuilder()
      .setIncludePlayerIds([pushToken])
      .notification()
      .setContents({ en: message })
      .setHeadings({ en: title })
      .setAttachments({ data })
      .build();
    
    await this.oneSignalService.createNotification(input);
  }

  async sendMultiplePushNotificationWithPreference(
    userIds: (string | Types.ObjectId)[],
    notificationType: string,
    notificationPayload: Omit<ISendPushNotification, 'pushToken' | 'pushTokens'>
  ) {
    const enabledUsers = await this.filterUsersByPreference(userIds, notificationType);
    
    if (enabledUsers.length === 0) {
      this.logger.log(`No users have enabled ${notificationType} notifications`);
      return;
    }

    const pushTokens = await this.getPushTokensForUsers(enabledUsers);
    
    if (pushTokens.length > 0) {
      const { title, message, data = {} } = notificationPayload;
      const batchSize = 2000;
      const tokenBatches = this.chunkArray(pushTokens, batchSize);
      
      const sendPromises = tokenBatches.map(async (tokens) => {
        const input = new NotificationByDeviceBuilder()
          .setIncludePlayerIds(tokens)
          .notification()
          .setContents({ en: message })
          .setHeadings({ en: title })
          .setAttachments({ data })
          .build();
        
        return this.oneSignalService.createNotification(input);
      });
      
      await Promise.all(sendPromises);
    }
  }

  private async checkUserPreference(userId: string | Types.ObjectId, notificationType: string): Promise<boolean> {
    try {
      const preferences = await this.userNotificationPreferenceRepository.findUserPreferences(
        new Types.ObjectId(userId)
      );
      
      const preference = preferences.find(p => 
        (p.settingId as any)?.name === notificationType
      );
      
      return preference?.isEnabled || false;
    } catch (error) {
      this.logger.error(`Error checking user preference: ${error.message}`);
      return false;
    }
  }

  private async filterUsersByPreference(
    userIds: (string | Types.ObjectId)[],
    notificationType: string
  ): Promise<Types.ObjectId[]> {
    const enabledUsers: Types.ObjectId[] = [];
    
    for (const userId of userIds) {
      const isEnabled = await this.checkUserPreference(userId, notificationType);
      if (isEnabled) {
        enabledUsers.push(new Types.ObjectId(userId));
      }
    }
    
    return enabledUsers;
  }

  private async getPushTokensForUsers(userIds: Types.ObjectId[]): Promise<string[]> {
    const users = await this.usersRepository.find({ 
      _id: { $in: userIds },
      pushToken: { $exists: true, $ne: null }
    });
    
    return users.map(user => user.pushToken).filter(token => token);
  }

  private chunkArray<T>(array: T[], size: number): T[][] {
    const result: T[][] = [];
    for (let i = 0; i < array.length; i += size) {
      result.push(array.slice(i, i + size));
    }
    return result;
  }
}
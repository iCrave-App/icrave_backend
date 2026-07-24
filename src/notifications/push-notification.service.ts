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
  ) { }

  async sendPushNotificationWithPreference(payload: IPushNotificationWithPreference) {
    const { userId, notificationType, ...notificationPayload } = payload;

    const isEnabled = await this.checkUserPreference(userId, notificationType);
    if (!isEnabled) {
      this.logger.log(`Push notification blocked for user ${userId}, type: ${notificationType}`);
      return;
    }

    if (!notificationPayload.pushToken) {
      this.logger.warn(`No push token for user ${userId}, skipping notification`);
      return;
    }

    const { title, message, pushToken, data = {} } = notificationPayload;

    // Validate that pushToken is a valid UUID (OneSignal Player ID format)
    // OneSignal Player IDs are UUIDs, FCM tokens are long strings with colons
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(pushToken)) {
      this.logger.warn(`Invalid OneSignal player ID format for user ${userId}. Token appears to be FCM format, not OneSignal Player ID. Skipping push notification.`);
      this.logger.warn(`Token: ${pushToken.substring(0, 20)}...`);
      return;
    }

    this.logger.debug(`Sending push notification to user ${userId}`);

    try {
      const input = new NotificationByDeviceBuilder()
        .setIncludePlayerIds([pushToken])
        .notification()
        .setContents({ en: message })
        .setHeadings({ en: title })
        .setAttachments({ data })
        .build();

      const result = await this.oneSignalService.createNotification(input);
      this.logger.debug(`OneSignal response: ${JSON.stringify(result)}`);
    } catch (error) {
      this.logger.error(`OneSignal API error for user ${userId}:`);
      this.logger.error(`Error message: ${error.message}`);

      // Log Axios error details if available
      if (error.response) {
        this.logger.error(`Status: ${error.response.status}`);
        this.logger.error(`Response data: ${JSON.stringify(error.response.data)}`);
      }
      if (error.config) {
        this.logger.error(`Request URL: ${error.config.url}`);
        this.logger.error(`Request data: ${JSON.stringify(error.config.data)}`);
      }

      throw error; // Re-throw so caller knows it failed
    }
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
    if (userIds.length === 0) return [];

    // Single batch query instead of N individual queries per user
    const objectIds = userIds.map(id => new Types.ObjectId(id));
    const allPreferences = await this.userNotificationPreferenceRepository.findPreferencesForUsers(objectIds);

    // Build a set of userIds that have the specific notification type ENABLED
    const enabledUserIds = new Set<string>();
    for (const pref of allPreferences) {
      const settingName = (pref.settingId as any)?.name;
      if (settingName === notificationType && pref.isEnabled) {
        enabledUserIds.add(pref.userId.toString());
      }
    }

    return objectIds.filter(id => enabledUserIds.has(id.toString()));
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
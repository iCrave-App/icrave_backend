import { Injectable } from '@nestjs/common';
import { UserSettingsRepository } from '../repositories/user-settings.repository';
import { UpdateNotificationSettingsDto, UpdatePrivacySettingsDto, UpdateSearchSettingsDto, UpdateAppSettingsDto } from '../dto/update-settings.dto';
import { convertToObjectId } from 'src/common/helpers/helpers';
import { NotificationsService } from 'src/notifications/notifications.service';

@Injectable()
export class SettingsService {
  constructor(
    private readonly userSettingsRepository: UserSettingsRepository,
    private readonly notificationsService: NotificationsService,
  ) {}

  async getUserSettings(userId: string) {
    let settings = await this.userSettingsRepository.findByUserId(userId);
    
    if (!settings) {
      settings = await this.userSettingsRepository.createDefaultSettings(convertToObjectId(userId));
    }
    
    return settings;
  }

  async updateNotificationSettings(userId: string, dto: UpdateNotificationSettingsDto) {
    const settings = await this.userSettingsRepository.updateSettings(
      convertToObjectId(userId),
      dto
    );

    // Send notification about settings change
    if (dto.pushNotifications !== undefined) {
      await this.notificationsService.createNotification({
        userId,
        title: 'Notification Settings Updated',
        content: `Push notifications have been ${dto.pushNotifications ? 'enabled' : 'disabled'}`
      });
    }

    return settings;
  }

  async updatePrivacySettings(userId: string, dto: UpdatePrivacySettingsDto) {
    return this.userSettingsRepository.updateSettings(convertToObjectId(userId), dto);
  }

  async updateSearchSettings(userId: string, dto: UpdateSearchSettingsDto) {
    return this.userSettingsRepository.updateSettings(convertToObjectId(userId), dto);
  }

  async updateAppSettings(userId: string, dto: UpdateAppSettingsDto) {
    return this.userSettingsRepository.updateSettings(convertToObjectId(userId), dto);
  }

  async resetToDefaults(userId: string) {
    // Delete existing settings to trigger default creation
    await this.userSettingsRepository.deleteOne({ userId: convertToObjectId(userId) });
    return this.getUserSettings(userId);
  }

  async getNotificationPreferences(userId: string) {
    const settings = await this.getUserSettings(userId);
    return {
      pushNotifications: settings.pushNotifications,
      emailNotifications: settings.emailNotifications,
      pushNotificationTypes: settings.pushNotificationTypes,
      emailNotificationTypes: settings.emailNotificationTypes
    };
  }
}
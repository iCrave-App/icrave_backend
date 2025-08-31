import { Injectable, Logger } from '@nestjs/common';
import { Types } from 'mongoose';
import { NotificationSettingRepository } from '../repositories/notification-setting.repository';
import { UserNotificationPreferenceRepository } from '../repositories/user-notification-preference.repository';
import { UpdateNotificationPreferencesDto } from '../dto/update-notification-preferences.dto';
import { UserDocument } from '../schemas/user.schema';

@Injectable()
export class NotificationPreferenceService {
  protected readonly logger = new Logger(NotificationPreferenceService.name);

  constructor(
    private readonly notificationSettingRepository: NotificationSettingRepository,
    private readonly userNotificationPreferenceRepository: UserNotificationPreferenceRepository,
  ) {}

  async getUserNotificationPreferences(user: UserDocument) {
    const preferences = await this.userNotificationPreferenceRepository.findUserPreferences(user._id);
    
    if (preferences.length === 0) {
      await this.createDefaultPreferencesForUser(user._id);
      return await this.userNotificationPreferenceRepository.findUserPreferences(user._id);
    }
    
    return preferences;
  }

  async updateUserNotificationPreferences(user: UserDocument, updateDto: UpdateNotificationPreferencesDto) {
    const updatedPreferences = [];
    
    for (const preference of updateDto.preferences) {
      const updated = await this.userNotificationPreferenceRepository.updatePreference(
        user._id,
        new Types.ObjectId(preference.settingId),
        preference.isEnabled
      );
      updatedPreferences.push(updated);
    }
    
    return updatedPreferences;
  }

  async createDefaultPreferencesForUser(userId: Types.ObjectId) {
    const activeSettings = await this.notificationSettingRepository.findActiveSettings();
    const settingIds = activeSettings.map(setting => setting._id);
    
    try {
      await this.userNotificationPreferenceRepository.createDefaultPreferences(userId, settingIds);
    } catch (error) {
      // Ignore duplicate key errors as preferences might already exist
      if (error.code !== 11000) {
        throw error;
      }
    }
  }

  async seedNotificationSettings() {
    const settings = [
      { name: 'new_matches', description: 'New Matches' },
      { name: 'messages', description: 'Messages' },
      { name: 'message_likes', description: 'Message Likes' },
      { name: 'the_room', description: 'The Room' },
      { name: 'blind_date', description: 'Blind Date' },
      { name: 'new_likes', description: 'New Likes' },
      { name: 'offers_promotions', description: 'Offers and Promotions' }
    ];

    for (const setting of settings) {
      try {
        await this.notificationSettingRepository.create(setting);
      } catch (error) {
        // Ignore duplicate key errors
        if (error.code !== 11000) {
          this.logger.error(`Error creating setting ${setting.name}:`, error);
        }
      }
    }
  }
}
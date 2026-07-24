import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AbstractRepository } from 'src/common/database';
import { UserNotificationPreference, UserNotificationPreferenceDocument } from '../schemas/user-notification-preference.schema';

@Injectable()
export class UserNotificationPreferenceRepository extends AbstractRepository<UserNotificationPreferenceDocument> {
  protected readonly logger = new Logger(UserNotificationPreferenceRepository.name);

  constructor(@InjectModel(UserNotificationPreference.name) userNotificationPreferenceModel: Model<UserNotificationPreferenceDocument>) {
    super(userNotificationPreferenceModel);
  }

  async findUserPreferences(userId: Types.ObjectId): Promise<UserNotificationPreferenceDocument[]> {
    return await this.model.find({ userId }).populate('settingId').exec();
  }

  /** Batch query: fetch preferences for multiple users in a single DB call */
  async findPreferencesForUsers(userIds: Types.ObjectId[]): Promise<UserNotificationPreferenceDocument[]> {
    return await this.model
      .find({ userId: { $in: userIds } })
      .populate('settingId')
      .lean()
      .exec() as unknown as UserNotificationPreferenceDocument[];
  }

  async updatePreference(userId: Types.ObjectId, settingId: Types.ObjectId, isEnabled: boolean): Promise<UserNotificationPreferenceDocument> {
    return await this.model.findOneAndUpdate(
      { userId, settingId },
      { isEnabled },
      { new: true, upsert: true }
    ).populate('settingId').exec();
  }

  async createDefaultPreferences(userId: Types.ObjectId, settingIds: Types.ObjectId[]): Promise<void> {
    const preferences = settingIds.map(settingId => ({
      userId,
      settingId,
      isEnabled: true
    }));
    
    await this.model.insertMany(preferences, { ordered: false });
  }
}
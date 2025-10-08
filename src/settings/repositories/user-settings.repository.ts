import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AbstractRepository } from 'src/common/database/abstract.repository';
import { UserSettings, UserSettingsDocument } from '../schemas/user-settings.schema';

@Injectable()
export class UserSettingsRepository extends AbstractRepository<UserSettingsDocument> {
  constructor(
    @InjectModel(UserSettings.name)
    userSettingsModel: Model<UserSettingsDocument>,
  ) {
    super(userSettingsModel);
  }

  async findByUserId(userId: string): Promise<UserSettingsDocument | null> {
    return this.findOne({ userId });
  }

  async createDefaultSettings(userId: string): Promise<UserSettingsDocument> {
    return this.create({ userId });
  }

  async updateSettings(userId: string, updates: Partial<UserSettings>): Promise<UserSettingsDocument> {
    return this.findOneAndUpdate({ userId }, updates, { upsert: true, new: true });
  }
}
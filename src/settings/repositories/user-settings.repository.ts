import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AbstractRepository } from 'src/common/database/abstract.repository';
import { UserSettings, UserSettingsDocument } from '../schemas/user-settings.schema';

@Injectable()
export class UserSettingsRepository extends AbstractRepository<UserSettingsDocument> {
  protected readonly logger = new Logger(UserSettingsRepository.name);

  constructor(
    @InjectModel(UserSettings.name)
    userSettingsModel: Model<UserSettingsDocument>,
  ) {
    super(userSettingsModel);
  }

  async findByUserId(userId: string): Promise<any> {
    return this.findDoc({ userId: new Types.ObjectId(userId) });
  }

  async createDefaultSettings(userId: string): Promise<any> {
    return this.create({ userId: new Types.ObjectId(userId) });
  }

  async updateSettings(userId: string, updates: Partial<UserSettings>): Promise<any> {
    return this.findOneAndUpdate({ userId: new Types.ObjectId(userId) }, updates, { upsert: true, new: true });
  }
}
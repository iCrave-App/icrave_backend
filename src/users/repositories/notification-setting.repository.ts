import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AbstractRepository } from 'src/common/database';
import { NotificationSetting, NotificationSettingDocument } from '../schemas/notification-setting.schema';

@Injectable()
export class NotificationSettingRepository extends AbstractRepository<NotificationSettingDocument> {
  protected readonly logger = new Logger(NotificationSettingRepository.name);

  constructor(@InjectModel(NotificationSetting.name) notificationSettingModel: Model<NotificationSettingDocument>) {
    super(notificationSettingModel);
  }

  async findActiveSettings(): Promise<NotificationSettingDocument[]> {
    return await this.find({ isActive: true });
  }
}
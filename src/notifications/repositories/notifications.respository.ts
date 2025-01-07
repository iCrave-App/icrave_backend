import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model } from 'mongoose';
import { AbstractRepository } from 'src/common/database';
import { convertToObjectId, getDataPaginationData } from 'src/common/helpers/helpers';
import { GetNotificationsDto } from '../dto';
import { paginate } from 'nestjs-paginate-mongo';
import { Notification, NotificationDocument } from '../schemas/notifications.schema';

@Injectable()
export class NotificationRepository extends AbstractRepository<NotificationDocument> {
  protected readonly logger = new Logger(NotificationRepository.name);

  constructor(@InjectModel(Notification.name) model: Model<NotificationDocument>) {
    super(model);
  }

  async getNotifications(payload: GetNotificationsDto, userId: string) {
    try {
      const { read } = payload;
      const pagination = getDataPaginationData(payload);

      let filter: FilterQuery<NotificationDocument> = { userId: convertToObjectId(userId) };
      if(read) filter = { ...filter, read };

      const query = this.model.find(filter).sort({ createdAt: -1 });
      return await paginate(query, pagination);
    } catch (error) {
      this.logger.error(error);
      throw new BadRequestException(error);
    }
  }

  async getUnreadNotificationsCount(userId: string) {
    try {
      const filter: FilterQuery<NotificationDocument> = { userId: convertToObjectId(userId), read: false };
      return await this.model.countDocuments(filter);
    } catch (error) {
      this.logger.error(error);
      throw new BadRequestException(error);
    }
  }

  async bulkWrite(operations: any[]) {
    try {
      return this.model.bulkWrite(operations, { ordered: false }) as any;
    } catch (error) {
      throw new BadRequestException(error);
    }
  }
}

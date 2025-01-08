import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import mongoose, { Model } from 'mongoose';
import { paginate } from 'nestjs-paginate-mongo';
import { AbstractRepository } from 'src/common/database';
import { IFilterDto } from 'src/common/dto/filter.dto';
import { getDataPaginationData, getPaginationData } from 'src/common/helpers/helpers';
import { Message, MessageDocument } from '../schemas/message.schema';

@Injectable()
export class MessageRepository extends AbstractRepository<MessageDocument> {
  protected readonly logger = new Logger(MessageRepository.name);

  constructor(@InjectModel(Message.name) model: Model<MessageDocument>) {
    super(model);
  }

  async getMessages(payload: IFilterDto, conversationId: string) {
    try {
      const pagination = getDataPaginationData(payload);
      let filter: any = { conversation: new mongoose.Types.ObjectId(conversationId) };

      const query = this.model.find(filter).populate("sender").sort({ createdAt: -1 });
      return await paginate(query, pagination);
    } catch (error) {
      this.logger.error(error);
      throw new BadRequestException(error);
    }
  }

  async markAllMessagesAsRead(conversationId: string, userId: string) {
    try {
      const filter: any = { conversation: new mongoose.Types.ObjectId(conversationId) };
      let user: any =  new mongoose.Types.ObjectId(userId);

      await this.model.updateMany(filter, { $addToSet: { readBy: user } });
    } catch (error) {
      this.logger.error(error);
      throw new BadRequestException(error);
    }
  }
}

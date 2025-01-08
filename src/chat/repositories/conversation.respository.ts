import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { paginate } from 'nestjs-paginate-mongo';
import { AbstractRepository } from 'src/common/database';
import { IFilterDto } from 'src/common/dto/filter.dto';
import { getPaginationData } from 'src/common/helpers/helpers';
import { Conversation, ConversationDocument } from '../schemas/conversation.schema';

@Injectable()
export class ConversationRepository extends AbstractRepository<ConversationDocument> {
  protected readonly logger = new Logger(ConversationRepository.name);

  constructor(@InjectModel(Conversation.name) model: Model<ConversationDocument>) {
    super(model);
  }

  async getConversations(payload: IFilterDto, userId: string) {
    try {
      const pagination = getPaginationData(payload);
      let filter: any = { users: { $elemMatch: { $eq: userId } }};
      
      const query = [
        {
          $match: filter,
        },
        {
          $lookup: {
            from: "contracts",
            localField: 'contractId',
            foreignField: '_id',
            as: 'contract',
          },
        },
        {
          $unwind: {
              path: '$contract',
              preserveNullAndEmptyArrays: true,
          },
        },
        {
          $lookup: {
            from: "messages",
            localField: 'latestMessage',
            foreignField: '_id',
            as: 'latestMessage',
          },
        },
        {
          $lookup: {
            from: 'users',
            localField: 'users',
            foreignField: '_id',
            as: 'users',
          },
        },
        {
          $unwind: {
              path: '$latestMessage',
              preserveNullAndEmptyArrays: true,
          },
        },
        { $sort: { 'updatedAt': -1 } }
      ];

      return await this.aggregateWithPagination(query as any, pagination);
    } catch (error) {
      this.logger.error(error);
      throw new BadRequestException(error);
    }
  }

  async getConversation(conversationId: string, userId: string) {
    try {
      const filter = { _id: conversationId, users: { $elemMatch: { $eq: userId } } };
      const query = this.model.findOne(filter).populate("users").populate("contractId");
      return await paginate(query);
    } catch (error) {
      this.logger.error(error);
      throw new BadRequestException(error);
    }
  }
}

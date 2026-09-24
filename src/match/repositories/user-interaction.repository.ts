import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AbstractRepository } from 'src/common/database';
import { convertToObjectId } from 'src/common/helpers/helpers';
import { UserInteraction, UserInteractionDocument } from '../schemas';

@Injectable()
export class UserInteractionRepository extends AbstractRepository<UserInteractionDocument> {
  protected readonly logger = new Logger(UserInteractionRepository.name);

  constructor(@InjectModel(UserInteraction.name) userInteractionModel: Model<UserInteractionDocument>) {
    super(userInteractionModel);
  }

  async countInboundLikes(toUserId: string, excludeUserIds: any[] = []): Promise<number> {
    const query: any = {
      toUserId: convertToObjectId(toUserId),
      interactionType: { $in: ['like', 'superlike'] },
      isMatch: false,
    };
    if (excludeUserIds && excludeUserIds.length > 0) {
      query.fromUserId = { $nin: excludeUserIds.map((id) => convertToObjectId(id)) };
    }
    return this.model.countDocuments(query);
  }

  async findInboundLikes(
    toUserId: string,
    page = 1,
    limit = 20,
    excludeUserIds: any[] = []
  ): Promise<UserInteractionDocument[]> {
    const skip = (page - 1) * limit;
    const query: any = {
      toUserId: convertToObjectId(toUserId),
      interactionType: { $in: ['like', 'superlike'] },
      isMatch: false,
    };
    if (excludeUserIds && excludeUserIds.length > 0) {
      query.fromUserId = { $nin: excludeUserIds.map((id) => convertToObjectId(id)) };
    }
    return this.model
      .find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate({
        path: 'fromUserId',
        select: 'firstName lastName pictures bio dob isVerified lastActive gender address voiceBioUrl voiceBioDuration',
      })
      .exec();
  }
}
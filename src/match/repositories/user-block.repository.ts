import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AbstractRepository } from 'src/common/database';
import { UserBlock, UserBlockDocument } from '../schemas';

@Injectable()
export class UserBlockRepository extends AbstractRepository<UserBlockDocument> {
  protected readonly logger = new Logger(UserBlockRepository.name);

  constructor(@InjectModel(UserBlock.name) userBlockModel: Model<UserBlockDocument>) {
    super(userBlockModel);
  }

  async getBlockedUserIds(userId: Types.ObjectId | string): Promise<string[]> {
    const id = typeof userId === 'string' ? new Types.ObjectId(userId) : userId;
    
    const blocks = await this.model.find({
      $or: [
        { blockedBy: id },
        { blockedUser: id }
      ]
    }).select('blockedBy blockedUser');
    
    const blockedUserIds = new Set<string>();
    
    blocks.forEach(block => {
      if (block.blockedBy.toString() === id.toString()) {
        blockedUserIds.add(block.blockedUser.toString());
      } else {
        blockedUserIds.add(block.blockedBy.toString());
      }
    });
    
    return Array.from(blockedUserIds);
  }
}
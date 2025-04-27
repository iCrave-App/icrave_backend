import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model } from 'mongoose';
import { AbstractRepository } from 'src/common/database';
import { IFilterDto } from 'src/common/dto';
import { ExceptionHelper } from 'src/common/helpers/error-handler';
import { convertToObjectId, getPaginationData } from 'src/common/helpers/helpers';
import { ChatRoomMember, ChatRoomMemberDocument } from '../schemas';

@Injectable()
export class ChatRoomMemberRepository extends AbstractRepository<ChatRoomMemberDocument> {
  protected readonly logger = new Logger(ChatRoomMemberRepository.name);

  constructor(@InjectModel(ChatRoomMember.name) chatRoomMemberModel: Model<ChatRoomMemberDocument>) {
    super(chatRoomMemberModel);
  }

  async getChatRoomMembers(roomId: string, payload: IFilterDto) {
    try {
      const pagination = getPaginationData(payload);
      const { searchTerm } = payload;
      
      let filter: FilterQuery<ChatRoomMemberDocument> = {
        chatRoomId: convertToObjectId(roomId),
        isActive: true
      };
      
      // Base aggregation pipeline
      const pipeline: any[] = [
        { $match: filter },
        {
          $lookup: {
            from: 'users',
            localField: 'userId',
            foreignField: '_id',
            as: 'user'
          }
        },
        {
          $unwind: {
            path: '$user',
            preserveNullAndEmptyArrays: false
          }
        }
      ];
      
      // Add search functionality
      if (searchTerm && searchTerm.trim()) {
        const searchRegex = new RegExp(searchTerm.trim(), 'i');
        pipeline.push({
          $match: {
            $or: [
              { 'user.firstName': searchRegex },
              { 'user.lastName': searchRegex },
            ]
          }
        });
      }
      
      // Project the fields we want to return
      pipeline.push({
        $project: {
          role: 1,
          joinedAt: 1,  
          _id: '$user._id',
          firstName: '$user.firstName',
          lastName: '$user.lastName',
          username: '$user.username',
          agoraUsername: '$user.agoraUsername',
          bio: '$user.bio',
          pictures: '$user.pictures',
          avatar: '$user.avatar'
        }
      });
      
      // Sort by role importance and then by join date
      pipeline.push({
        $sort: {
          role: -1,
          // Then by join date (newest first)
          joinedAt: -1
        }
      });
      
      return await this.aggregateWithPagination(pipeline, pagination);
    } catch (error) {
      this.logger.error(error);
      ExceptionHelper.handleException(error);
    }
  }
}
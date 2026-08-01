import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model } from 'mongoose';
import { AbstractRepository } from 'src/common/database';
import { ExceptionHelper } from 'src/common/helpers/error-handler';
import { convertToObjectId, getPaginationData } from 'src/common/helpers/helpers';
import { GetChatRoomsDto } from '../dto';
import { ChatRoom, ChatRoomDocument } from '../schemas';

@Injectable()
export class ChatRoomRepository extends AbstractRepository<ChatRoomDocument> {
  protected readonly logger = new Logger(ChatRoomRepository.name);

  constructor(@InjectModel(ChatRoom.name) chatRoomModel: Model<ChatRoomDocument>) {
    super(chatRoomModel);
  }

  async getChatRooms(payload: GetChatRoomsDto, userId: string) {
    try {
      const pagination = getPaginationData(payload);
      const { categoryId, roomId, membershipId, searchTerm } = payload;
      let filter: FilterQuery<ChatRoomDocument> = {};
  
      // If a specific room ID is provided, return just that room
      if (roomId) {
        filter = { ...filter, _id: convertToObjectId(roomId) };
      }
  
      if (categoryId) {
        filter = { ...filter, category: convertToObjectId(categoryId) };
      }

      if(searchTerm && searchTerm.trim()){
          const searchRegex = new RegExp(searchTerm.trim(), 'i');
          filter = {
            ...filter,
            $or: [
              { roomName: searchRegex },
              { description: searchRegex },
            ]
          };
      }
      
      // Base aggregation pipeline
      const pipeline: any[] = [
        { $match: filter }
      ];
      
      // Add lookup for membership information
      pipeline.push({
        $lookup: {
          from: 'chatroommembers',
          let: { roomId: '$_id' },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ['$chatRoomId', '$$roomId'] },
                    { $eq: ['$userId', convertToObjectId(userId)] },
                    { $eq: ['$isActive', true] }
                  ]
                }
              }
            }
          ],
          as: 'membership'
        }
      });
      
      // Add fields for membership status
      pipeline.push({
        $addFields: {
          isMember: { $gt: [{ $size: '$membership' }, 0] },
        }
      });
      
      // If we only want rooms where user is a member, filter after the lookup
      if (membershipId) {
        pipeline.push({
          $match: { isMember: true }
        });
      }
      
      // Continue with remaining pipeline stages
      pipeline.push(
        {
          $lookup: {
            from: "chatroomcategories",
            localField: 'category',
            foreignField: '_id',
            as: 'category',
          },
        },
        {
          $unwind: {
            path: '$category',
            preserveNullAndEmptyArrays: true,
          },
        },
        {
          $lookup: {
            from: 'users',
            localField: 'createdBy',
            foreignField: '_id',
            as: 'createdBy',
          },
        },
        {
          $unwind: {
            path: '$createdBy',
            preserveNullAndEmptyArrays: true,
          },
        },
        {
          $project: {
            roomName: 1,
            groupId: 1,
            avatar: 1,
            description: 1,
            roomType: 1,
            memberCount: 1,
            category: "$category",
            isMember: 1,
            groupCreator: {
              _id: "$createdBy._id",
              firstName: "$createdBy.firstName",
              bio: "$createdBy.bio",
              agoraUsername: "$createdBy.agoraUsername",
              address: "$createdBy.address",
              pictures: "$createdBy.pictures",
            },
            createdAt: 1,
            updatedAt: 1
          }
        },
        { $sort: { 'createdAt': -1 } }
      );
  
      if (roomId) {
        const room = await this.model.aggregate(pipeline).exec();
        return room.length > 0 ? room[0] : null;
      }
  
      return await this.aggregateWithPagination(pipeline, pagination);
    } catch (error) {
      this.logger.error(error);
      ExceptionHelper.handleException(error);
    }
  }
}
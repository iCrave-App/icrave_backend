import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException, UnauthorizedException } from '@nestjs/common';
import mongoose from 'mongoose';
import { IFilterDto } from 'src/common/dto/filter.dto';
import { UserDocument } from '../../users/schemas/user.schema';
import { CreateChatRoomCategoryDto, CreateChatRoomDto, GetChatRoomsDto } from '../dto';
import { ChatRoomMemberRepository, ChatRoomRepository } from '../repositories';
import { convertToObjectId } from '../../common/helpers/helpers';
import { CloudinaryService, TransactionHelperService } from 'src/common/services';
import { AgoraProvider } from 'src/common/providers';
import { IAgoraCreateChatGroupRequest } from 'src/common/interfaces';
import { ChatRoomMemberRole, ChatRoomType } from '../enums';
import { ExceptionHelper } from 'src/common/helpers/error-handler';
import { ChatRoomCategoryRepository } from '../repositories/chat-room-category.repository';

@Injectable()
export class ChatRoomService {
  private logger = new Logger(ChatRoomService.name);

  constructor(
    private readonly cloudinaryService: CloudinaryService,
    private readonly chatRoomCategoryRepository: ChatRoomCategoryRepository,
    private readonly chatRoomRepository: ChatRoomRepository,
    private readonly chatRoomMemberRepository: ChatRoomMemberRepository,
    private readonly agoraProvider: AgoraProvider,
    private readonly transactionHelperService: TransactionHelperService,
  ) {}

  async createChatRoom(CreateChatRoomDto: CreateChatRoomDto, user: UserDocument) {
    try {
      const { groupName, description, avatar, roomType, categoryId } = CreateChatRoomDto;
      let uploadedAvatarUrl = "";

      const category = await this.chatRoomCategoryRepository.findOne({ 
        _id: convertToObjectId(categoryId), isActive: true });

      if(avatar) {
        const uploadedAvatar = await this.cloudinaryService.uploadFile(avatar);
        uploadedAvatarUrl = uploadedAvatar.url;
      }

      const groupPayload: IAgoraCreateChatGroupRequest = {
        groupname: groupName,
        avatar: uploadedAvatarUrl,
        description: description,
        public: roomType === ChatRoomType.FREE,
        owner: user.agoraUsername
      }
      const group = await this.agoraProvider.createChatGroup(groupPayload);
      if(!group.data?.groupid) {
        throw new BadRequestException('Failed to create chat group');
      }

      return await this.transactionHelperService.runTransaction(
        async (session: mongoose.ClientSession) => {
          // Create the chat room
          const chatRoomData = {
            roomName: groupName,
            description,
            avatar: uploadedAvatarUrl,
            roomType,
            groupId: group.data.groupid,
            createdBy: user._id,
            category: category._id,
            memberCount: 1
          };
          
          const chatRoom = await this.chatRoomRepository.create(chatRoomData, session);
  
          // Create the first member (creator as owner)
          await this.chatRoomMemberRepository.create({
            chatRoomId: convertToObjectId(chatRoom._id.toString()),
            userId: user._id,
            role: ChatRoomMemberRole.OWNER,
            joinedAt: new Date(),
            isActive: true
          }, session);

          return chatRoom;
        }
      );
    } catch (error) {
      this.logger.error(error);
      ExceptionHelper.handleException(error);
    }
  }

  async joinChatRoom(chatRoomId: string, user: UserDocument) {
    try {
      // Check if the chat room exists
      const chatRoom = await this.chatRoomRepository.findDoc({
        _id: convertToObjectId(chatRoomId), isActive: true });

      if (!chatRoom) {
        throw new NotFoundException('Chat room not found');
      }
  
      // Check if user is already a member
      const existingMember = await this.chatRoomMemberRepository.findRawDoc({
        chatRoomId: convertToObjectId(chatRoomId),
        userId: user._id
      });
  
      if (existingMember) {
        if (existingMember.isActive) {
          throw new BadRequestException('You are already a member of this chat room');
        } else {
          // Execute reactivation logic in a transaction
          return await this.transactionHelperService.runTransaction(
            async (session: mongoose.ClientSession) => {
              // Reactivate membership
              existingMember.isActive = true;
              existingMember.joinedAt = new Date();
              existingMember.leftAt = null;
              await existingMember.save({ session });
              
              // Update member count in chat room
              await this.chatRoomRepository.findOneAndUpdate(
                { _id: convertToObjectId(chatRoomId) }, 
                { $inc: { memberCount: 1 } },
                session
              );
              
              return existingMember;
            }
          );
        }
      }
  
      // Execute new member creation in a transaction
      return await this.transactionHelperService.runTransaction(
        async (session: mongoose.ClientSession) => {
          // Add user to Agora group chat first (non-transactional external API call)
          const result = await this.agoraProvider.addChatGroupMember(chatRoom.groupId, user.agoraUsername);
          if(!result?.data?.groupid) {
            throw new BadRequestException('Unable to join chat room');
          }

          try {
            // Create new member record within transaction
            const newMember = await this.chatRoomMemberRepository.create(
              {
                chatRoomId: convertToObjectId(chatRoomId),
                userId: user._id,
                joinedAt: new Date(),
                role: ChatRoomMemberRole.MEMBER
              },
              session
            );
  
            // Update member count in chat room
            await this.chatRoomRepository.findOneAndUpdate(
              { _id: convertToObjectId(chatRoomId) },
              { $inc: { memberCount: 1 } },
              session
            );
  
            return newMember;
          } catch (error) {
            // If database operations fail, try to clean up the Agora group membership
            // Note: This is a best-effort cleanup and isn't part of the transaction
            try {
              await this.agoraProvider.removeChatGroupMember(chatRoom.groupId, user.agoraUsername);
            } catch (cleanupError) {
              this.logger.error(`Failed to clean up Agora group membership: ${cleanupError.message}`);
            }
            
            throw error;
          }
        }
      );
    } catch (error) {
      this.logger.error(error);
      ExceptionHelper.handleException(error);
    }
  }

  async leaveChatRoom(chatRoomId: string, user: UserDocument) {
    try {
      // Find the member record
      const member = await this.chatRoomMemberRepository.findRawDoc({
        chatRoomId: new mongoose.Types.ObjectId(chatRoomId),
        userId: user._id,
        isActive: true,
      });
  
      if (!member) {
        throw new NotFoundException('User is not a member of this chat room');
      }
  
      const chatRoom = await this.chatRoomRepository.findDocument({
        _id: convertToObjectId(chatRoomId), isActive: true});
  
      // Execute leave logic in a transaction
      await this.transactionHelperService.runTransaction(
        async (session: mongoose.ClientSession) => {
          // Remove from Agora group chat first (non-transactional external API call)
          // await this.agoraProvider.removeChatGroupMember(chatRoom.groupId, user.agoraUsername);
  
          // Update member record within transaction
          member.isActive = false;
          member.leftAt = new Date();
          await member.save({ session });

          // Decrement member count
          await this.chatRoomRepository.findOneAndUpdate(
            { _id: convertToObjectId(chatRoomId) },
            { $inc: { memberCount: -1 } },
            session
          );   
        }   
      );
    } catch (error) {
      this.logger.error(error);
      ExceptionHelper.handleException(error);
    }
  }

  async getChatRooms(payload: GetChatRoomsDto, user: UserDocument) {
    try {
      const conversations = await this.chatRoomRepository.getChatRooms(payload, user._id.toString());
      return conversations;
    } catch (error) {
      this.logger.error(error);
      ExceptionHelper.handleException(error);
    }
  }

  async getChatRoomInfo(chatRoomId: string, user: UserDocument) {
    try {
      const payload: GetChatRoomsDto  = { roomId: chatRoomId };
      const chatRoom = await this.chatRoomRepository.getChatRooms(payload, user._id.toString());
      return chatRoom ?? null;
    } catch (error) {
      this.logger.error(error);
      ExceptionHelper.handleException(error);
    }
  }

  async getChatRoomMembers(payload: IFilterDto, chatRoomId: string, user: UserDocument) {
    try {
      // Check if the user is a member of the chat room
      const userMembership = await this.chatRoomMemberRepository.findDoc({
        chatRoomId: convertToObjectId(chatRoomId),
        userId: user._id,
        isActive: true
      });
      
      if (!userMembership) {
        throw new UnauthorizedException('You must be a member of this chat room to view members');
      }

      const chatRoomMembers = await this.chatRoomMemberRepository.getChatRoomMembers(chatRoomId, payload);
      return chatRoomMembers;
    } catch (error) {
      this.logger.error(error);
      ExceptionHelper.handleException(error);
    }
  }

  async createChatRoomCategory(createCategoryDto: CreateChatRoomCategoryDto, user: UserDocument) {
    try {
      const { name, description } = createCategoryDto;
      // Check if a category with the same name already exists
      const existingCategory = await this.chatRoomCategoryRepository.findDoc({
        name: createCategoryDto.name,
      });
      
      if (existingCategory) {
        throw new Error('A category with this name already exists');
      }
      
      // Create the new category
      const category = await this.chatRoomCategoryRepository.create({
        name, description,
        createdBy: user._id,
      });
      
      return category;
    } catch (error) {
      this.logger.error(`Failed to create chat room category: ${error.message}`);
      ExceptionHelper.handleException(error);
    }
  }

  async getChatRoomCategories() {
    try {
      return await this.chatRoomCategoryRepository.find({ isActive: true });
    } catch (error) {
      this.logger.error(`Failed to fetch chat room categories: ${error.message}`);
      ExceptionHelper.handleException(error);
    }
  }
}

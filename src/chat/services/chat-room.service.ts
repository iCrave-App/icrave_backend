import { Injectable, BadRequestException, ForbiddenException } from '@nestjs/common';
import { ChatRoomRepository } from '../repositories/chat-room.repository';
import { CreateChatRoomDto, GetChatRoomsDto } from '../dto';
import { UserDocument } from 'src/users/schemas/user.schema';
import { AgoraProvider } from 'src/common/providers/agora.provider';

@Injectable()
export class ChatRoomService {
  constructor(
    private readonly chatRoomRepository: ChatRoomRepository,
    private readonly agoraProvider: AgoraProvider,
  ) {}

  async getChatRooms(query: GetChatRoomsDto) {
    const { page = 1, limit = 20, category, search } = query;
    const filter: any = { isActive: true };
    
    if (category) {
      filter.category = category;
    }
    
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);
    const rooms = await this.chatRoomRepository.find(filter, null, {
      skip,
      limit: parseInt(limit.toString()),
      sort: { createdAt: -1 },
      populate: ['createdBy', 'members']
    });

    const total = await this.chatRoomRepository.count(filter);

    return {
      data: rooms,
      pagination: {
        page: parseInt(page.toString()),
        limit: parseInt(limit.toString()),
        total,
        pages: Math.ceil(total / Number(limit))
      }
    };
  }

  async createChatRoom(createRoomDto: CreateChatRoomDto, user: UserDocument) {
    const { name, description, category, isPrivate = false, maxMembers = 100 } = createRoomDto;

    // Create Agora chat room first
    const agoraRoomId = await this.agoraProvider.createChatRoom({
      name,
      description,
      maxMembers,
      owner: user.agoraUsername,
    });

    if (!agoraRoomId) {
      throw new BadRequestException('Failed to create Agora chat room');
    }

    // Create room in database
    const roomData = {
      agoraRoomId,
      name,
      description,
      category,
      isPrivate,
      maxMembers,
      createdBy: user._id,
      members: [user._id],
      memberCount: 1,
      isActive: true,
    };

    const room = await this.chatRoomRepository.create(roomData);
    return room;
  }

  async joinChatRoom(roomId: string, user: UserDocument) {
    const room = await this.chatRoomRepository.findById(roomId);
    if (!room) {
      throw new BadRequestException('Chat room not found');
    }

    if (!room.isActive) {
      throw new BadRequestException('Chat room is not active');
    }

    if (room.members.includes(user._id)) {
      return { message: 'Already a member of this room' };
    }

    if (room.memberCount >= room.maxMembers) {
      throw new BadRequestException('Chat room is full');
    }

    // Join Agora chat room
    try {
      await this.agoraProvider.joinChatRoom(room.agoraRoomId, user.agoraUsername);
    } catch (error) {
      throw new BadRequestException('Failed to join Agora chat room');
    }

    // Update room membership
    await this.chatRoomRepository.findOneAndUpdate(
      { _id: roomId },
      {
        $addToSet: { members: user._id },
        $inc: { memberCount: 1 }
      }
    );

    return { message: 'Successfully joined chat room' };
  }

  async leaveChatRoom(roomId: string, user: UserDocument) {
    const room = await this.chatRoomRepository.findById(roomId);
    if (!room) {
      throw new BadRequestException('Chat room not found');
    }

    if (!room.members.includes(user._id)) {
      throw new BadRequestException('Not a member of this room');
    }

    // Leave Agora chat room
    try {
      await this.agoraProvider.leaveChatRoom(room.agoraRoomId, user.agoraUsername);
    } catch (error) {
      // Continue even if Agora operation fails
      console.error('Failed to leave Agora chat room:', error);
    }

    // Update room membership
    await this.chatRoomRepository.findOneAndUpdate(
      { _id: roomId },
      {
        $pull: { members: user._id },
        $inc: { memberCount: -1 }
      }
    );
  }

  async getChatRoomById(roomId: string) {
    const room = await this.chatRoomRepository.findById(roomId, {
      populate: ['createdBy', 'members']
    });
    
    if (!room) {
      throw new BadRequestException('Chat room not found');
    }

    return room;
  }

  async getChatRoomParticipants(roomId: string) {
    const room = await this.chatRoomRepository.findById(roomId, {
      populate: {
        path: 'members',
        select: 'firstName lastName pictures agoraUsername'
      }
    });

    if (!room) {
      throw new BadRequestException('Chat room not found');
    }

    return room.members;
  }

  async updateChatRoom(roomId: string, updateData: Partial<CreateChatRoomDto>, user: UserDocument): Promise<any> {
    const room = await this.chatRoomRepository.findById(roomId);
    if (!room) {
      throw new BadRequestException('Chat room not found');
    }

    if (room.createdBy.toString() !== user._id.toString()) {
      throw new ForbiddenException('Only room creator can update the room');
    }

    // Update Agora chat room if needed
    if (updateData.name || updateData.description) {
      try {
        await this.agoraProvider.updateChatRoom(room.agoraRoomId, {
          name: updateData.name || room.name,
          description: updateData.description || room.description,
        });
      } catch (error) {
        throw new BadRequestException('Failed to update Agora chat room');
      }
    }

    const updatedRoom = await this.chatRoomRepository.findOneAndUpdate(
      { _id: roomId },
      updateData,
      { new: true }
    );

    return updatedRoom;
  }

  async deleteChatRoom(roomId: string, user: UserDocument) {
    const room = await this.chatRoomRepository.findById(roomId);
    if (!room) {
      throw new BadRequestException('Chat room not found');
    }

    if (room.createdBy.toString() !== user._id.toString()) {
      throw new ForbiddenException('Only room creator can delete the room');
    }

    // Delete Agora chat room
    try {
      await this.agoraProvider.deleteChatRoom(room.agoraRoomId);
    } catch (error) {
      console.error('Failed to delete Agora chat room:', error);
    }

    // Soft delete the room
    await this.chatRoomRepository.findOneAndUpdate(
      { _id: roomId },
      { isActive: false }
    );
  }
}
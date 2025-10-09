import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AbstractRepository } from 'src/common/database/abstract.repository';
import { ChatRoom, ChatRoomDocument } from '../schemas/chat-room.schema';

@Injectable()
export class ChatRoomRepository extends AbstractRepository<ChatRoomDocument> {
  protected readonly logger = new Logger(ChatRoomRepository.name);

  constructor(
    @InjectModel(ChatRoom.name) chatRoomModel: Model<ChatRoomDocument>,
  ) {
    super(chatRoomModel);
  }

  async findByAgoraRoomId(agoraRoomId: string): Promise<any> {
    return this.findDoc({ agoraRoomId });
  }

  async findActiveRooms(): Promise<ChatRoomDocument[]> {
    return this.find({ isActive: true });
  }

  async findRoomsByCreator(creatorId: string): Promise<ChatRoomDocument[]> {
    return this.find({ createdBy: creatorId, isActive: true });
  }

  async findRoomsByMember(memberId: string): Promise<ChatRoomDocument[]> {
    return this.find({ 
      members: { $in: [memberId] }, 
      isActive: true 
    });
  }

  async updateLastActivity(roomId: string): Promise<void> {
    await this.findOneAndUpdate(
      { _id: roomId },
      { lastActivity: new Date() }
    );
  }
}
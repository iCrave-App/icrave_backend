import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import mongoose, { FilterQuery } from 'mongoose';
import { IFilterDto } from 'src/common/dto/filter.dto';
import { UserDocument } from '../../users/schemas/user.schema';
import { CreateMessageDto, GetConversationInfoDto } from '../dto';
import { IChatSystemMessage, IConversationResult, ICreateConversation } from '../interfaces';
import { ConversationRepository, MessageRepository } from '../repositories';
import { ConversationDocument, MessageDocument } from '../schemas';
import { convertToObjectId } from '../../common/helpers/helpers';
import { TransactionHelperService } from 'src/common/services';

@Injectable()
export class ChatService {
  private logger = new Logger(ChatService.name);

  constructor(
    private readonly conversationRepository: ConversationRepository,
    private readonly messageRepository: MessageRepository,
    private eventEmitter: EventEmitter2,
    private readonly transactionHelperService: TransactionHelperService,
  ) {}

  async createNewConversation(payload: ICreateConversation): Promise<IConversationResult> {
    try {
      const { senderId, receiverId, isBlindDate = false, blindDateId } = payload;
      
      const users = [convertToObjectId(senderId), convertToObjectId(receiverId)];
      const filter: FilterQuery<ConversationDocument> = {
        users: { $all: [senderId, receiverId] },
        $expr: { $eq: [{ $size: "$users" }, 2] }
      };

      let conversation = await this.conversationRepository.findOne(filter);
      if (conversation) {
        // Update existing conversation if it's now a blind date
        if (isBlindDate && !conversation.isBlindDate) {
          conversation = await this.conversationRepository.findOneAndUpdate(
            { _id: conversation._id },
            { isBlindDate: true, blindDateId: convertToObjectId(blindDateId) },
            { new: true }
          );
        }
        return { conversation };
      }

      const conversationData: any = { users };
      if (isBlindDate) {
        conversationData.isBlindDate = true;
        conversationData.blindDateId = convertToObjectId(blindDateId);
      }

      conversation = await this.conversationRepository.create(conversationData) as any;
      
      // Send safety message for blind date conversations
      if (isBlindDate) {
        await this.sendBlindDateSafetyMessage(conversation._id.toString());
      }
      
      return { conversation };
    } catch (error) {
      this.logger.error(error);
      throw new BadRequestException(error);
    }
  }

  async getConversations(payload: IFilterDto, user: UserDocument) {
    try {
      const conversations = await this.conversationRepository.getConversations(payload, user._id.toString());
      return conversations;
    } catch (error) {
      this.logger.error(error);
      throw new BadRequestException(error);
    }
  }

  async getSingleConversation(conversationId: string, user: UserDocument) {
    try {
      const conversation = await this.conversationRepository.getConversation(conversationId, user._id.toString());
      return conversation.data ?? null;
    } catch (error) {
      this.logger.error(error);
      throw new BadRequestException(error);
    }
  }

  async getChatConversationInfo(payload: GetConversationInfoDto, user: UserDocument) {
    try {
      const { userId } = payload;
      const users = [convertToObjectId(user._id.toString()), convertToObjectId(userId)];
      const filter: FilterQuery<ConversationDocument> = {
        users: { $all: users },
        $expr: { $eq: [{ $size: "$users" }, 2] }
      };

      const conversation = await this.conversationRepository.findOne(filter);
      return conversation.toJSON();
    } catch (error) {
      this.logger.error(error);
      throw new BadRequestException(error);
    }
  }

  async createMessage(createMessageDto: CreateMessageDto, conversationId: string, user: UserDocument) {
    try {
      const { message, imageUrl } = createMessageDto;

      const conversation = await this.conversationRepository.findOne({ _id: conversationId });
      if(!conversation) throw new NotFoundException('Conversation not found');

      const receiver = conversation.users.find((userId) => userId.toString() !== user._id.toString().toString());

      const messageData = {
        message,
        imageUrl,
        conversation: convertToObjectId(conversation._id.toString()),
        sender: convertToObjectId(user._id.toString()),
        receiver: convertToObjectId(receiver._id.toString())
      };  

      const newMessage = await this.messageRepository.create(messageData);

      await this.conversationRepository.findOneAndUpdate({ _id: conversationId }, { latestMessage: newMessage._id });
      return newMessage;
    } catch (error) {
      this.logger.error(error);
      throw new BadRequestException(error);
    }
  }

  async createSystemMessage(payload: IChatSystemMessage) {
    try {
      const { message, senderId, taskId, receiverId, actionType, metadata = {} } = payload;

      const _payload: ICreateConversation = { senderId: senderId, receiverId: receiverId };
      const { conversation } = await this.createNewConversation(_payload);

      let _metadata: object = { };
      if(metadata) _metadata = { ..._metadata, ...metadata };

      const messageData: Partial<MessageDocument> = {
        message, actionType, 
        metadata: _metadata,
        sender: new mongoose.Types.ObjectId(senderId),
        receiver: new mongoose.Types.ObjectId(receiverId),
      };

      let newMessage = null;
      await this.transactionHelperService.runTransaction(
        async (session: mongoose.ClientSession) => {
          newMessage = await this.messageRepository.create(messageData, session);

          let updatedConversation: Partial<ConversationDocument> = { latestMessage: newMessage._id };
         
          await this.conversationRepository.findOneAndUpdate({ _id: conversation._id }, updatedConversation, session);          
        }
      );

      return newMessage;
    } catch (error) {
      this.logger.error(error);
      throw new BadRequestException(error);
    }
  }

  async getMessages(payload: IFilterDto, conversationId: string, user: UserDocument) {
    try {
      const conversation = await this.conversationRepository.getConversation(conversationId, user._id.toString().toString());
      if(!conversation) throw new NotFoundException('Conversation not found');

      const messages = await this.messageRepository.getMessages(payload, conversationId);
      return messages;
    } catch (error) {
      this.logger.error(error);
      throw new BadRequestException(error);
    }
  }

  async markAllMessagesAsRead(conversationId: string, user: UserDocument) {
    try {
      const conversation = await this.conversationRepository.getConversation(conversationId, user._id.toString());
      if(!conversation) throw new NotFoundException('Conversation not found');

      const messages = await this.messageRepository.markAllMessagesAsRead(conversationId, user._id.toString());
      return messages;
    } catch (error) {
      this.logger.error(error);
      throw new BadRequestException(error);
    }
  }

  // Admin methods
  async getTotalMessages() {
    return await this.messageRepository.countDocuments({});
  }

  async getMessagesThisMonth() {
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);
    
    return await this.messageRepository.countDocuments({
      createdAt: { $gte: startOfMonth }
    });
  }

  /**
   * Create blind date conversation with safety message
   */
  async createBlindDateConversation(userId1: string, userId2: string, blindDateId: string) {
    try {
      const conversation = await this.createNewConversation({
        senderId: userId1,
        receiverId: userId2,
        isBlindDate: true,
        blindDateId
      });

      return conversation;
    } catch (error) {
      this.logger.error(`Failed to create blind date conversation: ${error.message}`);
      throw error;
    }
  }

  /**
   * Send safety message at the beginning of blind date conversations
   */
  private async sendBlindDateSafetyMessage(conversationId: string) {
    try {
      const safetyMessage = `🛡️ **Blind Date Safety Reminder**\n\n` +
        `• Meet in a public place for your first date\n` +
        `• Tell a friend or family member about your plans\n` +
        `• Trust your instincts - if something feels wrong, leave\n` +
        `• Don't share personal information like your address\n` +
        `• Have your own transportation arranged\n` +
        `• Report any inappropriate behavior to our support team\n\n` +
        `Have a safe and wonderful time! 💕`;

      await this.messageRepository.create({
        message: safetyMessage,
        conversation: convertToObjectId(conversationId),
        isSystemMessage: true,
        messageType: 'safety_reminder'
      });
    } catch (error) {
      this.logger.error(`Failed to send safety message: ${error.message}`);
    }
  }
}

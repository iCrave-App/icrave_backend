import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import mongoose, { FilterQuery, Model } from 'mongoose';
import { InjectModel } from '@nestjs/mongoose';
import { IFilterDto } from 'src/common/dto/filter.dto';
import { User, UserDocument } from '../../users/schemas/user.schema';
import { CreateMessageDto, GetConversationInfoDto } from '../dto';
import { IChatSystemMessage, IConversationResult, ICreateConversation } from '../interfaces';
import { ConversationRepository, MessageRepository } from '../repositories';
import { ConversationDocument, MessageDocument } from '../schemas';
import { convertToObjectId } from '../../common/helpers/helpers';
import { TransactionHelperService } from 'src/common/services';
import axios from 'axios';

@Injectable()
export class ChatService {
  private logger = new Logger(ChatService.name);

  constructor(
    private readonly conversationRepository: ConversationRepository,
    private readonly messageRepository: MessageRepository,
    private eventEmitter: EventEmitter2,
    private readonly transactionHelperService: TransactionHelperService,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
  ) {}

  async createNewConversation(payload: ICreateConversation): Promise<IConversationResult> {
    try {
      const { senderId, receiverId } = payload;
      
      const users = [convertToObjectId(senderId), convertToObjectId(receiverId)];
      const filter: FilterQuery<ConversationDocument> = {
        users: { $all: [senderId, receiverId] },
        $expr: { $eq: [{ $size: "$users" }, 2] }
      };

      // const _conversation: Partial<ConversationDocument> = await this.conversationRepository.findOne(filter);
      // if(_conversation) return  { conversation: _conversation };

      const conversation = await this.conversationRepository.create({ users });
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
      const receiverId = (receiver as any)?._id ? (receiver as any)._id.toString() : receiver?.toString();
      if (!receiverId) throw new BadRequestException('Receiver not found in conversation');

      const messageData = {
        message,
        imageUrl,
        conversation: convertToObjectId(conversation._id.toString()),
        sender: convertToObjectId(user._id.toString()),
        receiver: convertToObjectId(receiverId)
      };  

      const newMessage = await this.messageRepository.create(messageData);

      await this.conversationRepository.findOneAndUpdate({ _id: conversationId }, { latestMessage: newMessage._id });

      // Emit message.new event to trigger push notification for receiver
      this.eventEmitter.emit('message.new', {
        userId: receiverId,
        senderName: user.firstName,
        message: message || "Sent an image"
      });

      return newMessage;
    } catch (error) {
      this.logger.error(error);
      throw new BadRequestException(error);
    }
  }

  async notifyDirectMessage(sender: UserDocument, recipientId: string, message?: string) {
    this.eventEmitter.emit('message.new', {
      userId: recipientId,
      senderName: sender.firstName,
      message: message || 'Sent you a message',
    });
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

  async generateIcebreakers(userId: string, receiverId: string): Promise<string[]> {
    try {
      const user = await this.userModel.findById(userId).populate('interests').exec();
      const receiver = await this.userModel.findById(receiverId).populate('interests').exec();

      if (!user || !receiver) {
        throw new NotFoundException('User or chat partner not found');
      }

      const userInterests = user.interests.map((i: any) => i.name).filter(Boolean);
      const receiverInterests = receiver.interests.map((i: any) => i.name).filter(Boolean);

      const shared = userInterests.filter(i => receiverInterests.includes(i));

      const apiKey = process.env.GEMINI_API_KEY;
      const geminiModel = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
      if (apiKey && apiKey !== 'YOUR_API_KEY_HERE') {
        try {
          const prompt = `Act as a friendly icebreaker generator for ICRAVE, a social discovery app.
User A interests: ${userInterests.join(', ')}
User B interests: ${receiverInterests.join(', ')}
Shared interests: ${shared.join(', ')}

Suggest exactly 3 short, creative, casual, open-ended conversation starter questions to help them break the ice.
Keep them under 12 words each. Do not mention "User A" or "User B". Directly output the questions as a JSON string array.
Example Output format: ["question 1", "question 2", "question 3"]`;

          const response = await axios.post(
            `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${apiKey}`,
            {
              contents: [{
                parts: [{ text: prompt }]
              }],
              generationConfig: {
                responseMimeType: "application/json"
              }
            },
            { timeout: 5000 }
          );

          const textResult = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (textResult) {
            const parsed = JSON.parse(textResult);
            if (Array.isArray(parsed) && parsed.length >= 3) {
              return parsed.slice(0, 3);
            }
          }
        } catch (apiError) {
          this.logger.error(`Gemini API call failed: ${apiError.message}`);
        }
      }

      const fallbackPool: string[] = [
        "What's one thing on your bucket list this year?",
        "If you could have dinner with any historical figure, who would it be?",
        "What is your absolute favorite way to unwind after a busy week?",
        "What is the best book, movie, or show you've enjoyed recently?",
        "If you could travel anywhere tomorrow, where would you go first?"
      ];

      const interestQuestions: string[] = [];
      if (shared.length > 0) {
        interestQuestions.push(`I see we both love ${shared[0]}! What got you into that?`);
      }
      if (userInterests.length > 0 && receiverInterests.length > 0) {
        interestQuestions.push(`Since you love ${receiverInterests[0]}, what's your favorite thing about it?`);
        interestQuestions.push(`I'm really into ${userInterests[0]}! Have you ever tried it?`);
      }

      const finalQuestions = [...interestQuestions, ...fallbackPool];
      return Array.from(new Set(finalQuestions)).slice(0, 3);
    } catch (error) {
      this.logger.error(error);
      throw new BadRequestException(error.message);
    }
  }
}

import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException, UnauthorizedException, OnModuleInit } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import mongoose, { Model } from 'mongoose';
import { InjectModel } from '@nestjs/mongoose';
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
import { TriviaQuestion, TriviaQuestionDocument } from '../schemas/trivia-question.schema';
import { GroupTriviaGame, GroupTriviaGameDocument } from '../schemas/group-trivia-game.schema';
import { ChatRoom, ChatRoomDocument } from '../schemas/chat-room.schema';

@Injectable()
export class ChatRoomService implements OnModuleInit {
  private logger = new Logger(ChatRoomService.name);

  constructor(
    private readonly cloudinaryService: CloudinaryService,
    private readonly chatRoomCategoryRepository: ChatRoomCategoryRepository,
    private readonly chatRoomRepository: ChatRoomRepository,
    private readonly chatRoomMemberRepository: ChatRoomMemberRepository,
    private readonly agoraProvider: AgoraProvider,
    private readonly transactionHelperService: TransactionHelperService,
    private readonly eventEmitter: EventEmitter2,
    @InjectModel(ChatRoom.name) private readonly chatRoomModel: Model<ChatRoomDocument>,
    @InjectModel(TriviaQuestion.name) private readonly triviaQuestionModel: Model<TriviaQuestionDocument>,
    @InjectModel(GroupTriviaGame.name) private readonly groupTriviaGameModel: Model<GroupTriviaGameDocument>,
  ) {}

  async createChatRoom(CreateChatRoomDto: CreateChatRoomDto, user: UserDocument) {
    try {
      const { groupName, description, avatar, roomType, categoryId } = CreateChatRoomDto;
      let uploadedAvatarUrl = "";

      const category = await this.chatRoomCategoryRepository.findOne({ 
        _id: convertToObjectId(categoryId), isActive: true });

      if(avatar) {
        try {
          const uploadedAvatar = await this.cloudinaryService.uploadFile(avatar);
          uploadedAvatarUrl = uploadedAvatar?.url || "";
        } catch (imgErr) {
          this.logger.warn(`Avatar upload warning: ${imgErr.message}`);
        }
      }

      let groupId = `room_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      try {
        const groupPayload: IAgoraCreateChatGroupRequest = {
          groupname: groupName,
          avatar: uploadedAvatarUrl,
          description: description || groupName,
          public: roomType === ChatRoomType.FREE,
          owner: user.agoraUsername || 'admin'
        };
        const group = await this.agoraProvider.createChatGroup(groupPayload);
        if (group?.data?.groupid) {
          groupId = group.data.groupid;
        }
      } catch (agoraErr) {
        this.logger.warn(`Agora group creation failed, using fallback groupId. Error: ${agoraErr.message}`);
      }

      const createdChatRoom: any = await this.transactionHelperService.runTransaction(
        async (session: mongoose.ClientSession) => {
          // Create the chat room
          const chatRoomData = {
            roomName: groupName,
            description: description || '',
            avatar: uploadedAvatarUrl,
            roomType: roomType || ChatRoomType.FREE,
            groupId: groupId,
            createdBy: user._id,
            category: category?._id || convertToObjectId(categoryId),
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

      if (createdChatRoom) {
        this.eventEmitter.emit('room.live', {
          roomId: createdChatRoom._id.toString(),
          roomName: createdChatRoom.roomName,
          creatorName: user.firstName,
          creatorId: user._id.toString(),
        });
      }

      return createdChatRoom;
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
        try {
          await this.chatRoomMemberRepository.create({
            chatRoomId: convertToObjectId(chatRoomId),
            userId: user._id,
            role: ChatRoomMemberRole.MEMBER,
            joinedAt: new Date(),
            isActive: true,
          });
        } catch (mErr) {
          // ignore duplicate key or insertion errors
        }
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

  async onModuleInit() {
    this.logger.log('Initializing ChatRoom self-seeding...');
    try {
      this.seedDefaultRooms().catch(err => {
        this.logger.error('Error seeding default rooms:', err);
      });
      this.seedTriviaQuestions().catch(err => {
        this.logger.error('Error seeding default trivia questions:', err);
      });
    } catch (error) {
      this.logger.error('Failed to trigger seeding:', error);
    }
  }

  async seedDefaultRooms() {
    const categoriesToSeed = [
      {
        name: "Locations & Regions",
        description: "Connect with people in your city or region",
        rooms: [
          { name: "New York Lounge", description: "The city that never sleeps. Connect here!" },
          { name: "London Social", description: "Pip pip! Chat with Londoners here." },
          { name: "Lagos Hub", description: "Eko o ni baje! The heartbeat of Africa connects here." },
          { name: "Tokyo Corner", description: "Neon lights and deep conversations. Konnichiwa!" },
          { name: "Paris Café", description: "Romance, art, and French coffee chats." },
          { name: "Toronto Connect", description: "From the 6ix with love. Meet up here!" }
        ]
      },
      {
        name: "Age Groups",
        description: "Rooms for peers of similar generations",
        rooms: [
          { name: "Gen-Z Mixer", description: "No cap, this room is bussin. Vibes only!" },
          { name: "Millennials Hangout", description: "Avocado toast, nostalgic chat, and connections." },
          { name: "Thriving 30s", description: "Balancing life, career, and premium social discovery." },
          { name: "Fab 40s", description: "Life begins at 40. Classy chats and connections." }
        ]
      },
      {
        name: "Interests & Hobbies",
        description: "Find your tribe based on what you love doing",
        rooms: [
          { name: "Bookworms Club", description: "For the love of literature, fiction, and deep ideas." },
          { name: "Fitness Fanatics", description: "Gym buffs, runners, yoga lovers - share your progress!" },
          { name: "Foodies & Chefs", description: "Recipes, restaurant recs, and food adventures." },
          { name: "Tech & Startups", description: "Coders, founders, and tech enthusiasts talking future." },
          { name: "Movie Buffs", description: "From Hollywood blockbusters to indie cinema." },
          { name: "Travel Explorers", description: "Wanderlust stories and tips for your next trip." },
          { name: "Games", description: "Discuss, play, and connect over video games, board games, and esports." },
          { name: "Trending", description: "What's hot right now? Viral topics, internet trends, and pop culture." }
        ]
      },
      {
        name: "Relationships & Vibes",
        description: "Define your vibe and what you are looking for",
        rooms: [
          { name: "Friendship Zone", description: "Just looking for wholesome, platonic connections." },
          { name: "Casual Chat", description: "Easygoing chats with no pressure." },
          { name: "Deep Conversations", description: "Skip the small talk. Let's discuss life's big questions." },
          { name: "LGBTQ+ Space", description: "Safe, inclusive, and pride-filled lounge." },
          { name: "Night Owls", description: "Late-night chats for those who stay up till dawn." },
          { name: "Flirts", description: "Playful banter, dating chats, and romantic connections." },
          { name: "Party", description: "Celebrate, host, and talk about parties, events, and nightlife." },
          { name: "Hangout", description: "A casual space to chill, meet friends, and have relaxed conversations." }
        ]
      },
      {
        name: "Sports",
        description: "All things athletics, football, leagues, and tournaments",
        rooms: [
          { name: "Soccer", description: "The beautiful game! Discuss leagues, tournaments, and world football." },
          { name: "EPL", description: "English Premier League matches, banter, scores, and table updates." },
          { name: "Laliga", description: "Spanish football action, Real Madrid, Barcelona, and more." }
        ]
      },
      {
        name: "Faith & Religion",
        description: "Spiritual discussions, faith, and religious fellowships",
        rooms: [
          { name: "Christianity", description: "Fellowship, bible study, faith sharing, and encouragement." },
          { name: "Islam", description: "Faith, teachings, community discussions, and reflection." }
        ]
      },
      {
        name: "Language & Culture",
        description: "Connect through languages, traditions, and cultural heritage",
        rooms: [
          { name: "Hindi", description: "Connect, chat, and learn in Hindi language and culture." }
        ]
      },
      {
        name: "News & Politics",
        description: "Discuss news, current affairs, politics, and world events",
        rooms: [
          { name: "Politics", description: "Debate and discuss local and international politics, policies, and governance." },
          { name: "News", description: "Stay updated on global breaking news, headlines, and general events." },
          { name: "Foreign news", description: "Global news, foreign affairs, international relations, and world updates." }
        ]
      },
      {
        name: "Business & Finance",
        description: "Entrepreneurship, investing, forex trading, and career advice",
        rooms: [
          { name: "Business", description: "Professional networking, business ideas, entrepreneurship, and strategy." },
          { name: "Forex", description: "FX trading, analysis, currency charts, and financial markets." }
        ]
      }
    ];

    const systemUserObjectId = new mongoose.Types.ObjectId("678cded3d18824246f503600");

    for (const catData of categoriesToSeed) {
      let category: any = await this.chatRoomCategoryRepository.findOne({ name: catData.name });
      if (!category) {
        category = await this.chatRoomCategoryRepository.create({
          name: catData.name,
          description: catData.description,
          createdBy: systemUserObjectId,
          isActive: true
        });
        this.logger.log(`Seeded category: ${catData.name}`);
      }

      for (const roomData of catData.rooms) {
        const existingRoom = await this.chatRoomRepository.findOne({ roomName: roomData.name });
        if (!existingRoom) {
          let groupId = `mock_agora_${roomData.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
          try {
            const groupPayload = {
              groupname: roomData.name,
              desc: roomData.description,
              public: true,
              owner: "system_admin",
              members: []
            };
            const agoraGroup = await this.agoraProvider.createChatGroup(groupPayload as any);
            if (agoraGroup?.data?.groupid) {
              groupId = agoraGroup.data.groupid;
            }
          } catch (agoraErr) {
            this.logger.warn(`Agora group creation failed for room "${roomData.name}", using fallback groupId. Error: ${agoraErr.message}`);
          }

          const themes = ['Sunset', 'Midnight', 'Neon', 'Gold'];
          const vibeTheme = themes[Math.floor(Math.random() * themes.length)];

          await this.chatRoomRepository.create({
            roomName: roomData.name,
            description: roomData.description,
            groupId: groupId,
            avatar: `https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&h=150&fit=crop`,
            roomType: ChatRoomType.FREE,
            createdBy: systemUserObjectId,
            category: category._id,
            memberCount: 0,
            isActive: true,
            vibeTheme: vibeTheme
          } as any);
          this.logger.log(`Seeded room: ${roomData.name} with theme: ${vibeTheme}`);
        }
      }
    }
    this.logger.log('ChatRoom self-seeding completed successfully!');
  }

  async seedTriviaQuestions() {
    try {
      const count = await this.triviaQuestionModel.countDocuments();
      if (count === 0) {
        this.logger.log('Seeding default trivia questions...');
        const questions = [
          {
            question: "Which planet in our solar system is known for its beautiful rings?",
            options: ["Mars", "Saturn", "Jupiter", "Neptune"],
            correctAnswerIndex: 1,
            category: "Science",
          },
          {
            question: "Who painted the famous artwork 'Mona Lisa'?",
            options: ["Vincent van Gogh", "Pablo Picasso", "Leonardo da Vinci", "Claude Monet"],
            correctAnswerIndex: 2,
            category: "Art",
          },
          {
            question: "What is the capital city of France?",
            options: ["London", "Berlin", "Rome", "Paris"],
            correctAnswerIndex: 3,
            category: "Geography",
          },
          {
            question: "Which element has the chemical symbol 'O'?",
            options: ["Gold", "Oxygen", "Osmium", "Iron"],
            correctAnswerIndex: 1,
            category: "Science",
          },
          {
            question: "How many bones are there in an adult human body?",
            options: ["186", "206", "226", "256"],
            correctAnswerIndex: 1,
            category: "Science",
          },
          {
            question: "Which singer is known as the 'Queen of Pop'?",
            options: ["Madonna", "Beyoncé", "Lady Gaga", "Taylor Swift"],
            correctAnswerIndex: 0,
            category: "Music",
          },
        ];
        await this.triviaQuestionModel.insertMany(questions);
        this.logger.log('Trivia questions seeded successfully!');
      }
    } catch (err) {
      this.logger.error('Error seeding trivia questions:', err);
    }
  }

  async getRoomTrivia(chatRoomId: string, user: UserDocument): Promise<any> {
    try {
      const roomId = convertToObjectId(chatRoomId);

      const room = await this.chatRoomRepository.findOne({ _id: roomId });
      if (!room) {
        throw new NotFoundException('Chat room not found');
      }

      let game = await this.groupTriviaGameModel.findOne({ roomId }).exec();
      const now = new Date();

      if (!game || game.expiresAt < now) {
        const count = await this.triviaQuestionModel.countDocuments();
        if (count === 0) {
          await this.seedTriviaQuestions();
        }

        const totalQuestions = await this.triviaQuestionModel.countDocuments();
        const randomIdx = Math.floor(Math.random() * (totalQuestions || 1));
        const question = await this.triviaQuestionModel.findOne().skip(randomIdx).exec();

        if (!question) {
          throw new BadRequestException('No trivia questions available');
        }

        const expiresAt = new Date(Date.now() + 30 * 1000);

        if (game) {
          game.questionId = question._id as any;
          game.questionText = question.question;
          game.options = question.options;
          game.expiresAt = expiresAt;
          game.answers = [];
          await game.save();
        } else {
          game = await this.groupTriviaGameModel.create({
            roomId,
            questionId: question._id,
            questionText: question.question,
            options: question.options,
            expiresAt,
            answers: [],
          });
        }
      }

      return {
        questionId: game.questionId,
        questionText: game.questionText,
        options: game.options,
        expiresAt: game.expiresAt,
        answersCount: game.answers.length,
        userHasAnswered: game.answers.some(a => a.userId.toString() === user._id.toString()),
        leaderboard: game.answers.map(a => ({
          username: a.username,
          isCorrect: a.isCorrect,
        })),
      };
    } catch (error) {
      this.logger.error(error);
      throw new BadRequestException(error.message);
    }
  }

  async answerRoomTrivia(chatRoomId: string, answerIndex: number, user: UserDocument): Promise<any> {
    try {
      const roomId = convertToObjectId(chatRoomId);
      const game = await this.groupTriviaGameModel.findOne({ roomId }).exec();
      if (!game) {
        throw new NotFoundException('No active trivia game found for this room');
      }

      const now = new Date();
      if (game.expiresAt < now) {
        throw new BadRequestException('Trivia game has expired');
      }

      if (game.answers.some(a => a.userId.toString() === user._id.toString())) {
        throw new BadRequestException('You have already answered this trivia question');
      }

      const question = await this.triviaQuestionModel.findById(game.questionId).exec();
      if (!question) {
        throw new NotFoundException('Trivia question definition not found');
      }

      const isCorrect = question.correctAnswerIndex === answerIndex;

      game.answers.push({
        userId: user._id,
        username: user.firstName || 'Craver',
        answerIndex,
        isCorrect,
      });

      await game.save();

      return {
        isCorrect,
        correctAnswerIndex: question.correctAnswerIndex,
        leaderboard: game.answers.map(a => ({
          username: a.username,
          isCorrect: a.isCorrect,
        })),
      };
    } catch (error) {
      this.logger.error(error);
      throw new BadRequestException(error.message);
    }
  }

  // ================= Live Stage Audio Broadcasting =================

  async startLiveStage(chatRoomId: string, title: string, user: UserDocument): Promise<any> {
    try {
      const roomId = convertToObjectId(chatRoomId);
      const chatRoom = await this.chatRoomRepository.findById(roomId.toString());
      if (!chatRoom) {
        throw new NotFoundException('Chat room not found');
      }

      const channelName = `live_stage_${chatRoomId}`;
      const token = this.agoraProvider.generateRtcToken(channelName);

      const hostSpeaker = {
        userId: user._id,
        role: 'host',
        joinedAt: new Date(),
        isMuted: false,
      };

      chatRoom.isLiveStageActive = true;
      chatRoom.liveStageTitle = title || `${chatRoom.roomName} Live Stage`;
      chatRoom.liveStageChannelName = channelName;
      chatRoom.liveStageHost = user._id;
      chatRoom.liveStageSpeakers = [hostSpeaker as any];
      chatRoom.liveStageListenersCount = 1;
      chatRoom.liveStageHandRaises = [];
      chatRoom.liveStageStartedAt = new Date();

      await chatRoom.save();

      this.eventEmitter.emit('room.live', {
        roomId: chatRoom._id.toString(),
        roomName: chatRoom.liveStageTitle || chatRoom.roomName,
        creatorName: user.firstName,
        creatorId: user._id.toString(),
      });

      return {
        status: 'live_started',
        roomId: chatRoom._id,
        roomName: chatRoom.roomName,
        channelName,
        token,
        role: 'host',
        title: chatRoom.liveStageTitle,
        host: {
          _id: user._id,
          firstName: user.firstName,
          avatar: user.pictures?.[0]?.url || user.verificationSelfie || '',
        },
        speakers: [
          {
            userId: user._id,
            role: 'host',
            firstName: user.firstName,
            avatar: user.pictures?.[0]?.url || user.verificationSelfie || '',
            isMuted: false,
          },
        ],
        listenersCount: 1,
        startedAt: chatRoom.liveStageStartedAt,
      };
    } catch (error) {
      this.logger.error(error);
      throw new BadRequestException(error.message);
    }
  }

  async endLiveStage(chatRoomId: string, user: UserDocument): Promise<any> {
    try {
      const roomId = convertToObjectId(chatRoomId);
      const chatRoom = await this.chatRoomRepository.findById(roomId.toString());
      if (!chatRoom) {
        throw new NotFoundException('Chat room not found');
      }

      // Check if user is host or room creator or admin
      const isHost = chatRoom.liveStageHost?.toString() === user._id.toString();
      const isCreator = chatRoom.createdBy?.toString() === user._id.toString();
      const isAdmin = user.accountType === 'admin';

      if (!isHost && !isCreator && !isAdmin) {
        throw new ForbiddenException('Only the host or room admin can end the live stage');
      }

      chatRoom.isLiveStageActive = false;
      chatRoom.liveStageSpeakers = [];
      chatRoom.liveStageListenersCount = 0;
      chatRoom.liveStageHandRaises = [];

      await chatRoom.save();

      return {
        status: 'live_ended',
        roomId: chatRoom._id,
        message: 'Live stage ended successfully',
      };
    } catch (error) {
      this.logger.error(error);
      throw new BadRequestException(error.message);
    }
  }

  async joinLiveStage(chatRoomId: string, user: UserDocument): Promise<any> {
    try {
      const roomId = convertToObjectId(chatRoomId);
      const chatRoom = await this.chatRoomRepository.findById(roomId.toString());
      if (!chatRoom) {
        throw new NotFoundException('Chat room not found');
      }

      if (!chatRoom.isLiveStageActive) {
        throw new BadRequestException('This room is not currently live on stage');
      }

      const channelName = chatRoom.liveStageChannelName || `live_stage_${chatRoomId}`;
      const token = this.agoraProvider.generateRtcToken(channelName);

      // Check if user is already in speakers
      const isSpeaker = chatRoom.liveStageSpeakers.some(
        s => s.userId.toString() === user._id.toString()
      );
      const isHost = chatRoom.liveStageHost?.toString() === user._id.toString();

      if (!isSpeaker && !isHost) {
        chatRoom.liveStageListenersCount = (chatRoom.liveStageListenersCount || 0) + 1;
        await chatRoom.save();
      }

      const populatedRoom = await this.chatRoomModel
        .findById(roomId)
        .populate('liveStageHost', 'firstName pictures verificationSelfie')
        .populate('liveStageSpeakers.userId', 'firstName pictures verificationSelfie')
        .populate('liveStageHandRaises.userId', 'firstName pictures verificationSelfie')
        .exec();

      return {
        status: 'joined',
        roomId: chatRoom._id,
        roomName: chatRoom.roomName,
        channelName,
        token,
        userRole: isHost ? 'host' : isSpeaker ? 'speaker' : 'listener',
        title: chatRoom.liveStageTitle,
        host: populatedRoom?.liveStageHost || null,
        speakers: populatedRoom?.liveStageSpeakers || [],
        handRaises: populatedRoom?.liveStageHandRaises || [],
        listenersCount: chatRoom.liveStageListenersCount || 1,
        startedAt: chatRoom.liveStageStartedAt,
      };
    } catch (error) {
      this.logger.error(error);
      throw new BadRequestException(error.message);
    }
  }

  async leaveLiveStage(chatRoomId: string, user: UserDocument): Promise<any> {
    try {
      const roomId = convertToObjectId(chatRoomId);
      const chatRoom = await this.chatRoomRepository.findById(roomId.toString());
      if (!chatRoom || !chatRoom.isLiveStageActive) {
        return { status: 'left' };
      }

      const userIdStr = user._id.toString();
      const isHost = chatRoom.liveStageHost?.toString() === userIdStr;

      if (isHost && chatRoom.liveStageSpeakers.length <= 1) {
        // Sole host left -> end stage
        chatRoom.isLiveStageActive = false;
        chatRoom.liveStageSpeakers = [];
        chatRoom.liveStageListenersCount = 0;
        chatRoom.liveStageHandRaises = [];
      } else {
        // Remove from speakers if present
        chatRoom.liveStageSpeakers = chatRoom.liveStageSpeakers.filter(
          s => s.userId.toString() !== userIdStr
        );
        // Remove from hand raises if present
        chatRoom.liveStageHandRaises = chatRoom.liveStageHandRaises.filter(
          h => h.userId.toString() !== userIdStr
        );
        // Decrement listener count
        if (chatRoom.liveStageListenersCount > 0) {
          chatRoom.liveStageListenersCount -= 1;
        }
      }

      await chatRoom.save();
      return { status: 'left', roomId: chatRoom._id };
    } catch (error) {
      this.logger.error(error);
      throw new BadRequestException(error.message);
    }
  }

  async raiseHandLiveStage(chatRoomId: string, user: UserDocument): Promise<any> {
    try {
      const roomId = convertToObjectId(chatRoomId);
      const chatRoom = await this.chatRoomRepository.findById(roomId.toString());
      if (!chatRoom || !chatRoom.isLiveStageActive) {
        throw new BadRequestException('Active live stage not found');
      }

      const userIdStr = user._id.toString();
      const alreadyHandRaised = chatRoom.liveStageHandRaises.some(
        h => h.userId.toString() === userIdStr
      );

      if (!alreadyHandRaised) {
        chatRoom.liveStageHandRaises.push({
          userId: user._id,
          requestedAt: new Date(),
        } as any);
        await chatRoom.save();
      }

      return { status: 'hand_raised', message: 'Hand raised successfully' };
    } catch (error) {
      this.logger.error(error);
      throw new BadRequestException(error.message);
    }
  }

  async handleHandActionLiveStage(
    chatRoomId: string,
    targetUserId: string,
    action: 'accept' | 'reject' | 'remove_speaker',
    user: UserDocument
  ): Promise<any> {
    try {
      const roomId = convertToObjectId(chatRoomId);
      const chatRoom = await this.chatRoomRepository.findById(roomId.toString());
      if (!chatRoom || !chatRoom.isLiveStageActive) {
        throw new BadRequestException('Active live stage not found');
      }

      const isHost = chatRoom.liveStageHost?.toString() === user._id.toString();
      if (!isHost && user.accountType !== 'admin') {
        throw new ForbiddenException('Only the host can manage stage speakers');
      }

      if (action === 'accept') {
        chatRoom.liveStageHandRaises = chatRoom.liveStageHandRaises.filter(
          h => h.userId.toString() !== targetUserId
        );
        const alreadySpeaker = chatRoom.liveStageSpeakers.some(
          s => s.userId.toString() === targetUserId
        );
        if (!alreadySpeaker) {
          chatRoom.liveStageSpeakers.push({
            userId: convertToObjectId(targetUserId),
            role: 'speaker',
            joinedAt: new Date(),
            isMuted: false,
          } as any);
        }
      } else if (action === 'reject') {
        chatRoom.liveStageHandRaises = chatRoom.liveStageHandRaises.filter(
          h => h.userId.toString() !== targetUserId
        );
      } else if (action === 'remove_speaker') {
        chatRoom.liveStageSpeakers = chatRoom.liveStageSpeakers.filter(
          s => s.userId.toString() !== targetUserId
        );
      }

      await chatRoom.save();

      const populatedRoom = await this.chatRoomModel
        .findById(roomId)
        .populate('liveStageSpeakers.userId', 'firstName pictures verificationSelfie')
        .populate('liveStageHandRaises.userId', 'firstName pictures verificationSelfie')
        .exec();

      return {
        status: 'action_completed',
        speakers: populatedRoom?.liveStageSpeakers || [],
        handRaises: populatedRoom?.liveStageHandRaises || [],
      };
    } catch (error) {
      this.logger.error(error);
      throw new BadRequestException(error.message);
    }
  }

  async toggleStageMute(chatRoomId: string, isMuted: boolean, user: UserDocument): Promise<any> {
    try {
      const roomId = convertToObjectId(chatRoomId);
      const chatRoom = await this.chatRoomRepository.findById(roomId.toString());
      if (!chatRoom || !chatRoom.isLiveStageActive) {
        throw new BadRequestException('Active live stage not found');
      }

      const speakerIndex = chatRoom.liveStageSpeakers.findIndex(
        s => s.userId.toString() === user._id.toString()
      );

      if (speakerIndex !== -1) {
        chatRoom.liveStageSpeakers[speakerIndex].isMuted = isMuted;
        await chatRoom.save();
      }

      return { status: 'mute_updated', isMuted };
    } catch (error) {
      this.logger.error(error);
      throw new BadRequestException(error.message);
    }
  }

  async getActiveLiveStages(): Promise<any[]> {
    try {
      const activeStages = await this.chatRoomModel
        .find({ isLiveStageActive: true, isActive: true })
        .populate('liveStageHost', 'firstName pictures verificationSelfie')
        .populate('category', 'name')
        .select('roomName description avatar category liveStageTitle liveStageChannelName liveStageHost liveStageListenersCount liveStageSpeakers liveStageStartedAt')
        .exec();

      return activeStages;
    } catch (error) {
      this.logger.error(error);
      throw new BadRequestException(error.message);
    }
  }

  async getLiveStageInfo(chatRoomId: string, user: UserDocument): Promise<any> {
    try {
      const roomId = convertToObjectId(chatRoomId);
      const populatedRoom = await this.chatRoomModel
        .findById(roomId)
        .populate('liveStageHost', 'firstName pictures verificationSelfie')
        .populate('liveStageSpeakers.userId', 'firstName pictures verificationSelfie')
        .populate('liveStageHandRaises.userId', 'firstName pictures verificationSelfie')
        .populate('category', 'name')
        .exec();

      if (!populatedRoom) {
        throw new NotFoundException('Chat room not found');
      }

      const isHost = populatedRoom.liveStageHost?._id?.toString() === user._id.toString();
      const isSpeaker = (populatedRoom.liveStageSpeakers || []).some(
        s => s.userId?._id?.toString() === user._id.toString() || s.userId?.toString() === user._id.toString()
      );

      return {
        roomId: populatedRoom._id,
        roomName: populatedRoom.roomName,
        isLiveStageActive: populatedRoom.isLiveStageActive,
        title: populatedRoom.liveStageTitle,
        channelName: populatedRoom.liveStageChannelName,
        host: populatedRoom.liveStageHost,
        speakers: populatedRoom.liveStageSpeakers,
        handRaises: populatedRoom.liveStageHandRaises,
        listenersCount: populatedRoom.liveStageListenersCount || 0,
        startedAt: populatedRoom.liveStageStartedAt,
        userRole: isHost ? 'host' : isSpeaker ? 'speaker' : 'listener',
      };
    } catch (error) {
      this.logger.error(error);
      throw new BadRequestException(error.message);
    }
  }
}

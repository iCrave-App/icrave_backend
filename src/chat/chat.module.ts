import { Module } from '@nestjs/common';
import { ChatService, ChatRoomService } from './services';
import { CommonModule } from '../common/common.module';
import { MongooseModule } from '@nestjs/mongoose';
import { ChatRoom, ChatRoomCategory, ChatRoomCategorySchema, ChatRoomMember, ChatRoomMemberSchema, ChatRoomSchema, Conversation, ConversationSchema, Message, MessageSchema } from './schemas';
import { TriviaQuestion, TriviaQuestionSchema } from './schemas/trivia-question.schema';
import { GroupTriviaGame, GroupTriviaGameSchema } from './schemas/group-trivia-game.schema';
import { ChatRoomCategoryRepository, ChatRoomMemberRepository, ChatRoomRepository, ConversationRepository, MessageRepository } from './repositories';
import { ChatController, ChatRoomController } from './controllers';
import { AuthModule } from 'src/auth/auth.module';
import { User, UserSchema } from '../users/schemas/user.schema';

@Module({
  imports: [
    AuthModule,
    CommonModule,
    MongooseModule.forFeature([
      { name: Conversation.name, schema: ConversationSchema },
      { name: Message.name, schema: MessageSchema },
      { name: ChatRoom.name, schema: ChatRoomSchema },
      { name: ChatRoomMember.name, schema: ChatRoomMemberSchema },
      { name: ChatRoomCategory.name, schema: ChatRoomCategorySchema },
      { name: User.name, schema: UserSchema },
      { name: TriviaQuestion.name, schema: TriviaQuestionSchema },
      { name: GroupTriviaGame.name, schema: GroupTriviaGameSchema },
    ]),
  ],
  controllers: [ChatController, ChatRoomController],
  providers: [ChatService, ConversationRepository, MessageRepository, ChatRoomRepository, 
    ChatRoomMemberRepository, ChatRoomCategoryRepository, ChatRoomService],
  exports: [ChatService, ChatRoomService, ChatRoomRepository, ConversationRepository, MessageRepository],
})
export class ChatModule {}

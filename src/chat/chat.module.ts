import { Module } from '@nestjs/common';
import { ChatService, ChatRoomService } from './services';
import { CommonModule } from '../common/common.module';
import { MongooseModule } from '@nestjs/mongoose';
import { ChatRoom, ChatRoomCategory, ChatRoomCategorySchema, ChatRoomMember, ChatRoomMemberSchema, ChatRoomSchema, Conversation, ConversationSchema, Message, MessageSchema } from './schemas';
import { ChatRoomCategoryRepository, ChatRoomMemberRepository, ConversationRepository, MessageRepository } from './repositories';
import { ChatRoomRepository } from './repositories/chat-room.repository';
import { ChatController, ChatRoomController } from './controllers';
import { AuthModule } from 'src/auth/auth.module';
import { ChatRoom as NewChatRoom, ChatRoomSchema as NewChatRoomSchema } from './schemas/chat-room.schema';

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
      { name: NewChatRoom.name, schema: NewChatRoomSchema },
    ]),
  ],
  controllers: [ChatController, ChatRoomController],
  providers: [ChatService, ConversationRepository, MessageRepository, ChatRoomRepository, 
    ChatRoomMemberRepository, ChatRoomCategoryRepository, ChatRoomService],
  exports: [ChatService, ChatRoomService],
})

export class ChatModule {}
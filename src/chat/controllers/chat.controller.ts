import { Body, Controller, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { Roles } from 'src/common/decorators/roles.decorator';
import { IFilterDto } from 'src/common/dto/filter.dto';
import { AccessTokenGuard } from 'src/common/guards/accessToken.guard';
import { SuccessResponse } from 'src/common/helpers/SuccessResponse';
import { AccountType } from 'src/users/enums/account-type.enum';
import { UserDocument } from 'src/users/schemas/user.schema';
import { ChatService } from '../services/chat.service';
import { CreateMessageDto, GetConversationInfoDto } from '../dto'

@Controller('chat')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  @Get("conversations")
  async getConversations(
    @Query() payload: IFilterDto,
    @CurrentUser() user: UserDocument, 
  ) {
    const conversations = await this.chatService.getConversations(payload, user);
    return new SuccessResponse('Conversations Fetched Successfully', conversations);
  }

  @UseGuards(AccessTokenGuard)
  @Get("conversations/info")
  @Roles(AccountType.USER)
  async getChatConversationInfo(
    @Query() payload: GetConversationInfoDto,
    @CurrentUser() user: UserDocument, 
  ) {
    const conversation = await this.chatService.getChatConversationInfo(payload, user);
    return new SuccessResponse('Conversation Info Fetched Successfully', conversation);
  }

  @UseGuards(AccessTokenGuard)
  @Get("conversations/:conversationId")
  @Roles(AccountType.USER)
  async getSingleConversation(
    @Param('conversationId') conversationId: string,
    @CurrentUser() user: UserDocument, 
  ) {
    const conversation = await this.chatService.getSingleConversation(conversationId, user);
    return new SuccessResponse('Conversation Fetched Successfully', conversation);
  }

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  @Post("conversations/:conversationId/messages")
  async sendMessage(
    @Param('conversationId') conversationId: string,
    @Body() createMessageDto: CreateMessageDto,
    @CurrentUser() user: UserDocument, 
  ) {
    const conversation = await this.chatService.createMessage(createMessageDto, conversationId, user);
    return new SuccessResponse('Message sent Successfully', conversation);
  }

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  @Put("conversations/:conversationId/markAsRead")
  async markAllMessagesAsRead(
    @Param('conversationId') conversationId: string,
    @CurrentUser() user: UserDocument, 
  ) {
    await this.chatService.markAllMessagesAsRead(conversationId, user);
    return new SuccessResponse('Mark All Messages As Read Successfully');
  }

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  @Get("conversations/:conversationId/messages")
  async getMessages(
    @Param('conversationId') conversationId: string,
    @Query() payload: IFilterDto,
    @CurrentUser() user: UserDocument, 
  ) {
    const messages = await this.chatService.getMessages(payload, conversationId, user);
    return new SuccessResponse('Messages Fetched Successfully', messages);
  }

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  @Post("icebreakers")
  async generateIcebreakers(
    @Body('receiverId') receiverId: string,
    @CurrentUser() user: UserDocument,
  ) {
    const icebreakers = await this.chatService.generateIcebreakers(user._id.toString(), receiverId);
    return new SuccessResponse('Icebreakers Generated Successfully', icebreakers);
  }

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  @Post("notify-message")
  async notifyDirectMessage(
    @Body() payload: { recipientId: string; message?: string },
    @CurrentUser() user: UserDocument,
  ) {
    await this.chatService.notifyDirectMessage(user, payload.recipientId, payload.message);
    return new SuccessResponse('Notification Triggered Successfully');
  }

}

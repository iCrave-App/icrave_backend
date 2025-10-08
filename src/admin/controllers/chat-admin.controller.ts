import { Controller, Get, Post, Patch, Body, Param, UseGuards, Query } from '@nestjs/common';
import { AccessTokenGuard } from '../../common/guards/accessToken.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { AccountType } from '../../users/enums/account-type.enum';
import { SuccessResponse } from '../../common/helpers/SuccessResponse';
import { ChatAdminService } from '../services/chat-admin.service';

@Controller('admin/chat')
@UseGuards(AccessTokenGuard)
@Roles(AccountType.ADMIN)
export class ChatAdminController {
  constructor(private readonly chatAdminService: ChatAdminService) {}

  @Get('conversations')
  async getAllConversations(@Query() query: any) {
    const conversations = await this.chatAdminService.getAllConversations(query);
    return new SuccessResponse('Conversations fetched successfully', conversations);
  }

  @Get('rooms')
  async getChatRooms(@Query() query: any) {
    const rooms = await this.chatAdminService.getChatRooms(query);
    return new SuccessResponse('Chat rooms fetched successfully', rooms);
  }

  @Post('rooms/:roomId/moderate')
  async moderateRoom(@Param('roomId') roomId: string, @Body() body: { action: string; reason?: string }) {
    const result = await this.chatAdminService.moderateRoom(roomId, body);
    return new SuccessResponse('Room moderated successfully', result);
  }

  @Get('stats')
  async getChatStats() {
    const stats = await this.chatAdminService.getChatStats();
    return new SuccessResponse('Chat stats fetched successfully', stats);
  }

  @Patch('conversations/:conversationId/flag')
  async flagConversation(@Param('conversationId') conversationId: string, @Body() body: { reason: string }) {
    const result = await this.chatAdminService.flagConversation(conversationId, body.reason);
    return new SuccessResponse('Conversation flagged successfully', result);
  }
}
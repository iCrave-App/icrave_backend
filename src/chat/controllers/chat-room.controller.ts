import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AccessTokenGuard } from 'src/common/guards/accessToken.guard';
import { SuccessResponse } from 'src/common/helpers/SuccessResponse';
import { AccountType } from 'src/users/enums/account-type.enum';
import { UserDocument } from 'src/users/schemas/user.schema';
import { ChatRoomService } from '../services/chat-room.service';
import { CreateChatRoomDto, JoinChatRoomDto, GetChatRoomsDto } from '../dto';

@Controller('chat/rooms')
@UseGuards(AccessTokenGuard)
export class ChatRoomController {
  constructor(private readonly chatRoomService: ChatRoomService) {}

  @Get()
  @Roles(AccountType.USER)
  async getChatRooms(@Query() query: GetChatRoomsDto) {
    const rooms = await this.chatRoomService.getChatRooms(query);
    return new SuccessResponse('Chat rooms fetched successfully', rooms);
  }

  @Post()
  @Roles(AccountType.USER)
  async createChatRoom(
    @Body() createRoomDto: CreateChatRoomDto,
    @CurrentUser() user: UserDocument
  ) {
    const room = await this.chatRoomService.createChatRoom(createRoomDto, user);
    return new SuccessResponse('Chat room created successfully', room);
  }

  @Post(':roomId/join')
  @Roles(AccountType.USER)
  async joinChatRoom(
    @Param('roomId') roomId: string,
    @CurrentUser() user: UserDocument
  ) {
    const result = await this.chatRoomService.joinChatRoom(roomId, user);
    return new SuccessResponse('Joined chat room successfully', result);
  }

  @Delete(':roomId/leave')
  @Roles(AccountType.USER)
  async leaveChatRoom(
    @Param('roomId') roomId: string,
    @CurrentUser() user: UserDocument
  ) {
    await this.chatRoomService.leaveChatRoom(roomId, user);
    return new SuccessResponse('Left chat room successfully');
  }

  @Get(':roomId')
  @Roles(AccountType.USER)
  async getChatRoom(@Param('roomId') roomId: string) {
    const room = await this.chatRoomService.getChatRoomById(roomId);
    return new SuccessResponse('Chat room fetched successfully', room);
  }

  @Get(':roomId/participants')
  @Roles(AccountType.USER)
  async getChatRoomParticipants(@Param('roomId') roomId: string) {
    const participants = await this.chatRoomService.getChatRoomParticipants(roomId);
    return new SuccessResponse('Participants fetched successfully', participants);
  }

  @Put(':roomId')
  @Roles(AccountType.USER)
  async updateChatRoom(
    @Param('roomId') roomId: string,
    @Body() updateData: Partial<CreateChatRoomDto>,
    @CurrentUser() user: UserDocument
  ) {
    const room = await this.chatRoomService.updateChatRoom(roomId, updateData, user);
    return new SuccessResponse('Chat room updated successfully', room);
  }

  @Delete(':roomId')
  @Roles(AccountType.USER)
  async deleteChatRoom(
    @Param('roomId') roomId: string,
    @CurrentUser() user: UserDocument
  ) {
    await this.chatRoomService.deleteChatRoom(roomId, user);
    return new SuccessResponse('Chat room deleted successfully');
  }
}
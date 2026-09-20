import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { FileSystemStoredFile, FormDataRequest } from 'nestjs-form-data';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { Roles } from 'src/common/decorators/roles.decorator';
import { IFilterDto } from 'src/common/dto/filter.dto';
import { AccessTokenGuard } from 'src/common/guards/accessToken.guard';
import { RolesGuard } from 'src/common/guards/role.guard';
import { SuccessResponse } from 'src/common/helpers/SuccessResponse';
import { AccountType } from 'src/users/enums/account-type.enum';
import { UserDocument } from 'src/users/schemas/user.schema';
import { CreateChatRoomCategoryDto, CreateChatRoomDto, GetChatRoomsDto } from '../dto';
import { ChatRoomService } from '../services';

@Controller('chat-rooms')
export class ChatRoomController {
  constructor(private readonly chatRoomService: ChatRoomService) {}

  // ---- Static routes first (must come before /:chatRoomId to avoid param swallowing) ----

  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(AccountType.USER, AccountType.ADMIN)
  @Get('category')
  async getChatRoomCategories() {
    const response = await this.chatRoomService.getChatRoomCategories();
    return new SuccessResponse('Chat Room Categories Fetched Successfully', response);
  }

  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(AccountType.USER, AccountType.ADMIN)
  @Get('active-stages')
  async getActiveLiveStages() {
    const response = await this.chatRoomService.getActiveLiveStages();
    return new SuccessResponse('Active Live Stages Fetched Successfully', response);
  }

  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(AccountType.USER, AccountType.ADMIN)
  @Get()
  async getChatRooms(
    @Query() payload: GetChatRoomsDto,
    @CurrentUser() user: UserDocument
  ) {
    const chatRooms = await this.chatRoomService.getChatRooms(payload, user);
    return new SuccessResponse('Chat Rooms Fetched Successfully', chatRooms);
  }

  // ---- Mutation routes ----

  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(AccountType.ADMIN)
  @Post('category')
  async createChatRoomCategory(
    @Body() createCategoryDto: CreateChatRoomCategoryDto, 
    @CurrentUser() user: UserDocument
  ) {
    const conversation = await this.chatRoomService.createChatRoomCategory(createCategoryDto, user);
    return new SuccessResponse('Chat Room Category created Successfully', conversation);
  }

  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(AccountType.USER, AccountType.ADMIN)
  @FormDataRequest({ storage: FileSystemStoredFile })
  @Post()
  async createChatRoom(@Body() createChatRoomDto: CreateChatRoomDto, @CurrentUser() user: UserDocument) {
    const conversation = await this.chatRoomService.createChatRoom(createChatRoomDto, user);
    return new SuccessResponse('Chat Room created Successfully', conversation);
  }

  // ---- Live Stage Endpoints ----

  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(AccountType.USER, AccountType.ADMIN)
  @Post(':chatRoomId/stage/start')
  async startLiveStage(
    @Param('chatRoomId') chatRoomId: string,
    @Body('title') title: string,
    @CurrentUser() user: UserDocument,
  ) {
    const result = await this.chatRoomService.startLiveStage(chatRoomId, title, user);
    return new SuccessResponse('Live stage started successfully', result);
  }

  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(AccountType.USER, AccountType.ADMIN)
  @Post(':chatRoomId/stage/end')
  async endLiveStage(
    @Param('chatRoomId') chatRoomId: string,
    @CurrentUser() user: UserDocument,
  ) {
    const result = await this.chatRoomService.endLiveStage(chatRoomId, user);
    return new SuccessResponse('Live stage ended successfully', result);
  }

  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(AccountType.USER, AccountType.ADMIN)
  @Post(':chatRoomId/stage/join')
  async joinLiveStage(
    @Param('chatRoomId') chatRoomId: string,
    @CurrentUser() user: UserDocument,
  ) {
    const result = await this.chatRoomService.joinLiveStage(chatRoomId, user);
    return new SuccessResponse('Joined live stage successfully', result);
  }

  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(AccountType.USER, AccountType.ADMIN)
  @Post(':chatRoomId/stage/leave')
  async leaveLiveStage(
    @Param('chatRoomId') chatRoomId: string,
    @CurrentUser() user: UserDocument,
  ) {
    const result = await this.chatRoomService.leaveLiveStage(chatRoomId, user);
    return new SuccessResponse('Left live stage successfully', result);
  }

  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(AccountType.USER)
  @Post(':chatRoomId/stage/raise-hand')
  async raiseHandLiveStage(
    @Param('chatRoomId') chatRoomId: string,
    @CurrentUser() user: UserDocument,
  ) {
    const result = await this.chatRoomService.raiseHandLiveStage(chatRoomId, user);
    return new SuccessResponse('Hand raised successfully', result);
  }

  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(AccountType.USER, AccountType.ADMIN)
  @Post(':chatRoomId/stage/hand-action')
  async handleHandActionLiveStage(
    @Param('chatRoomId') chatRoomId: string,
    @Body('targetUserId') targetUserId: string,
    @Body('action') action: 'accept' | 'reject' | 'remove_speaker',
    @CurrentUser() user: UserDocument,
  ) {
    const result = await this.chatRoomService.handleHandActionLiveStage(chatRoomId, targetUserId, action, user);
    return new SuccessResponse('Hand action processed successfully', result);
  }

  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(AccountType.USER)
  @Patch(':chatRoomId/stage/mute')
  async toggleStageMute(
    @Param('chatRoomId') chatRoomId: string,
    @Body('isMuted') isMuted: boolean,
    @CurrentUser() user: UserDocument,
  ) {
    const result = await this.chatRoomService.toggleStageMute(chatRoomId, isMuted, user);
    return new SuccessResponse('Mute status updated successfully', result);
  }

  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(AccountType.USER, AccountType.ADMIN)
  @Get(':chatRoomId/stage')
  async getLiveStageInfo(
    @Param('chatRoomId') chatRoomId: string,
    @CurrentUser() user: UserDocument,
  ) {
    const result = await this.chatRoomService.getLiveStageInfo(chatRoomId, user);
    return new SuccessResponse('Live stage info fetched successfully', result);
  }

  // ---- Dynamic /:chatRoomId routes LAST ----

  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(AccountType.USER)
  @Post(':chatRoomId/join')
  async joinChatRoom(
    @Param('chatRoomId') chatRoomId: string,
    @CurrentUser() user: UserDocument, 
  ) {
    await this.chatRoomService.joinChatRoom(chatRoomId, user);
    return new SuccessResponse('You have Joined Successfully');
  }

  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(AccountType.USER)
  @Post(':chatRoomId/leave')
  async leaveChatRoom(
    @Param('chatRoomId') chatRoomId: string,
    @CurrentUser() user: UserDocument, 
  ) {
    await this.chatRoomService.leaveChatRoom(chatRoomId, user);
    return new SuccessResponse('You have left Successfully');
  }

  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(AccountType.USER, AccountType.ADMIN)
  @Get(':chatRoomId')
  async getChatRoomInfo(
    @Param('chatRoomId') chatRoomId: string,
    @CurrentUser() user: UserDocument, 
  ) {
    const chatRoom = await this.chatRoomService.getChatRoomInfo(chatRoomId, user);
    return new SuccessResponse('ChatRoom Fetched Successfully', chatRoom);
  }

  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(AccountType.USER)
  @Get(':chatRoomId/members')
  async getChatRoomMembers(
    @Param('chatRoomId') chatRoomId: string,
    @Query() payload: IFilterDto,
    @CurrentUser() user: UserDocument, 
  ) {
    const members = await this.chatRoomService.getChatRoomMembers(payload, chatRoomId, user);
    return new SuccessResponse('Chat Room Members Fetched Successfully', members);
  }

  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(AccountType.USER)
  @Get(':chatRoomId/trivia')
  async getRoomTrivia(
    @Param('chatRoomId') chatRoomId: string,
    @CurrentUser() user: UserDocument,
  ) {
    const result = await this.chatRoomService.getRoomTrivia(chatRoomId, user);
    return new SuccessResponse('Room trivia fetched successfully', result);
  }

  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(AccountType.USER)
  @Post(':chatRoomId/trivia/answer')
  async answerRoomTrivia(
    @Param('chatRoomId') chatRoomId: string,
    @Body('answerIndex') answerIndex: number,
    @CurrentUser() user: UserDocument,
  ) {
    const result = await this.chatRoomService.answerRoomTrivia(chatRoomId, answerIndex, user);
    return new SuccessResponse('Trivia answer submitted successfully', result);
  }
}

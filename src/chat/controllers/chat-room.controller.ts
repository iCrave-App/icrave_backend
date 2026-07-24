import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { FileSystemStoredFile, FormDataRequest } from 'nestjs-form-data';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { Roles } from 'src/common/decorators/roles.decorator';
import { IFilterDto } from 'src/common/dto/filter.dto';
import { AccessTokenGuard } from 'src/common/guards/accessToken.guard';
import { SuccessResponse } from 'src/common/helpers/SuccessResponse';
import { AccountType } from 'src/users/enums/account-type.enum';
import { UserDocument } from 'src/users/schemas/user.schema';
import { CreateChatRoomCategoryDto, CreateChatRoomDto, GetChatRoomsDto } from '../dto'
import { ChatRoomService } from '../services';

@Controller('chat-rooms')
export class ChatRoomController {
  constructor(private readonly chatRoomService: ChatRoomService) {}

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.ADMIN)
  @Post("category")
  async createChatRoomCategory(
    @Body() createCategoryDto: CreateChatRoomCategoryDto, 
    @CurrentUser() user: UserDocument
  ) {
    const conversation = await this.chatRoomService.createChatRoomCategory(createCategoryDto, user);
    return new SuccessResponse('Chat Room Category created Successfully', conversation);
  }

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER, AccountType.ADMIN)
  @FormDataRequest({ storage: FileSystemStoredFile })
  @Post()
  async createChatRoom(@Body() createChatRoomDto: CreateChatRoomDto, @CurrentUser() user: UserDocument) {
    const conversation = await this.chatRoomService.createChatRoom(createChatRoomDto, user);
    return new SuccessResponse('Chat Room created Successfully', conversation);
  }

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  @Post(":chatRoomId/join")
  async joinChatRoom(
    @Param('chatRoomId') chatRoomId: string,
    @CurrentUser() user: UserDocument, 
  ) {
    await this.chatRoomService.joinChatRoom(chatRoomId, user);
    return new SuccessResponse('You have Joined Successfully');
  }

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  @Post(":chatRoomId/leave")
  async leaveChatRoom(
    @Param('chatRoomId') chatRoomId: string,
    @CurrentUser() user: UserDocument, 
  ) {
    await this.chatRoomService.leaveChatRoom(chatRoomId, user);
    return new SuccessResponse('You have left Successfully');
  }

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  @Get()
  async getChatRooms(
    @Query() payload: GetChatRoomsDto,
    @CurrentUser() user: UserDocument
  ) {
    const chatRooms = await this.chatRoomService.getChatRooms(payload, user);
    return new SuccessResponse('Chat Rooms Fetched Successfully', chatRooms);
  }

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER, AccountType.ADMIN)
  @Get("category")
  async getChatRoomCategories() {
    const response = await this.chatRoomService.getChatRoomCategories();
    return new SuccessResponse('Chat Room Categories Fetched Successfully', response);
  }

  @UseGuards(AccessTokenGuard)
  @Get(":chatRoomId")
  @Roles(AccountType.USER)
  async getChatRoomInfo(
    @Param('chatRoomId') chatRoomId: string,
    @CurrentUser() user: UserDocument, 
  ) {
    const chatRoom = await this.chatRoomService.getChatRoomInfo(chatRoomId, user);
    return new SuccessResponse('ChatRoom Fetched Successfully', chatRoom);
  }

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  @Get(":chatRoomId/members")
  async getMessages(
    @Param('chatRoomId') chatRoomId: string,
    @Query() payload: IFilterDto,
    @CurrentUser() user: UserDocument, 
  ) {
    const members = await this.chatRoomService.getChatRoomMembers(payload, chatRoomId, user);
    return new SuccessResponse('Chat Room Members Fetched Successfully', members);
  }

}

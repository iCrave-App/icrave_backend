import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AccessTokenGuard } from 'src/common/guards/accessToken.guard';
import { SuccessResponse } from 'src/common/helpers/SuccessResponse';
import { RTCTokenDto, UpdatePushTokenDto } from './dto';
import { CompleteUserProfileDto } from './dto/complete-user-profile.dto';
import { AccountType } from './enums/account-type.enum';
import { UserDocument } from './schemas/user.schema';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
  ) {}

  @UseGuards(AccessTokenGuard)
  @Get("/single/:id")
  async getSingleUser(@Param("id") id: string) {
    const user = await this.usersService.findById(id);
    return new SuccessResponse('User Fetched Successfully', user);
  }

  @UseGuards(AccessTokenGuard)
  @Get("/profile")
  async getProfile(@CurrentUser() user: UserDocument) {
    const profile = await this.usersService.getUserProfile(user);
    return new SuccessResponse('Profile Fetched Successfully', profile);
  }

  @UseGuards(AccessTokenGuard)
  @Get("/token")
  async getToken(@CurrentUser() user: UserDocument) {
    const profile = await this.usersService.getToken(user);
    return new SuccessResponse('Token Fetched Successfully', profile);
  }

  @UseGuards(AccessTokenGuard)
  @Get("/token/rtm")
  async getRtmToken(@CurrentUser() user: UserDocument) {
    const profile = await this.usersService.generateRtmToken(user);
    return new SuccessResponse('RTM Token Fetched Successfully', profile);
  }

  @UseGuards(AccessTokenGuard)
  @Get("/token/rtc")
  async getRtcToken(@CurrentUser() user: UserDocument, @Query() payload: RTCTokenDto) {
    const profile = await this.usersService.generateRtcToken(user, payload.receiverId);
    return new SuccessResponse('RTC Token Fetched Successfully', profile);
  }

  @UseGuards(AccessTokenGuard)
  @Delete()
  async deleteAccount(@CurrentUser() user: UserDocument) {
    const profile = await this.usersService.deleteAccount(user);
    return new SuccessResponse('Account Deleted Successfully', profile);
  }

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.ADMIN)
  @Patch(":id/status")
  async deactivateUser(@Param("id") id: string) {
    const user = await this.usersService.toggleUserAccountStatus(id);
    return new SuccessResponse('User Status Toggled Successfully', user);
  }

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  @Post("/profile")
  async completeUserProfile(@CurrentUser() user: UserDocument, @Body() data: CompleteUserProfileDto) {
    const response = await this.usersService.completeUserProfile(user, data)
    return new SuccessResponse('User Profile Completed Successfully', response);
  }

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER)
  @Patch("/pushToken")
  async updatePushToken(@CurrentUser() user: UserDocument, @Body() payload: UpdatePushTokenDto) {
    const profile = await this.usersService.updatePushToken(user, payload)
    return new SuccessResponse('Push Token Updated Successfully', profile);
  }
}

import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AccessTokenGuard } from 'src/common/guards/accessToken.guard';
import { SuccessResponse } from 'src/common/helpers/SuccessResponse';
import { RTCTokenDto, UpdatePushTokenDto } from '../dto';
import { AccountType } from '../enums';
import { UserDocument } from '../schemas/user.schema';
import { UsersService } from '../services';
import { NotificationPreferenceService } from '../services/notification-preference.service';

@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly notificationPreferenceService: NotificationPreferenceService,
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
    const profile = await this.usersService.generateRtcToken(user, payload.receiverId, payload.channelName);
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
  @Patch("/pushToken")
  async updatePushToken(@CurrentUser() user: UserDocument, @Body() payload: UpdatePushTokenDto) {
    const profile = await this.usersService.updatePushToken(user, payload)
    return new SuccessResponse('Push Token Updated Successfully', profile);
  }

  @Post("/seed")
  async seedData() {
    // const profile = await this.usersService.seedDummyData()
    return new SuccessResponse('Data Seeded Successfully');
  }

  // @Post("/seed/notification-settings")
  // async seedNotificationSettings() {
  //   await this.notificationPreferenceService.seedNotificationSettings();
  //   return new SuccessResponse('Notification Settings Seeded Successfully');
  // }

  // @Post("/migrate/notification-preferences")
  // async migrateNotificationPreferences() {
  //   const users = await this.usersService.findAllUsers();
  //   let migratedCount = 0;
    
  //   for (const user of users) {
  //     try {
  //       await this.notificationPreferenceService.createDefaultPreferencesForUser(user._id);
  //       migratedCount++;
  //     } catch (error) {
  //       // Skip users who already have preferences
  //     }
  //   }
    
  //   return new SuccessResponse(`Migration completed. ${migratedCount} users migrated.`);
  // }
}

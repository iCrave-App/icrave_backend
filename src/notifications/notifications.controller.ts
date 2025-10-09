import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AccessTokenGuard } from 'src/common/guards/accessToken.guard';
import { SuccessResponse } from 'src/common/helpers/SuccessResponse';
import { AccountType } from 'src/users/enums';
import { UserDocument } from 'src/users/schemas';
import { GetNotificationsDto } from './dto';
import { SendNotificationDto } from './dto/send-notification.dto';
import { NotificationsService } from './notifications.service';
import { PushNotificationService } from './push-notification.service';

@Controller('notifications')
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly pushNotificationService: PushNotificationService
  ) {}

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER, AccountType.ADMIN)
  @Get()
  async getNotifications(
    @CurrentUser() user: UserDocument, 
    @Query() payload: GetNotificationsDto
  ) {
    const response = await this.notificationsService.getNotifications(user._id.toString(), payload);
    return new SuccessResponse('Notifications Fetched Successfully', response);
  }

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER, AccountType.ADMIN)
  @Get("count")
  async getUnreadNotificationsCount(@CurrentUser() user: UserDocument) {
    const response = await this.notificationsService.getUnreadNotificationsCount(user._id.toString());
    return new SuccessResponse('Unread Notification Count Successfully', response);
  }

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER, AccountType.ADMIN)
  @Patch("all")
  async markAllNotificationsAsRead(@CurrentUser() user: UserDocument) {
    const response = await this.notificationsService.markAllNotificationAsRead(user._id.toString());
    return new SuccessResponse('All Notifications Marked as Read Successfully', response);
  }

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.USER, AccountType.ADMIN)
  @Patch(":id")
  async markNotificationAsRead(
    @Param("id") id: string,
    @CurrentUser() user: UserDocument
  ) {
    const response = await this.notificationsService.markNotificationAsRead(id, user._id.toString());
    return new SuccessResponse('Notification Marked as Read Successfully', response);
  }

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.ADMIN)
  @Post('send')
  async sendPushNotification(@Body() payload: SendNotificationDto) {
    await this.pushNotificationService.sendPushNotificationWithPreference({
      ...payload,
      data: payload.data || {}
    });
    return new SuccessResponse('Push notification sent successfully');
  }
}

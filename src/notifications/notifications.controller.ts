import { Controller, Get, Param, Patch, Query, UseGuards, Post, Body } from '@nestjs/common';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AccessTokenGuard } from 'src/common/guards/accessToken.guard';
import { SuccessResponse } from 'src/common/helpers/SuccessResponse';
import { AccountType } from 'src/users/enums';
import { UserDocument } from 'src/users/schemas';
import { GetNotificationsDto } from './dto';
import { NotificationsService } from './notifications.service';
import { SendPushNotificationDto, BulkPushNotificationDto } from './dto/send-push-notification.dto';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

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
  @Post('push/send')
  async sendPushNotification(@Body() dto: SendPushNotificationDto) {
    if (dto.userId) {
      await this.notificationsService.sendPushNotificationToUser(dto.userId, dto);
    } else if (dto.userIds) {
      await this.notificationsService.sendBulkPushNotification({
        ...dto,
        userIds: dto.userIds
      });
    }
    return new SuccessResponse('Push notification sent successfully');
  }

  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.ADMIN)
  @Post('push/bulk')
  async sendBulkPushNotification(@Body() dto: BulkPushNotificationDto) {
    await this.notificationsService.sendBulkPushNotification(dto);
    return new SuccessResponse('Bulk push notifications sent successfully');
  }
}

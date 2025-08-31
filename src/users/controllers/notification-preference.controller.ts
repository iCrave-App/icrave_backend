import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { AccessTokenGuard } from 'src/common/guards/accessToken.guard';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { UserDocument } from '../schemas/user.schema';
import { NotificationPreferenceService } from '../services/notification-preference.service';
import { UpdateNotificationPreferencesDto } from '../dto/update-notification-preferences.dto';
import { SuccessResponse } from 'src/common/helpers/SuccessResponse';

@Controller('notification-preferences')
@UseGuards(AccessTokenGuard)
export class NotificationPreferenceController {
  constructor(private readonly notificationPreferenceService: NotificationPreferenceService) {}

  @Get()
  async getUserNotificationPreferences(@CurrentUser() user: UserDocument) {
    const preferences = await this.notificationPreferenceService.getUserNotificationPreferences(user);
    return new SuccessResponse('User Notification Preferences Fetched Successfully', preferences);
  }

  @Put()
  async updateNotificationPreferences(
    @CurrentUser() user: UserDocument,
    @Body() updateDto: UpdateNotificationPreferencesDto
  ) {
    await this.notificationPreferenceService.updateUserNotificationPreferences(user, updateDto);
    return new SuccessResponse('Notification Preferences Updated Successfully');
  }
}
import { Controller, Get, Patch, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AccessTokenGuard } from 'src/common/guards/accessToken.guard';
import { SuccessResponse } from 'src/common/helpers/SuccessResponse';
import { AccountType } from 'src/users/enums';
import { UserDocument } from 'src/users/schemas';
import { SettingsService } from '../services/settings.service';
import { UpdateNotificationSettingsDto, UpdatePrivacySettingsDto, UpdateSearchSettingsDto, UpdateAppSettingsDto } from '../dto/update-settings.dto';

@ApiTags('Settings')
@Controller('settings')
@UseGuards(AccessTokenGuard)
@Roles(AccountType.USER)
@ApiBearerAuth('JWT-auth')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get()
  @ApiOperation({ summary: 'Get user settings' })
  @ApiResponse({ status: 200, description: 'Settings retrieved successfully' })
  async getUserSettings(@CurrentUser() user: UserDocument) {
    const settings = await this.settingsService.getUserSettings(user._id.toString());
    return new SuccessResponse('Settings retrieved successfully', settings);
  }

  @Patch('notifications')
  @ApiOperation({ summary: 'Update notification settings' })
  @ApiResponse({ status: 200, description: 'Notification settings updated successfully' })
  async updateNotificationSettings(
    @CurrentUser() user: UserDocument,
    @Body() dto: UpdateNotificationSettingsDto
  ) {
    const settings = await this.settingsService.updateNotificationSettings(user._id.toString(), dto);
    return new SuccessResponse('Notification settings updated successfully', settings);
  }

  @Patch('privacy')
  async updatePrivacySettings(
    @CurrentUser() user: UserDocument,
    @Body() dto: UpdatePrivacySettingsDto
  ) {
    const settings = await this.settingsService.updatePrivacySettings(user._id.toString(), dto);
    return new SuccessResponse('Privacy settings updated successfully', settings);
  }

  @Patch('search')
  async updateSearchSettings(
    @CurrentUser() user: UserDocument,
    @Body() dto: UpdateSearchSettingsDto
  ) {
    const settings = await this.settingsService.updateSearchSettings(user._id.toString(), dto);
    return new SuccessResponse('Search settings updated successfully', settings);
  }

  @Patch('app')
  async updateAppSettings(
    @CurrentUser() user: UserDocument,
    @Body() dto: UpdateAppSettingsDto
  ) {
    const settings = await this.settingsService.updateAppSettings(user._id.toString(), dto);
    return new SuccessResponse('App settings updated successfully', settings);
  }

  @Patch('reset')
  async resetToDefaults(@CurrentUser() user: UserDocument) {
    const settings = await this.settingsService.resetToDefaults(user._id.toString());
    return new SuccessResponse('Settings reset to defaults successfully', settings);
  }

  @Get('notifications/preferences')
  async getNotificationPreferences(@CurrentUser() user: UserDocument) {
    const preferences = await this.settingsService.getNotificationPreferences(user._id.toString());
    return new SuccessResponse('Notification preferences retrieved successfully', preferences);
  }
}
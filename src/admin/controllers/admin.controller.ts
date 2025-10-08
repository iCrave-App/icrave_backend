import { Controller, Get, Post, Patch, Body, Query, Param, UseGuards } from '@nestjs/common';
import { AdminService } from '../services/admin.service';
import { AccessTokenGuard } from '../../common/guards/accessToken.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { AccountType } from '../../users/enums/account-type.enum';
import { SuccessResponse } from '../../common/helpers/SuccessResponse';
import { GetStatsDto, GetUsersDto, BanUserDto } from '../dto/admin-stats.dto';

@Controller('admin')
@UseGuards(AccessTokenGuard)
@Roles(AccountType.ADMIN)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('dashboard/stats')
  async getDashboardStats(@Query() query: GetStatsDto) {
    const stats = await this.adminService.getDashboardStats(query);
    return new SuccessResponse('Dashboard stats fetched successfully', stats);
  }

  @Get('users')
  async getAllUsers(@Query() query: GetUsersDto) {
    const users = await this.adminService.getAllUsers(query);
    return new SuccessResponse('Users fetched successfully', users);
  }

  @Post('users/ban')
  async banUser(@Body() banUserDto: BanUserDto) {
    const result = await this.adminService.banUser(banUserDto);
    return new SuccessResponse('User banned successfully', result);
  }

  @Patch('users/:userId/unban')
  async unbanUser(@Param('userId') userId: string) {
    const result = await this.adminService.unbanUser(userId);
    return new SuccessResponse('User unbanned successfully', result);
  }

  @Get('revenue/stats')
  async getRevenueStats(@Query() query: GetStatsDto) {
    const stats = await this.adminService.getRevenueStats(query);
    return new SuccessResponse('Revenue stats fetched successfully', stats);
  }

  @Get('activity/recent')
  async getRecentActivity() {
    const activity = await this.adminService.getRecentActivity();
    return new SuccessResponse('Recent activity fetched successfully', activity);
  }

  @Get('moderation/reports')
  async getModerationReports() {
    const reports = await this.adminService.getModerationReports();
    return new SuccessResponse('Moderation reports fetched successfully', reports);
  }
}
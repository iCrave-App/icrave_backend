import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards, Req, HttpCode, HttpStatus } from '@nestjs/common';
import { AccessTokenGuard } from 'src/common/guards/accessToken.guard';
import { RolesGuard } from 'src/common/guards/role.guard';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AccountType } from 'src/users/enums';
import { SuccessResponse } from 'src/common/helpers/SuccessResponse';
import { AdminService } from '../services/admin.service';
import { Request } from 'express';
import { ChatRoomRepository } from 'src/chat/repositories';
import { MatchService } from 'src/match/services';

@Controller('admin')
@UseGuards(AccessTokenGuard, RolesGuard)
@Roles(AccountType.ADMIN)
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly chatRoomRepository: ChatRoomRepository,
    private readonly matchService: MatchService,
  ) {}

  @Post('audits')
  async createAudit(@Body() payload: any, @Req() req: Request) {
    const ip = req.ip || req.socket.remoteAddress || '127.0.0.1';
    const audit = await this.adminService.createAuditLog({
      ...payload,
      ipAddress: ip,
    });
    return new SuccessResponse('Audit Created Successfully', audit);
  }

  @Get('audits')
  async getAudits() {
    const audits = await this.adminService.getAuditLogs();
    return new SuccessResponse('Audits Fetched Successfully', audits);
  }

  @Get('dashboard/stats')
  async getDashboardStats() {
    const stats = await this.adminService.getDashboardStats();
    return new SuccessResponse('Dashboard Stats Fetched Successfully', stats);
  }

  @Get('activity/recent')
  async getRecentActivity() {
    const activity = await this.adminService.getRecentActivity();
    return new SuccessResponse('Recent Activity Fetched Successfully', activity);
  }

  @Get('users')
  async getUsers(
    @Query('page') page: string = '1',
    @Query('limit') limit: string = '10',
    @Query('search') search?: string,
    @Query('status') status?: string,
  ) {
    const parsedPage = parseInt(page, 10) || 1;
    const parsedLimit = parseInt(limit, 10) || 10;
    const result = await this.adminService.getUsersList(parsedPage, parsedLimit, search, status);
    return new SuccessResponse('Users Fetched Successfully', result);
  }

  @Post('users/ban')
  async banUser(@Body('userId') userId: string, @Body('reason') reason?: string) {
    const result = await this.adminService.banUser(userId, reason);
    return new SuccessResponse('User Banned Successfully', result);
  }

  @Patch('users/:userId/unban')
  async unbanUser(@Param('userId') userId: string) {
    const result = await this.adminService.unbanUser(userId);
    return new SuccessResponse('User Unbanned Successfully', result);
  }

  @Patch('users/:userId/verify')
  async verifyUser(@Param('userId') userId: string) {
    const result = await this.adminService.verifyUser(userId);
    return new SuccessResponse('User Verified Successfully', result);
  }

  @Patch('users/:userId/unverify')
  async unverifyUser(@Param('userId') userId: string) {
    const result = await this.adminService.unverifyUser(userId);
    return new SuccessResponse('User Unverified Successfully', result);
  }

  @Post('users/:userId/verify/reject')
  async rejectUserVerification(@Param('userId') userId: string) {
    const result = await this.adminService.rejectUserVerification(userId);
    return new SuccessResponse('User Verification Rejected Successfully', result);
  }

  @Patch('users/:userId/status')
  async toggleUserStatus(@Param('userId') userId: string) {
    const result = await this.adminService.toggleUserStatus(userId);
    return new SuccessResponse('User Status Toggled Successfully', result);
  }

  @Get('chat/conversations/:conversationId/messages')
  async getConversationMessagesAdmin(
    @Param('conversationId') conversationId: string,
  ) {
    const messages = await this.adminService.getConversationMessages(conversationId);
    return new SuccessResponse('Messages Fetched Successfully', messages);
  }

  @Get('revenue/stats')
  async getRevenueStats() {
    const stats = await this.adminService.getRevenueStats();
    return new SuccessResponse('Revenue Stats Fetched Successfully', stats);
  }

  @Get('moderation/reports')
  async getModerationReports() {
    const reports = await this.adminService.getModerationReports();
    return new SuccessResponse('Moderation Reports Fetched Successfully', reports);
  }

  @Get('blind-dates/pending')
  async getPendingBlindDates() {
    const dates = await this.adminService.getPendingBlindDates();
    return new SuccessResponse('Pending Blind Dates Fetched Successfully', dates);
  }

  @Get('blind-dates/recent')
  async getRecentBlindDates() {
    const dates = await this.adminService.getRecentBlindDates();
    return new SuccessResponse('Recent Blind Dates Fetched Successfully', dates);
  }

  @Get('blind-dates/stats')
  async getBlindDateStats() {
    const stats = await this.adminService.getBlindDateStats();
    return new SuccessResponse('Blind Date Stats Fetched Successfully', stats);
  }

  @Post('blind-dates/create-match')
  async createManualMatch(
    @Body('user1Id') user1Id: string,
    @Body('user2Id') user2Id: string,
    @Body('reason') reason?: string,
  ) {
    const result = await this.matchService.adminMatchUsers(user1Id, user2Id);
    return new SuccessResponse('Manual Match Created Successfully', result);
  }

  @Get('chat/conversations')
  async getConversations() {
    const conversations = await this.adminService.getAllConversations();
    return new SuccessResponse('Conversations Fetched Successfully', conversations);
  }

  @Get('chat/rooms')
  async getChatRooms() {
    const rooms = await this.adminService.getChatRooms();
    return new SuccessResponse('Chat Rooms Fetched Successfully', rooms);
  }

  @Post('chat/rooms/:roomId/moderate')
  @HttpCode(HttpStatus.OK)
  async moderateRoom(
    @Param('roomId') roomId: string,
    @Body('action') action: string,
    @Body('reason') reason?: string,
  ) {
    const updated = await this.chatRoomRepository.findOneAndUpdate(
      { _id: roomId },
      { status: action.toLowerCase() },
    );
    return new SuccessResponse('Room Status Moderated Successfully', updated);
  }
}

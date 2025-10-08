import { Injectable } from '@nestjs/common';
import { UsersService } from '../../users/services/users.service';
import { MatchService } from '../../match/services/match.service';
import { ChatService } from '../../chat/services/chat.service';
import { NotificationsService } from '../../notifications/notifications.service';
import { GetStatsDto, GetUsersDto, BanUserDto } from '../dto/admin-stats.dto';
import { AccountStatus } from '../../users/enums/account-status.enum';

@Injectable()
export class AdminService {
  constructor(
    private readonly usersService: UsersService,
    private readonly matchService: MatchService,
    private readonly chatService: ChatService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async getDashboardStats(query: GetStatsDto) {
    const totalUsers = await this.usersService.getUsersCount();
    const activeUsers = await this.usersService.getUsersCount({ status: AccountStatus.ACTIVE });
    const bannedUsers = await this.usersService.getUsersCount({ status: AccountStatus.BANNED });
    const newUsersToday = await this.usersService.getNewUsersToday();
    
    return {
      totalUsers,
      activeUsers,
      bannedUsers,
      newUsersToday,
      totalMatches: await this.matchService.getTotalMatches(),
      activeMatches: await this.matchService.getActiveMatches(),
      totalMessages: await this.chatService.getTotalMessages(),
      messagesThisMonth: await this.chatService.getMessagesThisMonth(),
    };
  }

  async getAllUsers(query: GetUsersDto) {
    return this.usersService.getAllUsersForAdmin(query);
  }

  async banUser(banUserDto: BanUserDto) {
    return this.usersService.banUser(banUserDto.userId, banUserDto.reason);
  }

  async unbanUser(userId: string) {
    return this.usersService.unbanUser(userId);
  }

  async getRevenueStats(query: GetStatsDto) {
    // Mock revenue data - implement actual revenue tracking
    return {
      totalRevenue: 77100,
      subscriptionRevenue: 52100,
      boostRevenue: 14800,
      giftRevenue: 10200,
      monthlyGrowth: 8.0,
      subscriptionPlans: [
        {
          plan: 'Premium Monthly',
          price: 19.99,
          subscribers: 12450,
          revenue: 248900,
          churnRate: 3.2,
          growth: 8.5,
        },
        {
          plan: 'Premium Annual',
          price: 199.99,
          subscribers: 5670,
          revenue: 1133930,
          churnRate: 1.8,
          growth: 15.2,
        },
      ],
    };
  }

  async getRecentActivity() {
    return [
      {
        id: 1,
        type: 'user_signup',
        message: 'New user signed up',
        time: '2 minutes ago',
        status: 'active',
      },
      {
        id: 2,
        type: 'match_created',
        message: 'New match created',
        time: '5 minutes ago',
        status: 'success',
      },
    ];
  }

  async getModerationReports() {
    // Mock data - implement actual report system
    return [
      {
        id: 1,
        reportType: 'inappropriate_content',
        reportedUser: { name: 'User Name', id: 1 },
        reportedBy: { name: 'Reporter Name', id: 2 },
        reason: 'Inappropriate content',
        description: 'User uploaded inappropriate photos',
        timestamp: new Date().toISOString(),
        status: 'pending',
        severity: 'high',
      },
    ];
  }
}
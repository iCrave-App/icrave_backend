import { Injectable, Logger } from '@nestjs/common';
import { AuditLogRepository } from '../repositories/audit-log.repository';
import { AuditLogDocument } from '../schemas/audit-log.schema';
import { UsersRepository } from 'src/users/repositories';
import { UserMatchRepository, UserReportRepository, BlindDateRequestRepository } from 'src/match/repositories';
import { ConversationRepository, MessageRepository, ChatRoomRepository } from 'src/chat/repositories';
import { Types } from 'mongoose';

@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  constructor(
    private readonly auditLogRepository: AuditLogRepository,
    private readonly usersRepository: UsersRepository,
    private readonly userMatchRepository: UserMatchRepository,
    private readonly userReportRepository: UserReportRepository,
    private readonly blindDateRequestRepository: BlindDateRequestRepository,
    private readonly conversationRepository: ConversationRepository,
    private readonly messageRepository: MessageRepository,
    private readonly chatRoomRepository: ChatRoomRepository,
  ) {}

  async createAuditLog(payload: {
    admin: string;
    action: string;
    details: string;
    module: string;
    ipAddress: string;
    severity?: string;
    status?: string;
  }): Promise<AuditLogDocument> {
    return await this.auditLogRepository.create({
      ...payload,
      severity: payload.severity || 'low',
      status: payload.status || 'success',
    });
  }

  async getAuditLogs(): Promise<AuditLogDocument[]> {
    return await this.auditLogRepository.find({}, { sort: { createdAt: -1 } });
  }

  async getRecentActivity(): Promise<any[]> {
    return await this.getAuditLogs();
  }

  async getUsersList(page: number, limit: number, search?: string, status?: string): Promise<any> {
    const skip = (page - 1) * limit;
    const query: any = { deleted: false };
    
    if (status) {
      query.accountStatus = status;
    }
    if (search) {
      query.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }

    const users = await this.usersRepository.find(query, { skip, limit, sort: { createdAt: -1 } });
    const total = await this.usersRepository.countDocuments(query);
    const pages = Math.ceil(total / limit);

    return {
      users,
      pagination: {
        page,
        limit,
        total,
        pages
      }
    };
  }

  async banUser(userId: string, reason?: string): Promise<any> {
    return await this.usersRepository.findOneAndUpdate(
      { _id: new Types.ObjectId(userId) },
      { accountStatus: 'banned' }
    );
  }

  async unbanUser(userId: string): Promise<any> {
    return await this.usersRepository.findOneAndUpdate(
      { _id: new Types.ObjectId(userId) },
      { accountStatus: 'active' }
    );
  }

  async verifyUser(userId: string): Promise<any> {
    return await this.usersRepository.findOneAndUpdate(
      { _id: new Types.ObjectId(userId) },
      { 
        isVerified: true,
        verificationStatus: 'approved',
        verificationRejectionCount: 0
      }
    );
  }

  async rejectUserVerification(userId: string): Promise<any> {
    const user = await this.usersRepository.findOne({ _id: new Types.ObjectId(userId) });
    if (!user) {
      throw new Error('User not found');
    }

    const nextRejectionCount = (user.verificationRejectionCount || 0) + 1;
    const isSuspended = nextRejectionCount >= 2;

    const update: any = {
      isVerified: false,
      verificationStatus: 'rejected',
      verificationRejectionCount: nextRejectionCount,
    };

    if (isSuspended) {
      update.accountStatus = 'suspended';
    }

    return await this.usersRepository.findOneAndUpdate(
      { _id: new Types.ObjectId(userId) },
      update
    );
  }

  async unverifyUser(userId: string): Promise<any> {
    return await this.usersRepository.findOneAndUpdate(
      { _id: new Types.ObjectId(userId) },
      { 
        isVerified: false,
        verificationStatus: 'none',
        verificationRejectionCount: 0
      }
    );
  }

  async toggleUserStatus(userId: string): Promise<any> {
    const user = await this.usersRepository.findOne({ _id: new Types.ObjectId(userId) });
    if (!user) return null;
    const newStatus = user.accountStatus === 'active' ? 'inactive' : 'active';
    return await this.usersRepository.findOneAndUpdate(
      { _id: new Types.ObjectId(userId) },
      { accountStatus: newStatus }
    );
  }

  async getConversationMessages(conversationId: string): Promise<any[]> {
    return await this.messageRepository.find(
      { conversationId: new Types.ObjectId(conversationId) },
      { sort: { createdAt: 1 } }
    );
  }

  async getDashboardStats(): Promise<any> {
    const totalUsers = await this.usersRepository.countDocuments({ deleted: false });
    const activeUsers = await this.usersRepository.countDocuments({ deleted: false, accountStatus: 'active' });
    const bannedUsers = await this.usersRepository.countDocuments({ deleted: false, accountStatus: 'banned' });

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const newUsersToday = await this.usersRepository.countDocuments({ deleted: false, createdAt: { $gte: startOfDay } });

    const totalMatches = await this.userMatchRepository.countDocuments({});
    const activeMatches = await this.userMatchRepository.countDocuments({ status: 'active' });
    const totalMessages = await this.messageRepository.countDocuments({});

    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);
    const messagesThisMonth = await this.messageRepository.countDocuments({ createdAt: { $gte: startOfMonth } });

    return {
      totalUsers,
      activeUsers,
      bannedUsers,
      newUsersToday,
      totalMatches,
      activeMatches,
      totalMessages,
      messagesThisMonth,
    };
  }

  async getRevenueStats(): Promise<any> {
    return {
      totalRevenue: 14850.50,
      subscriptionRevenue: 9800.00,
      boostRevenue: 3050.50,
      giftRevenue: 2000.00,
      monthlyGrowth: 18.5,
      subscriptionPlans: [
        { plan: "Gold Monthly", price: 19.99, subscribers: 350, revenue: 6996.50, churnRate: 2.1, growth: 12.4 },
        { plan: "Platinum Monthly", price: 29.99, subscribers: 180, revenue: 5398.20, churnRate: 1.5, growth: 18.2 },
        { plan: "Gold Weekly", price: 5.99, subscribers: 250, revenue: 1497.50, churnRate: 4.8, growth: 5.1 }
      ]
    };
  }

  async getModerationReports(): Promise<any[]> {
    return await (this.userReportRepository as any).model
      .find({})
      .populate('reportedUser')
      .populate('reportedBy')
      .sort({ createdAt: -1 })
      .exec();
  }

  async getPendingBlindDates(): Promise<any[]> {
    return await (this.blindDateRequestRepository as any).model
      .find({ status: { $regex: /^PENDING$/i } })
      .populate('requesterId', 'firstName lastName username pictures age address gender')
      .sort({ createdAt: -1 })
      .exec();
  }

  async getRecentBlindDates(): Promise<any[]> {
    return await (this.blindDateRequestRepository as any).model
      .find({ status: { $ne: 'PENDING' } })
      .populate('requesterId', 'firstName lastName username pictures age address gender')
      .sort({ createdAt: -1 })
      .exec();
  }

  async getBlindDateStats(): Promise<any> {
    const total = await this.blindDateRequestRepository.countDocuments({});
    const pending = await this.blindDateRequestRepository.countDocuments({ status: { $regex: /^PENDING$/i } });
    const matchesToday = await this.blindDateRequestRepository.countDocuments({ 
      createdAt: { $gte: new Date(new Date().setHours(0,0,0,0)) } 
    });
    const active = await this.blindDateRequestRepository.countDocuments({ status: { $in: ['MATCHES_SUGGESTED', 'MATCH_SELECTED', 'MATCH_ACCEPTED', 'CONFIRMED', 'PLANNING'] } });
    const completed = await this.blindDateRequestRepository.countDocuments({ status: 'COMPLETED' });
    
    return {
      pendingMatches: pending,
      matchesToday,
      successRate: total > 0 ? Math.round(((completed + active) / total) * 100) : 100,
      activeDates: active
    };
  }

  async getAllConversations(): Promise<any[]> {
    return await this.conversationRepository.find({}, { sort: { updatedAt: -1 } });
  }

  async getChatRooms(): Promise<any[]> {
    return await this.chatRoomRepository.find({}, { sort: { createdAt: -1 } });
  }
}

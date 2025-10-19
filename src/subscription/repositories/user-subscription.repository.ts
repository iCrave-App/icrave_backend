import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AbstractRepository } from '../../common/database/abstract.repository';
import { SubscriptionStatus, UserSubscription, UserSubscriptionDocument } from '../schemas/user-subscription.schema';
import { convertToObjectId } from 'src/common/helpers/helpers';

@Injectable()
export class UserSubscriptionRepository extends AbstractRepository<UserSubscriptionDocument> {
  protected readonly logger = new Logger(UserSubscriptionRepository.name);

  constructor(
    @InjectModel(UserSubscription.name)
    private readonly userSubscriptionModel: Model<UserSubscriptionDocument>,
  ) {
    super(userSubscriptionModel);
  }

  async findByUserId(userId: string): Promise<UserSubscriptionDocument | null> {
    return await this.userSubscriptionModel
      .findOne({ userId })
      .populate('subscriptionPlanId')
      .sort({ createdAt: -1 })
      .exec();
  }

  async findActiveByUserId(userId: string): Promise<UserSubscriptionDocument | null> {
    const now = new Date();
    return await this.userSubscriptionModel
      .findOne({
        userId: convertToObjectId(userId),
        status: SubscriptionStatus.ACTIVE,
        $or: [
          { expiresAt: { $gt: now } },
          { expiresAt: null }
        ]
      })
      .populate('subscriptionPlanId')
      .exec();
  }

  async findByRevenueCatAppUserId(appUserId: string): Promise<UserSubscriptionDocument | null> {
    return this.userSubscriptionModel
      .findOne({ revenueCatAppUserId: appUserId })
      .populate('subscriptionPlanId')
      .exec();
  }

  async findByStatus(status: string): Promise<UserSubscriptionDocument[]> {
    return this.userSubscriptionModel
      .find({ status })
      .populate('subscriptionPlanId')
      .sort({ createdAt: -1 })
      .exec();
  }

  async findExpiredSubscriptions(): Promise<UserSubscriptionDocument[]> {
    const now = new Date();
    return this.userSubscriptionModel
      .find({
        status: 'active',
        expiresAt: { $lt: now }
      })
      .populate('subscriptionPlanId')
      .exec();
  }

  async findExpiringSubscriptions(days: number): Promise<UserSubscriptionDocument[]> {
    const now = new Date();
    const expirationDate = new Date(now.getTime() + (days * 24 * 60 * 60 * 1000));
    
    return this.userSubscriptionModel
      .find({
        status: 'active',
        expiresAt: {
          $gte: now,
          $lte: expirationDate
        }
      })
      .populate('subscriptionPlanId')
      .exec();
  }

  async updateStatus(subscriptionId: string, status: string, additionalData?: Partial<UserSubscription>): Promise<UserSubscriptionDocument | null> {
    const updateData: any = { status };
    
    if (status === 'canceled' && !additionalData?.canceledAt) {
      updateData.canceledAt = new Date();
    }
    
    if (additionalData) {
      Object.assign(updateData, additionalData);
    }

    return this.userSubscriptionModel
      .findByIdAndUpdate(
        subscriptionId,
        updateData,
        { new: true }
      )
      .populate('subscriptionPlanId')
      .exec();
  }

  async extendSubscription(subscriptionId: string, newExpirationDate: Date): Promise<UserSubscriptionDocument | null> {
    return this.userSubscriptionModel
      .findByIdAndUpdate(
        subscriptionId,
        { 
          expiresAt: newExpirationDate,
          status: 'active'
        },
        { new: true }
      )
      .populate('subscriptionPlanId')
      .exec();
  }

  async updateRevenueCatData(subscriptionId: string, revenueCatData: Record<string, any>): Promise<UserSubscriptionDocument | null> {
    return this.userSubscriptionModel
      .findByIdAndUpdate(
        subscriptionId,
        { revenueCatData },
        { new: true }
      )
      .exec();
  }

  async findByUserIds(userIds: string[]): Promise<UserSubscriptionDocument[]> {
    return this.userSubscriptionModel
      .find({ userId: { $in: userIds } })
      .populate('subscriptionPlanId')
      .sort({ createdAt: -1 })
      .exec();
  }

  async findActiveSubscriptionsByPlan(planId: string): Promise<UserSubscriptionDocument[]> {
    const now = new Date();
    return this.userSubscriptionModel
      .find({
        subscriptionPlanId: planId,
        status: 'active',
        $or: [
          { expiresAt: { $gt: now } },
          { expiresAt: null }
        ]
      })
      .populate('subscriptionPlanId')
      .exec();
  }

  async countActiveSubscriptions(): Promise<number> {
    const now = new Date();
    return this.userSubscriptionModel
      .countDocuments({
        status: 'active',
        $or: [
          { expiresAt: { $gt: now } },
          { expiresAt: null }
        ]
      })
      .exec();
  }
}
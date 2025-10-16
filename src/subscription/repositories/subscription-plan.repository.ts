import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AbstractRepository } from '../../common/database/abstract.repository';
import { SubscriptionPlan, SubscriptionPlanDocument } from '../schemas/subscription-plan.schema';

@Injectable()
export class SubscriptionPlanRepository extends AbstractRepository<SubscriptionPlanDocument> {
  protected readonly logger = new Logger(SubscriptionPlanRepository.name);

  constructor(
    @InjectModel(SubscriptionPlan.name)
    private readonly subscriptionPlanModel: Model<SubscriptionPlanDocument>,
  ) {
    super(subscriptionPlanModel);
  }

  async findActivePlans(): Promise<SubscriptionPlanDocument[]> {
    return this.subscriptionPlanModel
      .find({ isActive: true })
      .sort({ displayOrder: 1, createdAt: 1 })
      .exec();
  }

  async findByRevenueCatProductId(productId: string): Promise<SubscriptionPlanDocument | null> {
    return this.subscriptionPlanModel
      .findOne({ revenueCatProductId: productId, isActive: true })
      .exec();
  }

  async findActiveByIds(planIds: string[]): Promise<SubscriptionPlanDocument[]> {
    return this.subscriptionPlanModel
      .find({ 
        _id: { $in: planIds }, 
        isActive: true 
      })
      .sort({ displayOrder: 1 })
      .exec();
  }

  async findAllOrdered(): Promise<SubscriptionPlanDocument[]> {
    return this.subscriptionPlanModel
      .find()
      .sort({ displayOrder: 1, createdAt: 1 })
      .exec();
  }

  async updateDisplayOrder(planId: string, displayOrder: number): Promise<SubscriptionPlanDocument | null> {
    return this.subscriptionPlanModel
      .findByIdAndUpdate(
        planId,
        { displayOrder },
        { new: true }
      )
      .exec();
  }

  async softDelete(planId: string): Promise<SubscriptionPlanDocument | null> {
    return this.subscriptionPlanModel
      .findByIdAndUpdate(
        planId,
        { isActive: false },
        { new: true }
      )
      .exec();
  }

  async restore(planId: string): Promise<SubscriptionPlanDocument | null> {
    return this.subscriptionPlanModel
      .findByIdAndUpdate(
        planId,
        { isActive: true },
        { new: true }
      )
      .exec();
  }
}
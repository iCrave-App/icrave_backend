import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AbstractRepository } from '../../common/database/abstract.repository';
import {
  SubscriptionPlanCategory,
  SubscriptionPlanCategoryDocument,
} from '../schemas/subscription-plan-category.schema';

@Injectable()
export class SubscriptionPlanCategoryRepository extends AbstractRepository<SubscriptionPlanCategoryDocument> {
  protected readonly logger = new Logger(
    SubscriptionPlanCategoryRepository.name,
  );

  constructor(
    @InjectModel(SubscriptionPlanCategory.name)
    private readonly subscriptionPlanCategoryModel: Model<SubscriptionPlanCategoryDocument>,
  ) {
    super(subscriptionPlanCategoryModel);
  }

  async findActiveCategories(): Promise<SubscriptionPlanCategoryDocument[]> {
    return this.subscriptionPlanCategoryModel
      .find({ isActive: true })
      .sort({ displayOrder: 1, createdAt: 1 })
      .exec();
  }

  async findBySlug(
    slug: string,
  ): Promise<SubscriptionPlanCategoryDocument | null> {
    return this.subscriptionPlanCategoryModel
      .findOne({ slug, isActive: true })
      .exec();
  }

  async findActiveByIds(
    categoryIds: string[],
  ): Promise<SubscriptionPlanCategoryDocument[]> {
    return this.subscriptionPlanCategoryModel
      .find({
        _id: { $in: categoryIds },
        isActive: true,
      })
      .sort({ displayOrder: 1 })
      .exec();
  }

  async findAllOrdered(): Promise<SubscriptionPlanCategoryDocument[]> {
    return this.subscriptionPlanCategoryModel
      .find()
      .sort({ displayOrder: 1, createdAt: 1 })
      .exec();
  }

  async updateDisplayOrder(
    categoryId: string,
    displayOrder: number,
  ): Promise<SubscriptionPlanCategoryDocument | null> {
    return this.subscriptionPlanCategoryModel
      .findByIdAndUpdate(categoryId, { displayOrder }, { new: true })
      .exec();
  }

  async softDelete(
    categoryId: string,
  ): Promise<SubscriptionPlanCategoryDocument | null> {
    return this.subscriptionPlanCategoryModel
      .findByIdAndUpdate(categoryId, { isActive: false }, { new: true })
      .exec();
  }

  async restore(
    categoryId: string,
  ): Promise<SubscriptionPlanCategoryDocument | null> {
    return this.subscriptionPlanCategoryModel
      .findByIdAndUpdate(categoryId, { isActive: true }, { new: true })
      .exec();
  }

  async findWithPlanCounts(isActive?: string): Promise<any[]> {
    const pipeline: any[] = [];

    // Add match stage if isActive filter is provided
    if (isActive !== undefined && isActive !== null) {
      const isActiveBoolean = isActive === 'true';
      pipeline.push({
        $match: { isActive: isActiveBoolean },
      });
    }

    pipeline.push(
      // Lookup subscription plans
      {
        $lookup: {
          from: 'subscription_plans',
          localField: '_id',
          foreignField: 'categoryId',
          as: 'plans',
        },
      },
      // Lookup category features with feature details in one go
      {
        $lookup: {
          from: 'category_features',
          let: { categoryId: '$_id' },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ['$categoryId', '$$categoryId'] },
              },
            },
            {
              $lookup: {
                from: 'features',
                localField: 'featureId',
                foreignField: '_id',
                as: 'feature',
              },
            },
            {
              $unwind: '$feature',
            },
            {
              $project: {
                _id: 1,
                isActive: 1,
                accessType: 1,
                limit: 1,
                configuration: 1,
                priority: 1,
                validFrom: 1,
                validUntil: 1,
                createdAt: 1,
                updatedAt: 1,
                feature: {
                  _id: '$feature._id',
                  key: '$feature.key',
                  name: '$feature.name',
                  description: '$feature.description',
                  tier: '$feature.tier',
                  tags: '$feature.tags',
                  metadata: '$feature.metadata',
                  isActive: '$feature.isActive',
                  createdAt: '$feature.createdAt',
                  updatedAt: '$feature.updatedAt',
                },
              },
            },
          ],
          as: 'categoryFeatures',
        },
      },
      // Add computed fields
      {
        $addFields: {
          totalPlans: { $size: '$plans' },
          activePlans: {
            $size: {
              $filter: {
                input: '$plans',
                cond: { $eq: ['$$this.isActive', true] },
              },
            },
          },
          totalFeatures: { $size: '$categoryFeatures' },
          activeFeatures: {
            $size: {
              $filter: {
                input: '$categoryFeatures',
                cond: { $eq: ['$$this.isActive', true] },
              },
            },
          },
          features: {
            $map: {
              input: '$categoryFeatures',
              as: 'cf',
              in: {
                _id: '$$cf.feature._id',
                key: '$$cf.feature.key',
                name: '$$cf.feature.name',
                description: '$$cf.feature.description',
                tier: '$$cf.feature.tier',
                tags: '$$cf.feature.tags',
                metadata: '$$cf.feature.metadata',
                isActive: '$$cf.feature.isActive',
                createdAt: '$$cf.feature.createdAt',
                updatedAt: '$$cf.feature.updatedAt',
                categoryFeatureId: '$$cf._id',
                categoryFeatureIsActive: '$$cf.isActive',
                accessType: '$$cf.accessType',
                limit: '$$cf.limit',
                configuration: '$$cf.configuration',
                priority: '$$cf.priority',
                validFrom: '$$cf.validFrom',
                validUntil: '$$cf.validUntil',
              },
            },
          },
        },
      },
      // Remove the raw categoryFeatures array
      {
        $project: {
          categoryFeatures: 0,
        },
      },
      // Sort the results
      {
        $sort: { displayOrder: 1, createdAt: 1 },
      },
    );

    return this.subscriptionPlanCategoryModel.aggregate(pipeline).exec();
  }

  async checkSlugExists(slug: string, excludeId?: string): Promise<boolean> {
    const query: any = { slug };
    if (excludeId) {
      query._id = { $ne: excludeId };
    }

    const count = await this.subscriptionPlanCategoryModel.countDocuments(
      query,
    );
    return count > 0;
  }

  async checkNameExists(name: string, excludeId?: string): Promise<boolean> {
    const query: any = { name };
    if (excludeId) {
      query._id = { $ne: excludeId };
    }

    const count = await this.subscriptionPlanCategoryModel.countDocuments(
      query,
    );
    return count > 0;
  }
}

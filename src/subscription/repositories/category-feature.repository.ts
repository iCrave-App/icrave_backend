import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AbstractRepository } from '../../common/database/abstract.repository';
import {
  CategoryFeature,
  CategoryFeatureDocument,
} from '../schemas/category-feature.schema';
import { convertToObjectId } from 'src/common/helpers/helpers';

@Injectable()
export class CategoryFeatureRepository extends AbstractRepository<CategoryFeatureDocument> {
  protected readonly logger = new Logger(CategoryFeatureRepository.name);

  constructor(
    @InjectModel(CategoryFeature.name)
    private readonly categoryFeatureModel: Model<CategoryFeatureDocument>,
  ) {
    super(categoryFeatureModel);
  }

  async findByCategoryId(
    categoryId: string,
  ): Promise<CategoryFeatureDocument[]> {
    return this.categoryFeatureModel
      .find({ categoryId, isActive: true })
      .populate('featureId')
      .sort({ priority: 1, createdAt: 1 })
      .exec();
  }

  async findByFeatureId(featureId: string): Promise<CategoryFeatureDocument[]> {
    return this.categoryFeatureModel
      .find({ featureId, isActive: true })
      .populate('categoryId')
      .sort({ priority: 1, createdAt: 1 })
      .exec();
  }

  async findByCategoryAndFeature(
    categoryId: string,
    featureId: string,
  ): Promise<CategoryFeatureDocument | null> {
    return this.categoryFeatureModel
      .findOne({ categoryId: convertToObjectId(categoryId), featureId: convertToObjectId(featureId) })
      .populate(['categoryId', 'featureId'])
      .exec();
  }

  async findActiveByCategoryIds(
    categoryIds: string[],
  ): Promise<CategoryFeatureDocument[]> {
    return this.categoryFeatureModel
      .find({
        categoryId: { $in: categoryIds },
        isActive: true,
      })
      .populate('featureId')
      .sort({ categoryId: 1, priority: 1 })
      .exec();
  }

  async findCategoriesWithFeatures(): Promise<any[]> {
    return this.categoryFeatureModel
      .aggregate([
        {
          $match: { isActive: true },
        },
        {
          $lookup: {
            from: 'subscription_plan_categories',
            localField: 'categoryId',
            foreignField: '_id',
            as: 'category',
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
          $unwind: '$category',
        },
        {
          $unwind: '$feature',
        },
        {
          $match: {
            'category.isActive': true,
            'feature.isActive': true,
          },
        },
        {
          $group: {
            _id: '$categoryId',
            category: { $first: '$category' },
            features: {
              $push: {
                feature: '$feature',
                configuration: '$configuration',
                limit: '$limit',
                accessType: '$accessType',
                priority: '$priority',
              },
            },
          },
        },
        {
          $sort: { 'category.displayOrder': 1, 'category.name': 1 },
        },
      ])
      .exec();
  }

  async checkCategoryFeatureExists(
    categoryId: string,
    featureId: string,
    excludeId?: string,
  ): Promise<boolean> {
    const query: any = { categoryId, featureId };
    if (excludeId) {
      query._id = { $ne: excludeId };
    }

    const count = await this.categoryFeatureModel.countDocuments(query);
    return count > 0;
  }

  async softDeleteByCategoryId(categoryId: string): Promise<void> {
    await this.categoryFeatureModel.updateMany(
      { categoryId },
      { isActive: false },
    );
  }

  async softDeleteByFeatureId(featureId: string): Promise<void> {
    await this.categoryFeatureModel.updateMany(
      { featureId },
      { isActive: false },
    );
  }

  async restoreByCategoryId(categoryId: string): Promise<void> {
    await this.categoryFeatureModel.updateMany(
      { categoryId },
      { isActive: true },
    );
  }
}

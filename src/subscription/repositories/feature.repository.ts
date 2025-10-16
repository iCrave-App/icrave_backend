import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AbstractRepository } from '../../common/database/abstract.repository';
import { Feature, FeatureDocument } from '../schemas/feature.schema';

@Injectable()
export class FeatureRepository extends AbstractRepository<FeatureDocument> {
  protected readonly logger = new Logger(FeatureRepository.name);

  constructor(
    @InjectModel(Feature.name)
    private readonly featureModel: Model<FeatureDocument>,
  ) {
    super(featureModel);
  }

  async findActiveFeatures(): Promise<FeatureDocument[]> {
    return this.featureModel
      .find({ isActive: true })
      .sort({ tier: 1, key: 1 })
      .exec();
  }

  async findByKey(key: string): Promise<FeatureDocument | null> {
    return this.featureModel
      .findOne({ key, isActive: true })
      .exec();
  }

  async findByTier(tier: string): Promise<FeatureDocument[]> {
    return this.featureModel
      .find({ tier, isActive: true })
      .sort({ key: 1 })
      .exec();
  }

  async findByTags(tags: string[]): Promise<FeatureDocument[]> {
    return this.featureModel
      .find({ 
        tags: { $in: tags }, 
        isActive: true 
      })
      .sort({ tier: 1, key: 1 })
      .exec();
  }

  async findActiveByIds(featureIds: string[]): Promise<FeatureDocument[]> {
    return this.featureModel
      .find({ 
        _id: { $in: featureIds }, 
        isActive: true 
      })
      .sort({ tier: 1, key: 1 })
      .exec();
  }

  async findByIds(featureIds: string[]): Promise<FeatureDocument[]> {
    return this.featureModel
      .find({ 
        _id: { $in: featureIds }
      })
      .sort({ tier: 1, key: 1 })
      .exec();
  }

  async checkKeyExists(key: string, excludeId?: string): Promise<boolean> {
    const query: any = { key };
    if (excludeId) {
      query._id = { $ne: excludeId };
    }
    
    const count = await this.featureModel.countDocuments(query);
    return count > 0;
  }

  async softDelete(featureId: string): Promise<FeatureDocument | null> {
    return this.featureModel
      .findByIdAndUpdate(
        featureId,
        { isActive: false },
        { new: true }
      )
      .exec();
  }

  async restore(featureId: string): Promise<FeatureDocument | null> {
    return this.featureModel
      .findByIdAndUpdate(
        featureId,
        { isActive: true },
        { new: true }
      )
      .exec();
  }

  async findWithUsageStats(): Promise<any[]> {
    return this.featureModel.aggregate([
      {
        $lookup: {
          from: 'category_features',
          localField: '_id',
          foreignField: 'featureId',
          as: 'categoryAssociations'
        }
      },
      {
        $addFields: {
          totalCategories: { $size: '$categoryAssociations' },
          activeCategories: {
            $size: {
              $filter: {
                input: '$categoryAssociations',
                cond: { $eq: ['$$this.isActive', true] }
              }
            }
          }
        }
      },
      {
        $project: {
          categoryAssociations: 0
        }
      },
      {
        $sort: { tier: 1, key: 1 }
      }
    ]).exec();
  }
}
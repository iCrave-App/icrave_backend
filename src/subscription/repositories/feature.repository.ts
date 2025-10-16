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

  async findByKey(key: string): Promise<FeatureDocument | null> {
    return this.featureModel
      .findOne({ key, isActive: true })
      .exec();
  }

  async findByKeys(keys: string[]): Promise<FeatureDocument[]> {
    return this.featureModel
      .find({ 
        key: { $in: keys }, 
        isActive: true 
      })
      .exec();
  }

  async findActiveFeatures(): Promise<FeatureDocument[]> {
    return this.featureModel
      .find({ isActive: true })
      .sort({ name: 1 })
      .exec();
  }

  async findByIds(featureIds: string[]): Promise<FeatureDocument[]> {
    return this.featureModel
      .find({ 
        _id: { $in: featureIds }, 
        isActive: true 
      })
      .exec();
  }

  async bulkCreate(features: Partial<Feature>[]) {
    return this.featureModel.insertMany(features);
  }

  async bulkUpdateStatus(featureIds: string[], isActive: boolean): Promise<void> {
    await this.featureModel
      .updateMany(
        { _id: { $in: featureIds } },
        { isActive }
      )
      .exec();
  }

  async findByKeyPattern(pattern: string): Promise<FeatureDocument[]> {
    return this.featureModel
      .find({ 
        key: { $regex: pattern, $options: 'i' },
        isActive: true 
      })
      .exec();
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

  async updateMetadata(featureId: string, metadata: Record<string, any>): Promise<FeatureDocument | null> {
    return this.featureModel
      .findByIdAndUpdate(
        featureId,
        { metadata },
        { new: true }
      )
      .exec();
  }
}
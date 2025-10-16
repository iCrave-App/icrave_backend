import { Injectable, Logger, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { FeatureRepository } from '../../repositories/feature.repository';
import { CategoryFeatureRepository } from '../../repositories/category-feature.repository';
import { CreateFeatureDto } from '../../dto/admin/create-feature.dto';
import { UpdateFeatureDto } from '../../dto/admin/update-feature.dto';
import { FeatureDocument } from '../../schemas/feature.schema';

@Injectable()
export class FeatureAdminService {
  private readonly logger = new Logger(FeatureAdminService.name);

  constructor(
    private readonly featureRepository: FeatureRepository,
    private readonly categoryFeatureRepository: CategoryFeatureRepository,
  ) {}

  /**
   * Create a new feature
   */
  async createFeature(createDto: CreateFeatureDto): Promise<FeatureDocument> {
    this.logger.log('Creating new feature', { key: createDto.key, name: createDto.name });

    // Check if key already exists
    const keyExists = await this.featureRepository.checkKeyExists(createDto.key);
    if (keyExists) {
      throw new ConflictException(`Feature with key "${createDto.key}" already exists`);
    }

    try {
      const feature = await this.featureRepository.create(createDto);
      
      this.logger.log('Successfully created feature', {
        featureId: feature._id,
        key: feature.key,
        name: feature.name,
      });

      return feature;
    } catch (error) {
      this.logger.error('Failed to create feature', {
        key: createDto.key,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Get all features
   */
  async getAllFeatures(): Promise<FeatureDocument[]> {
    return this.featureRepository.find({});
  }

  /**
   * Get all active features
   */
  async getActiveFeatures(): Promise<FeatureDocument[]> {
    return this.featureRepository.findActiveFeatures();
  }

  /**
   * Get features with usage statistics
   */
  async getFeaturesWithUsageStats(): Promise<any[]> {
    return this.featureRepository.findWithUsageStats();
  }

  /**
   * Get a feature by ID
   */
  async getFeatureById(featureId: string): Promise<FeatureDocument> {
    const feature = await this.featureRepository.findById(featureId);
    if (!feature) {
      throw new NotFoundException(`Feature with ID ${featureId} not found`);
    }
    return feature;
  }

  /**
   * Get a feature by key
   */
  async getFeatureByKey(key: string): Promise<FeatureDocument> {
    const feature = await this.featureRepository.findByKey(key);
    if (!feature) {
      throw new NotFoundException(`Feature with key "${key}" not found`);
    }
    return feature;
  }

  /**
   * Get features by tier
   */
  async getFeaturesByTier(tier: string): Promise<FeatureDocument[]> {
    return this.featureRepository.findByTier(tier);
  }

  /**
   * Get features by tags
   */
  async getFeaturesByTags(tags: string[]): Promise<FeatureDocument[]> {
    return this.featureRepository.findByTags(tags);
  }

  /**
   * Update a feature
   */
  async updateFeature(
    featureId: string,
    updateDto: UpdateFeatureDto,
  ): Promise<FeatureDocument> {
    this.logger.log('Updating feature', { featureId, updates: Object.keys(updateDto) });

    const existingFeature = await this.getFeatureById(featureId);

    // Check if key is being updated and if it conflicts
    if (updateDto.key && updateDto.key !== existingFeature.key) {
      const keyExists = await this.featureRepository.checkKeyExists(updateDto.key, featureId);
      if (keyExists) {
        throw new ConflictException(`Feature with key "${updateDto.key}" already exists`);
      }
    }

    try {
      await this.featureRepository.findOneAndUpdate({ _id: featureId }, updateDto);
      const updatedFeature = await this.featureRepository.findById(featureId);
      
      this.logger.log('Successfully updated feature', {
        featureId,
        key: updatedFeature.key,
        changes: Object.keys(updateDto),
      });

      return updatedFeature;
    } catch (error) {
      this.logger.error('Failed to update feature', {
        featureId,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Delete a feature (soft delete)
   */
  async deleteFeature(featureId: string): Promise<void> {
    this.logger.log('Deleting feature', { featureId });

    const feature = await this.getFeatureById(featureId);

    // Check if feature is associated with any active categories
    const activeAssociations = await this.categoryFeatureRepository.findByFeatureId(featureId);
    if (activeAssociations.length > 0) {
      throw new BadRequestException(
        `Cannot delete feature "${feature.name}" because it is associated with ${activeAssociations.length} active category/categories. ` +
        'Please remove the associations first.'
      );
    }

    try {
      await this.featureRepository.softDelete(featureId);
      
      this.logger.log('Successfully deleted feature', {
        featureId,
        key: feature.key,
        name: feature.name,
      });
    } catch (error) {
      this.logger.error('Failed to delete feature', {
        featureId,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Restore a soft-deleted feature
   */
  async restoreFeature(featureId: string): Promise<FeatureDocument> {
    this.logger.log('Restoring feature', { featureId });

    const feature = await this.featureRepository.findById(featureId);
    if (!feature) {
      throw new NotFoundException(`Feature with ID ${featureId} not found`);
    }

    if (feature.isActive) {
      throw new BadRequestException('Feature is already active');
    }

    try {
      const restoredFeature = await this.featureRepository.restore(featureId);
      
      this.logger.log('Successfully restored feature', {
        featureId,
        key: restoredFeature.key,
        name: restoredFeature.name,
      });

      return restoredFeature;
    } catch (error) {
      this.logger.error('Failed to restore feature', {
        featureId,
        error: error.message,
      });
      throw error;
    }
  }
}
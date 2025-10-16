import { Injectable, Logger, ConflictException, NotFoundException, BadRequestException } from '@nestjs/common';
import { FeatureRepository } from '../../repositories/feature.repository';
import { PlanFeatureRepository } from '../../repositories/plan-feature.repository';
import { CreateFeatureDto, UpdateFeatureDto } from '../../dto/admin';
import { Feature, FeatureDocument } from '../../schemas/feature.schema';

@Injectable()
export class FeatureAdminService {
  private readonly logger = new Logger(FeatureAdminService.name);

  constructor(
    private readonly featureRepository: FeatureRepository,
    private readonly planFeatureRepository: PlanFeatureRepository,
  ) {}

  async createFeature(dto: CreateFeatureDto): Promise<FeatureDocument> {
    this.logger.log(`Creating feature: ${dto.key}`);

    // Check for duplicate key
    const existingByKey = await this.featureRepository.findOne({ key: dto.key });
    if (existingByKey) {
      throw new ConflictException(`Feature with key '${dto.key}' already exists`);
    }

    try {
      const feature = await this.featureRepository.create(dto);
      this.logger.log(`Successfully created feature: ${feature._id}`);
      return feature;
    } catch (error) {
      this.logger.error(`Failed to create feature: ${error.message}`, error.stack);
      
      // Handle MongoDB duplicate key errors
      if (error.code === 11000) {
        const field = Object.keys(error.keyPattern || {})[0];
        throw new ConflictException(`Feature with this ${field} already exists`);
      }
      
      throw error;
    }
  }

  async updateFeature(id: string, dto: UpdateFeatureDto): Promise<FeatureDocument> {
    this.logger.log(`Updating feature: ${id}`);

    const existingFeature = await this.featureRepository.findById(id);
    if (!existingFeature) {
      throw new NotFoundException(`Feature with ID '${id}' not found`);
    }

    // Check for duplicate key (excluding current feature)
    if (dto.key && dto.key !== existingFeature.key) {
      const existingByKey = await this.featureRepository.findOne({ 
        key: dto.key,
        _id: { $ne: id }
      });
      if (existingByKey) {
        throw new ConflictException(`Feature with key '${dto.key}' already exists`);
      }
    }

    try {
      const updatedFeature = await this.featureRepository.findOneAndUpdate({ _id: id }, dto);
      if (!updatedFeature) {
        throw new NotFoundException(`Feature with ID '${id}' not found`);
      }

      this.logger.log(`Successfully updated feature: ${id}`);
      return updatedFeature as FeatureDocument;
    } catch (error) {
      this.logger.error(`Failed to update feature: ${error.message}`, error.stack);
      
      // Handle MongoDB duplicate key errors
      if (error.code === 11000) {
        const field = Object.keys(error.keyPattern || {})[0];
        throw new ConflictException(`Feature with this ${field} already exists`);
      }
      
      throw error;
    }
  }

  async deleteFeature(id: string): Promise<void> {
    this.logger.log(`Soft deleting feature: ${id}`);

    const existingFeature = await this.featureRepository.findById(id);
    if (!existingFeature) {
      throw new NotFoundException(`Feature with ID '${id}' not found`);
    }

    // Check if feature is associated with any active plans
    const activePlanFeatures = await this.planFeatureRepository.find({
      featureId: id,
      isActive: true
    });

    if (activePlanFeatures.length > 0) {
      throw new BadRequestException(
        `Cannot delete feature that is associated with ${activePlanFeatures.length} active plan(s). ` +
        'Please remove the feature from all plans first.'
      );
    }

    // Perform soft delete
    await this.featureRepository.softDelete(id);
    this.logger.log(`Successfully soft deleted feature: ${id}`);
  }

  async getFeature(id: string): Promise<FeatureDocument> {
    this.logger.log(`Retrieving feature: ${id}`);

    const feature = await this.featureRepository.findById(id);
    if (!feature) {
      throw new NotFoundException(`Feature with ID '${id}' not found`);
    }

    return feature;
  }

  async getAllFeatures(includeInactive: boolean = false): Promise<FeatureDocument[]> {
    this.logger.log(`Retrieving all features (includeInactive: ${includeInactive})`);

    if (includeInactive) {
      return this.featureRepository.find({});
    } else {
      return this.featureRepository.findActiveFeatures();
    }
  }

  async getFeatureByKey(key: string): Promise<FeatureDocument> {
    this.logger.log(`Retrieving feature by key: ${key}`);

    const feature = await this.featureRepository.findByKey(key);
    if (!feature) {
      throw new NotFoundException(`Feature with key '${key}' not found`);
    }

    return feature;
  }

  async activateFeature(id: string): Promise<FeatureDocument> {
    this.logger.log(`Activating feature: ${id}`);

    const feature = await this.featureRepository.restore(id);
    if (!feature) {
      throw new NotFoundException(`Feature with ID '${id}' not found`);
    }

    this.logger.log(`Successfully activated feature: ${id}`);
    return feature;
  }

  async deactivateFeature(id: string): Promise<FeatureDocument> {
    this.logger.log(`Deactivating feature: ${id}`);

    const existingFeature = await this.featureRepository.findById(id);
    if (!existingFeature) {
      throw new NotFoundException(`Feature with ID '${id}' not found`);
    }

    // Check if feature is associated with any active plans
    const activePlanFeatures = await this.planFeatureRepository.find({
      featureId: id,
      isActive: true
    });

    if (activePlanFeatures.length > 0) {
      this.logger.warn(`Deactivating feature ${id} that is associated with ${activePlanFeatures.length} active plan(s)`);
      // Optionally, you could also deactivate the plan-feature associations
      // await this.planFeatureRepository.bulkUpdateStatus([id], false);
    }

    const feature = await this.featureRepository.softDelete(id);
    if (!feature) {
      throw new NotFoundException(`Feature with ID '${id}' not found`);
    }

    this.logger.log(`Successfully deactivated feature: ${id}`);
    return feature;
  }

  async bulkCreateFeatures(features: CreateFeatureDto[]): Promise<FeatureDocument[]> {
    this.logger.log(`Bulk creating ${features.length} features`);

    // Validate unique keys
    const keys = features.map(f => f.key);
    const uniqueKeys = new Set(keys);
    if (keys.length !== uniqueKeys.size) {
      throw new BadRequestException('Duplicate feature keys found in bulk create request');
    }

    // Check for existing keys
    const existingFeatures = await this.featureRepository.findByKeys(keys);
    if (existingFeatures.length > 0) {
      const existingKeys = existingFeatures.map(f => f.key);
      throw new ConflictException(`Features with keys already exist: ${existingKeys.join(', ')}`);
    }

    try {
      const createdFeatures = await this.featureRepository.bulkCreate(features);
      this.logger.log(`Successfully bulk created ${createdFeatures.length} features`);
      return createdFeatures as FeatureDocument[];
    } catch (error) {
      this.logger.error(`Failed to bulk create features: ${error.message}`, error.stack);
      
      // Handle MongoDB duplicate key errors
      if (error.code === 11000) {
        throw new ConflictException('One or more features with duplicate keys already exist');
      }
      
      throw error;
    }
  }

  async bulkUpdateFeatureStatus(featureIds: string[], isActive: boolean): Promise<void> {
    this.logger.log(`Bulk updating status for ${featureIds.length} features to ${isActive}`);

    // Validate that all features exist
    const existingFeatures = await this.featureRepository.findByIds(featureIds);
    if (existingFeatures.length !== featureIds.length) {
      const existingIds = existingFeatures.map(f => f._id.toString());
      const missingIds = featureIds.filter(id => !existingIds.includes(id));
      throw new NotFoundException(`Features not found: ${missingIds.join(', ')}`);
    }

    if (!isActive) {
      // Check if any features are associated with active plans
      const activePlanFeatures = await this.planFeatureRepository.find({
        featureId: { $in: featureIds },
        isActive: true
      });

      if (activePlanFeatures.length > 0) {
        const associatedFeatureIds = [...new Set(activePlanFeatures.map(pf => pf.featureId.toString()))];
        this.logger.warn(`Deactivating features that are associated with active plans: ${associatedFeatureIds.join(', ')}`);
      }
    }

    await this.featureRepository.bulkUpdateStatus(featureIds, isActive);
    this.logger.log(`Successfully bulk updated status for ${featureIds.length} features`);
  }

  async searchFeatures(searchTerm: string): Promise<FeatureDocument[]> {
    this.logger.log(`Searching features with term: ${searchTerm}`);

    // Search by key pattern (case-insensitive)
    const features = await this.featureRepository.findByKeyPattern(searchTerm);
    
    // Also search by name and description
    const additionalFeatures = await this.featureRepository.find({
      $or: [
        { name: { $regex: searchTerm, $options: 'i' } },
        { description: { $regex: searchTerm, $options: 'i' } }
      ],
      isActive: true
    });

    // Combine and deduplicate results
    const allFeatures = [...features, ...additionalFeatures];
    const uniqueFeatures = allFeatures.filter((feature, index, self) => 
      index === self.findIndex(f => f._id.toString() === feature._id.toString())
    );

    return uniqueFeatures;
  }
}
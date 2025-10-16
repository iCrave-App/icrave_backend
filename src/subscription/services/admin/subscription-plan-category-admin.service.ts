import { Injectable, Logger, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { Types } from 'mongoose';
import { SubscriptionPlanCategoryRepository } from '../../repositories/subscription-plan-category.repository';
import { SubscriptionPlanRepository } from '../../repositories/subscription-plan.repository';
import { CategoryFeatureRepository } from '../../repositories/category-feature.repository';
import { FeatureRepository } from '../../repositories/feature.repository';
import { CreateSubscriptionPlanCategoryDto } from '../../dto/admin/create-subscription-plan-category.dto';
import { UpdateSubscriptionPlanCategoryDto } from '../../dto/admin/update-subscription-plan-category.dto';
import { SubscriptionPlanCategoryDocument } from '../../schemas/subscription-plan-category.schema';
import { CategoryFeatureDocument } from '../../schemas/category-feature.schema';

@Injectable()
export class SubscriptionPlanCategoryAdminService {
  private readonly logger = new Logger(SubscriptionPlanCategoryAdminService.name);

  constructor(
    private readonly categoryRepository: SubscriptionPlanCategoryRepository,
    private readonly planRepository: SubscriptionPlanRepository,
    private readonly categoryFeatureRepository: CategoryFeatureRepository,
    private readonly featureRepository: FeatureRepository,
  ) {}

  /**
   * Create a new subscription plan category
   */
  async createCategory(createDto: CreateSubscriptionPlanCategoryDto): Promise<SubscriptionPlanCategoryDocument> {
    this.logger.log('Creating new subscription plan category', { name: createDto.name, slug: createDto.slug });

    // Check if name already exists
    const nameExists = await this.categoryRepository.checkNameExists(createDto.name);
    if (nameExists) {
      throw new ConflictException(`Category with name "${createDto.name}" already exists`);
    }

    // Check if slug already exists
    const slugExists = await this.categoryRepository.checkSlugExists(createDto.slug);
    if (slugExists) {
      throw new ConflictException(`Category with slug "${createDto.slug}" already exists`);
    }

    // Prepare feature data for validation and creation
    const featureData = this.prepareFeatureData(createDto);
    
    // Validate features if provided
    if (featureData.length > 0) {
      await this.validateFeatures(featureData);
    }

    try {
      // Extract features from DTO before creating category
      const { features, featureIds, ...categoryData } = createDto;
      
      const category = await this.categoryRepository.create(categoryData);
      
      // Create category-feature associations if features were provided
      if (featureData.length > 0) {
        await this.createCategoryFeatures(category._id.toString(), featureData);
        this.logger.log(`Created ${featureData.length} feature associations for category`, {
          categoryId: category._id,
          featureCount: featureData.length,
        });
      }
      
      this.logger.log('Successfully created subscription plan category', {
        categoryId: category._id,
        name: category.name,
        slug: category.slug,
        featuresCount: featureData.length,
      });

      return category;
    } catch (error) {
      this.logger.error('Failed to create subscription plan category', {
        name: createDto.name,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Get all subscription plan categories
   */
  async getAllCategories(isActive?: string): Promise<SubscriptionPlanCategoryDocument[]> {
    if (isActive === 'true') {
      return this.categoryRepository.findActiveCategories();
    } else if (isActive === 'false') {
      return this.categoryRepository.find({ isActive: false });
    }
    return this.categoryRepository.findAllOrdered();
  }

  /**
   * Get all active subscription plan categories
   */
  async getActiveCategories(): Promise<SubscriptionPlanCategoryDocument[]> {
    return this.categoryRepository.findActiveCategories();
  }

  /**
   * Get categories with plan counts
   */
  async getCategoriesWithPlanCounts(isActive?: string): Promise<any[]> {
    return this.categoryRepository.findWithPlanCounts(isActive);
  }

  /**
   * Get a subscription plan category by ID
   */
  async getCategoryById(categoryId: string): Promise<SubscriptionPlanCategoryDocument> {
    const category = await this.categoryRepository.findById(categoryId);
    if (!category) {
      throw new NotFoundException(`Subscription plan category with ID ${categoryId} not found`);
    }
    return category;
  }

  /**
   * Get a subscription plan category by slug
   */
  async getCategoryBySlug(slug: string): Promise<SubscriptionPlanCategoryDocument> {
    const category = await this.categoryRepository.findBySlug(slug);
    if (!category) {
      throw new NotFoundException(`Subscription plan category with slug "${slug}" not found`);
    }
    return category;
  }

  /**
   * Update a subscription plan category
   */
  async updateCategory(
    categoryId: string,
    updateDto: UpdateSubscriptionPlanCategoryDto,
  ): Promise<SubscriptionPlanCategoryDocument> {
    this.logger.log('Updating subscription plan category', { categoryId, updates: Object.keys(updateDto) });

    const existingCategory = await this.getCategoryById(categoryId);

    // Check if name is being updated and if it conflicts
    if (updateDto.name && updateDto.name !== existingCategory.name) {
      const nameExists = await this.categoryRepository.checkNameExists(updateDto.name, categoryId);
      if (nameExists) {
        throw new ConflictException(`Category with name "${updateDto.name}" already exists`);
      }
    }

    // Check if slug is being updated and if it conflicts
    if (updateDto.slug && updateDto.slug !== existingCategory.slug) {
      const slugExists = await this.categoryRepository.checkSlugExists(updateDto.slug, categoryId);
      if (slugExists) {
        throw new ConflictException(`Category with slug "${updateDto.slug}" already exists`);
      }
    }

    try {
      await this.categoryRepository.findOneAndUpdate({ _id: categoryId }, updateDto);
      const updatedCategory = await this.categoryRepository.findById(categoryId);
      
      this.logger.log('Successfully updated subscription plan category', {
        categoryId,
        name: updatedCategory.name,
        changes: Object.keys(updateDto),
      });

      return updatedCategory;
    } catch (error) {
      this.logger.error('Failed to update subscription plan category', {
        categoryId,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Delete a subscription plan category (soft delete)
   */
  async deleteCategory(categoryId: string): Promise<void> {
    this.logger.log('Deleting subscription plan category', { categoryId });

    const category = await this.getCategoryById(categoryId);

    // Check if category has active plans
    const activePlans = await this.planRepository.findActivePlansByCategory(categoryId);
    if (activePlans.length > 0) {
      throw new BadRequestException(
        `Cannot delete category "${category.name}" because it has ${activePlans.length} active subscription plan(s). ` +
        'Please move or deactivate the plans first.'
      );
    }

    try {
      await this.categoryRepository.softDelete(categoryId);
      
      this.logger.log('Successfully deleted subscription plan category', {
        categoryId,
        name: category.name,
      });
    } catch (error) {
      this.logger.error('Failed to delete subscription plan category', {
        categoryId,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Restore a soft-deleted subscription plan category
   */
  async restoreCategory(categoryId: string): Promise<SubscriptionPlanCategoryDocument> {
    this.logger.log('Restoring subscription plan category', { categoryId });

    const category = await this.categoryRepository.findById(categoryId);
    if (!category) {
      throw new NotFoundException(`Subscription plan category with ID ${categoryId} not found`);
    }

    if (category.isActive) {
      throw new BadRequestException('Category is already active');
    }

    try {
      const restoredCategory = await this.categoryRepository.restore(categoryId);
      
      this.logger.log('Successfully restored subscription plan category', {
        categoryId,
        name: restoredCategory.name,
      });

      return restoredCategory;
    } catch (error) {
      this.logger.error('Failed to restore subscription plan category', {
        categoryId,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Update display order of categories
   */
  async updateCategoryOrder(categoryId: string, displayOrder: number): Promise<SubscriptionPlanCategoryDocument> {
    this.logger.log('Updating category display order', { categoryId, displayOrder });

    const category = await this.getCategoryById(categoryId);

    try {
      const updatedCategory = await this.categoryRepository.updateDisplayOrder(categoryId, displayOrder);
      
      this.logger.log('Successfully updated category display order', {
        categoryId,
        name: category.name,
        newOrder: displayOrder,
      });

      return updatedCategory;
    } catch (error) {
      this.logger.error('Failed to update category display order', {
        categoryId,
        displayOrder,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Get subscription plans grouped by category
   */
  async getPlansGroupedByCategory(): Promise<any[]> {
    return this.planRepository.findActivePlansGroupedByCategory();
  }

  /**
   * Get category with its features
   */
  async getCategoryWithFeatures(categoryId: string): Promise<{
    category: SubscriptionPlanCategoryDocument;
    features: CategoryFeatureDocument[];
  }> {
    const category = await this.getCategoryById(categoryId);
    const features = await this.categoryFeatureRepository.findByCategoryId(categoryId);
    
    return { category, features };
  }

  /**
   * Prepare feature data from DTO (handles both featureIds and features arrays)
   */
  private prepareFeatureData(createDto: CreateSubscriptionPlanCategoryDto): any[] {
    const featureData: any[] = [];

    // Handle simple feature IDs
    if (createDto.featureIds && createDto.featureIds.length > 0) {
      createDto.featureIds.forEach(featureId => {
        featureData.push({
          featureId,
          isActive: true,
          accessType: 'unlimited',
          priority: 0,
        });
      });
    }

    // Handle detailed feature configurations
    if (createDto.features && createDto.features.length > 0) {
      createDto.features.forEach(feature => {
        featureData.push({
          featureId: feature.featureId,
          isActive: feature.isActive ?? true,
          configuration: feature.configuration,
          limit: feature.limit,
          accessType: feature.accessType ?? 'unlimited',
          priority: feature.priority ?? 0,
        });
      });
    }

    return featureData;
  }

  /**
   * Validate features before creating category-feature associations
   */
  private async validateFeatures(features: any[]): Promise<void> {
    const featureIds = features.map(f => f.featureId);
    const uniqueFeatureIds = [...new Set(featureIds)];

    // Check for duplicates
    if (featureIds.length !== uniqueFeatureIds.length) {
      throw new BadRequestException('Duplicate feature IDs found in the request');
    }

    // Validate each feature exists and is active
    for (const featureData of features) {
      const feature = await this.featureRepository.findById(featureData.featureId);
      if (!feature || !feature.isActive) {
        throw new NotFoundException(`Active feature with ID ${featureData.featureId} not found`);
      }
    }
  }

  /**
   * Create category-feature associations
   */
  private async createCategoryFeatures(
    categoryId: string, 
    features: Omit<any, 'categoryId'>[]
  ): Promise<CategoryFeatureDocument[]> {
    const createdFeatures: CategoryFeatureDocument[] = [];

    for (const featureData of features) {
      try {
        const categoryFeature = await this.categoryFeatureRepository.create({
          ...featureData,
          categoryId: new Types.ObjectId(categoryId),
          featureId: new Types.ObjectId(featureData.featureId),
        });
        createdFeatures.push(categoryFeature);
      } catch (error) {
        this.logger.error('Failed to create category-feature association', {
          categoryId,
          featureId: featureData.featureId,
          error: error.message,
        });
        // Continue with other features instead of failing completely
      }
    }

    return createdFeatures;
  }
}
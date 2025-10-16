import { Injectable, Logger, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { Types } from 'mongoose';
import { CategoryFeatureRepository } from '../../repositories/category-feature.repository';
import { SubscriptionPlanCategoryRepository } from '../../repositories/subscription-plan-category.repository';
import { FeatureRepository } from '../../repositories/feature.repository';
import { CreateCategoryFeatureDto } from '../../dto/admin/create-category-feature.dto';
import { UpdateCategoryFeatureDto } from '../../dto/admin/update-category-feature.dto';
import { CategoryFeatureDocument } from '../../schemas/category-feature.schema';

@Injectable()
export class CategoryFeatureAdminService {
  private readonly logger = new Logger(CategoryFeatureAdminService.name);

  constructor(
    private readonly categoryFeatureRepository: CategoryFeatureRepository,
    private readonly categoryRepository: SubscriptionPlanCategoryRepository,
    private readonly featureRepository: FeatureRepository,
  ) {}

  /**
   * Create a new category feature association
   */
  async createCategoryFeature(createDto: CreateCategoryFeatureDto): Promise<CategoryFeatureDocument> {
    this.logger.log('Creating new category feature association', { 
      categoryId: createDto.categoryId, 
      featureId: createDto.featureId 
    });

    // Validate category exists and is active
    const category = await this.categoryRepository.findById(createDto.categoryId);
    if (!category || !category.isActive) {
      throw new NotFoundException(`Active category with ID ${createDto.categoryId} not found`);
    }

    // Validate feature exists and is active
    const feature = await this.featureRepository.findById(createDto.featureId);
    if (!feature || !feature.isActive) {
      throw new NotFoundException(`Active feature with ID ${createDto.featureId} not found`);
    }

    // Check if association already exists
    const existingAssociation = await this.categoryFeatureRepository.checkCategoryFeatureExists(
      createDto.categoryId, 
      createDto.featureId
    );
    if (existingAssociation) {
      throw new ConflictException(
        `Feature "${feature.name}" is already associated with category "${category.name}"`
      );
    }

    try {
      const categoryFeature = await this.categoryFeatureRepository.create({
        ...createDto,
        categoryId: new Types.ObjectId(createDto.categoryId),
        featureId: new Types.ObjectId(createDto.featureId),
      });
      
      this.logger.log('Successfully created category feature association', {
        categoryFeatureId: categoryFeature._id,
        categoryName: category.name,
        featureName: feature.name,
      });

      return categoryFeature;
    } catch (error) {
      this.logger.error('Failed to create category feature association', {
        categoryId: createDto.categoryId,
        featureId: createDto.featureId,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Get all category feature associations
   */
  async getAllCategoryFeatures(): Promise<CategoryFeatureDocument[]> {
    return this.categoryFeatureRepository.find({});
  }

  /**
   * Get features by category ID
   */
  async getFeaturesByCategory(categoryId: string): Promise<CategoryFeatureDocument[]> {
    const category = await this.categoryRepository.findById(categoryId);
    if (!category) {
      throw new NotFoundException(`Category with ID ${categoryId} not found`);
    }

    return this.categoryFeatureRepository.findByCategoryId(categoryId);
  }

  /**
   * Get categories by feature ID
   */
  async getCategoriesByFeature(featureId: string): Promise<CategoryFeatureDocument[]> {
    const feature = await this.featureRepository.findById(featureId);
    if (!feature) {
      throw new NotFoundException(`Feature with ID ${featureId} not found`);
    }

    return this.categoryFeatureRepository.findByFeatureId(featureId);
  }

  /**
   * Get categories with their features
   */
  async getCategoriesWithFeatures(): Promise<any[]> {
    return this.categoryFeatureRepository.findCategoriesWithFeatures();
  }

  /**
   * Get a specific category feature association
   */
  async getCategoryFeatureById(categoryFeatureId: string): Promise<CategoryFeatureDocument> {
    const categoryFeature = await this.categoryFeatureRepository.findById(categoryFeatureId);
    if (!categoryFeature) {
      throw new NotFoundException(`Category feature association with ID ${categoryFeatureId} not found`);
    }
    return categoryFeature;
  }

  /**
   * Get category feature by category and feature IDs
   */
  async getCategoryFeatureByCategoryAndFeature(
    categoryId: string, 
    featureId: string
  ): Promise<CategoryFeatureDocument> {
    const categoryFeature = await this.categoryFeatureRepository.findByCategoryAndFeature(categoryId, featureId);
    if (!categoryFeature) {
      throw new NotFoundException(
        `Category feature association not found for category ${categoryId} and feature ${featureId}`
      );
    }
    return categoryFeature;
  }

  /**
   * Update a category feature association
   */
  async updateCategoryFeature(
    categoryFeatureId: string,
    updateDto: UpdateCategoryFeatureDto,
  ): Promise<CategoryFeatureDocument> {
    this.logger.log('Updating category feature association', { 
      categoryFeatureId, 
      updates: Object.keys(updateDto) 
    });

    const existingCategoryFeature = await this.getCategoryFeatureById(categoryFeatureId);

    // If updating category or feature, validate they exist and are active
    if (updateDto.categoryId && updateDto.categoryId !== existingCategoryFeature.categoryId.toString()) {
      const category = await this.categoryRepository.findById(updateDto.categoryId);
      if (!category || !category.isActive) {
        throw new NotFoundException(`Active category with ID ${updateDto.categoryId} not found`);
      }
    }

    if (updateDto.featureId && updateDto.featureId !== existingCategoryFeature.featureId.toString()) {
      const feature = await this.featureRepository.findById(updateDto.featureId);
      if (!feature || !feature.isActive) {
        throw new NotFoundException(`Active feature with ID ${updateDto.featureId} not found`);
      }
    }

    // Check for conflicts if updating category or feature
    if (updateDto.categoryId || updateDto.featureId) {
      const categoryId = updateDto.categoryId || existingCategoryFeature.categoryId.toString();
      const featureId = updateDto.featureId || existingCategoryFeature.featureId.toString();
      
      const conflictExists = await this.categoryFeatureRepository.checkCategoryFeatureExists(
        categoryId, 
        featureId, 
        categoryFeatureId
      );
      if (conflictExists) {
        throw new ConflictException('This category-feature association already exists');
      }
    }

    try {
      await this.categoryFeatureRepository.findOneAndUpdate({ _id: categoryFeatureId }, updateDto);
      const updatedCategoryFeature = await this.categoryFeatureRepository.findById(categoryFeatureId);
      
      this.logger.log('Successfully updated category feature association', {
        categoryFeatureId,
        changes: Object.keys(updateDto),
      });

      return updatedCategoryFeature;
    } catch (error) {
      this.logger.error('Failed to update category feature association', {
        categoryFeatureId,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Delete a category feature association (soft delete)
   */
  async deleteCategoryFeature(categoryFeatureId: string): Promise<void> {
    this.logger.log('Deleting category feature association', { categoryFeatureId });

    const categoryFeature = await this.getCategoryFeatureById(categoryFeatureId);

    try {
      await this.categoryFeatureRepository.findOneAndUpdate(
        { _id: categoryFeatureId }, 
        { isActive: false }
      );
      
      this.logger.log('Successfully deleted category feature association', {
        categoryFeatureId,
      });
    } catch (error) {
      this.logger.error('Failed to delete category feature association', {
        categoryFeatureId,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Restore a soft-deleted category feature association
   */
  async restoreCategoryFeature(categoryFeatureId: string): Promise<CategoryFeatureDocument> {
    this.logger.log('Restoring category feature association', { categoryFeatureId });

    const categoryFeature = await this.categoryFeatureRepository.findById(categoryFeatureId);
    if (!categoryFeature) {
      throw new NotFoundException(`Category feature association with ID ${categoryFeatureId} not found`);
    }

    if (categoryFeature.isActive) {
      throw new BadRequestException('Category feature association is already active');
    }

    try {
      await this.categoryFeatureRepository.findOneAndUpdate(
        { _id: categoryFeatureId }, 
        { isActive: true }
      );
      const restoredCategoryFeature = await this.categoryFeatureRepository.findById(categoryFeatureId);
      
      this.logger.log('Successfully restored category feature association', {
        categoryFeatureId,
      });

      return restoredCategoryFeature;
    } catch (error) {
      this.logger.error('Failed to restore category feature association', {
        categoryFeatureId,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Bulk delete category features by category ID
   */
  async deleteCategoryFeaturesByCategory(categoryId: string): Promise<void> {
    this.logger.log('Bulk deleting category features by category', { categoryId });

    try {
      await this.categoryFeatureRepository.softDeleteByCategoryId(categoryId);
      
      this.logger.log('Successfully bulk deleted category features by category', {
        categoryId,
      });
    } catch (error) {
      this.logger.error('Failed to bulk delete category features by category', {
        categoryId,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Bulk delete category features by feature ID
   */
  async deleteCategoryFeaturesByFeature(featureId: string): Promise<void> {
    this.logger.log('Bulk deleting category features by feature', { featureId });

    try {
      await this.categoryFeatureRepository.softDeleteByFeatureId(featureId);
      
      this.logger.log('Successfully bulk deleted category features by feature', {
        featureId,
      });
    } catch (error) {
      this.logger.error('Failed to bulk delete category features by feature', {
        featureId,
        error: error.message,
      });
      throw error;
    }
  }
}
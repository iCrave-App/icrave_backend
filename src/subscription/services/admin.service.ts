import { Injectable, Logger } from '@nestjs/common';
import { SubscriptionPlanAdminService } from './admin/subscription-plan-admin.service';
import { SubscriptionPlanCategoryAdminService } from './admin/subscription-plan-category-admin.service';
import { FeatureAdminService } from './admin/feature-admin.service';
import { CategoryFeatureAdminService } from './admin/category-feature-admin.service';
import { 
  CreateSubscriptionPlanDto, 
  UpdateSubscriptionPlanDto,
  CreateFeatureDto,
  UpdateFeatureDto,
  CreateCategoryFeatureDto,
  UpdateCategoryFeatureDto
} from '../dto/admin';
import { CreateSubscriptionPlanCategoryDto } from '../dto/admin/create-subscription-plan-category.dto';
import { UpdateSubscriptionPlanCategoryDto } from '../dto/admin/update-subscription-plan-category.dto';
import { SubscriptionPlanDocument } from '../schemas/subscription-plan.schema';
import { SubscriptionPlanCategoryDocument } from '../schemas/subscription-plan-category.schema';
import { FeatureDocument } from '../schemas/feature.schema';
import { CategoryFeatureDocument } from '../schemas/category-feature.schema';

@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  constructor(
    private readonly subscriptionPlanAdminService: SubscriptionPlanAdminService,
    private readonly subscriptionPlanCategoryAdminService: SubscriptionPlanCategoryAdminService,
    private readonly featureAdminService: FeatureAdminService,
    private readonly categoryFeatureAdminService: CategoryFeatureAdminService,
  ) {}

  // Subscription Plan Management
  async createSubscriptionPlan(dto: CreateSubscriptionPlanDto): Promise<SubscriptionPlanDocument> {
    return this.subscriptionPlanAdminService.createSubscriptionPlan(dto);
  }

  async updateSubscriptionPlan(id: string, dto: UpdateSubscriptionPlanDto): Promise<SubscriptionPlanDocument> {
    return this.subscriptionPlanAdminService.updateSubscriptionPlan(id, dto);
  }

  async deleteSubscriptionPlan(id: string): Promise<void> {
    return this.subscriptionPlanAdminService.deleteSubscriptionPlan(id);
  }

  async getSubscriptionPlan(id: string): Promise<SubscriptionPlanDocument> {
    return this.subscriptionPlanAdminService.getSubscriptionPlan(id);
  }

  async getAllSubscriptionPlans(includeInactive: boolean = false): Promise<SubscriptionPlanDocument[]> {
    return this.subscriptionPlanAdminService.getAllSubscriptionPlans(includeInactive);
  }

  async getSubscriptionPlanByRevenueCatProductId(productId: string): Promise<SubscriptionPlanDocument> {
    return this.subscriptionPlanAdminService.getSubscriptionPlanByRevenueCatProductId(productId);
  }

  async restoreSubscriptionPlan(id: string): Promise<SubscriptionPlanDocument> {
    return this.subscriptionPlanAdminService.restoreSubscriptionPlan(id);
  }

  async updateDisplayOrder(id: string, displayOrder: number): Promise<SubscriptionPlanDocument> {
    return this.subscriptionPlanAdminService.updateDisplayOrder(id, displayOrder);
  }

  // Subscription Plan Category Management
  async createSubscriptionPlanCategory(dto: CreateSubscriptionPlanCategoryDto): Promise<SubscriptionPlanCategoryDocument> {
    return this.subscriptionPlanCategoryAdminService.createCategory(dto);
  }

  async updateSubscriptionPlanCategory(id: string, dto: UpdateSubscriptionPlanCategoryDto): Promise<SubscriptionPlanCategoryDocument> {
    return this.subscriptionPlanCategoryAdminService.updateCategory(id, dto);
  }

  async deleteSubscriptionPlanCategory(id: string): Promise<void> {
    return this.subscriptionPlanCategoryAdminService.deleteCategory(id);
  }

  async getSubscriptionPlanCategory(id: string): Promise<SubscriptionPlanCategoryDocument> {
    return this.subscriptionPlanCategoryAdminService.getCategoryById(id);
  }

  async getAllSubscriptionPlanCategories(isActive?: string): Promise<SubscriptionPlanCategoryDocument[]> {
    return this.subscriptionPlanCategoryAdminService.getAllCategories(isActive);
  }

  async getActiveSubscriptionPlanCategories(): Promise<SubscriptionPlanCategoryDocument[]> {
    return this.subscriptionPlanCategoryAdminService.getActiveCategories();
  }

  async getCategoriesWithPlanCounts(isActive?: string): Promise<any[]> {
    return this.subscriptionPlanCategoryAdminService.getCategoriesWithPlanCounts(isActive);
  }

  async getPlansGroupedByCategory(): Promise<any[]> {
    return this.subscriptionPlanCategoryAdminService.getPlansGroupedByCategory();
  }

  async getCategoryWithFeatures(categoryId: string): Promise<{
    category: SubscriptionPlanCategoryDocument;
    features: any[];
  }> {
    return this.subscriptionPlanCategoryAdminService.getCategoryWithFeatures(categoryId);
  }

  // Feature Management
  async createFeature(dto: CreateFeatureDto): Promise<FeatureDocument> {
    return this.featureAdminService.createFeature(dto);
  }

  async updateFeature(id: string, dto: UpdateFeatureDto): Promise<FeatureDocument> {
    return this.featureAdminService.updateFeature(id, dto);
  }

  async deleteFeature(id: string): Promise<void> {
    return this.featureAdminService.deleteFeature(id);
  }

  async getFeature(id: string): Promise<FeatureDocument> {
    return this.featureAdminService.getFeatureById(id);
  }

  async getAllFeatures(includeInactive: boolean = false): Promise<FeatureDocument[]> {
    if (includeInactive) {
      return this.featureAdminService.getAllFeatures();
    }
    return this.featureAdminService.getActiveFeatures();
  }

  async getFeatureByKey(key: string): Promise<FeatureDocument> {
    return this.featureAdminService.getFeatureByKey(key);
  }

  async activateFeature(id: string): Promise<FeatureDocument> {
    return this.featureAdminService.updateFeature(id, { isActive: true });
  }

  async deactivateFeature(id: string): Promise<FeatureDocument> {
    return this.featureAdminService.updateFeature(id, { isActive: false });
  }

  async bulkCreateFeatures(features: CreateFeatureDto[]): Promise<FeatureDocument[]> {
    const createdFeatures: FeatureDocument[] = [];
    for (const featureDto of features) {
      const feature = await this.featureAdminService.createFeature(featureDto);
      createdFeatures.push(feature);
    }
    return createdFeatures;
  }

  async bulkUpdateFeatureStatus(featureIds: string[], isActive: boolean): Promise<void> {
    for (const featureId of featureIds) {
      await this.featureAdminService.updateFeature(featureId, { isActive });
    }
  }

  async searchFeatures(searchTerm: string): Promise<FeatureDocument[]> {
    const allFeatures = await this.featureAdminService.getActiveFeatures();
    return allFeatures.filter(feature => 
      feature.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      feature.key.toLowerCase().includes(searchTerm.toLowerCase()) ||
      feature.description.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }

  // Category-Feature Association Management
  async associateFeatureWithCategory(dto: CreateCategoryFeatureDto): Promise<CategoryFeatureDocument> {
    return this.categoryFeatureAdminService.createCategoryFeature(dto);
  }

  async removeFeatureFromCategory(categoryId: string, featureId: string): Promise<void> {
    const categoryFeature = await this.categoryFeatureAdminService.getCategoryFeatureByCategoryAndFeature(categoryId, featureId);
    return this.categoryFeatureAdminService.deleteCategoryFeature(categoryFeature._id.toString());
  }

  async getCategoryFeatures(categoryId: string, includeInactive: boolean = false): Promise<CategoryFeatureDocument[]> {
    const features = await this.categoryFeatureAdminService.getFeaturesByCategory(categoryId);
    if (includeInactive) {
      return features;
    }
    return features.filter(feature => feature.isActive);
  }

  async getFeatureCategories(featureId: string): Promise<CategoryFeatureDocument[]> {
    return this.categoryFeatureAdminService.getCategoriesByFeature(featureId);
  }

  async getCategoriesWithFeatures(): Promise<any[]> {
    return this.categoryFeatureAdminService.getCategoriesWithFeatures();
  }

  async updateCategoryFeature(
    categoryId: string, 
    featureId: string, 
    dto: UpdateCategoryFeatureDto
  ): Promise<CategoryFeatureDocument> {
    const categoryFeature = await this.categoryFeatureAdminService.getCategoryFeatureByCategoryAndFeature(categoryId, featureId);
    return this.categoryFeatureAdminService.updateCategoryFeature(categoryFeature._id.toString(), dto);
  }

  // Combined Operations
  async getSubscriptionPlanWithFeatures(planId: string): Promise<{
    plan: SubscriptionPlanDocument;
    categoryFeatures: CategoryFeatureDocument[];
  }> {
    this.logger.log(`Retrieving subscription plan with features: ${planId}`);

    const plan = await this.getSubscriptionPlan(planId);
    
    // Get features associated with the plan's category
    const categoryFeatures = await this.getCategoryFeatures(plan.categoryId.toString());

    return { plan, categoryFeatures };
  }

  async cloneSubscriptionPlan(
    sourcePlanId: string, 
    newPlanData: CreateSubscriptionPlanDto
  ): Promise<SubscriptionPlanDocument> {
    this.logger.log(`Cloning subscription plan: ${sourcePlanId}`);

    // Create new plan (features are inherited from category)
    const newPlan = await this.createSubscriptionPlan(newPlanData);

    this.logger.log(`Successfully cloned subscription plan: ${newPlan._id}`);
    return newPlan;
  }
}
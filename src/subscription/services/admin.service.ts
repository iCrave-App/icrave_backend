import { Injectable, Logger } from '@nestjs/common';
import { SubscriptionPlanAdminService } from './admin/subscription-plan-admin.service';
import { FeatureAdminService } from './admin/feature-admin.service';
import { PlanFeatureAdminService } from './admin/plan-feature-admin.service';
import { 
  CreateSubscriptionPlanDto, 
  UpdateSubscriptionPlanDto,
  CreateFeatureDto,
  UpdateFeatureDto,
  CreatePlanFeatureDto,
  BulkPlanFeatureDto
} from '../dto/admin';
import { SubscriptionPlanDocument } from '../schemas/subscription-plan.schema';
import { FeatureDocument } from '../schemas/feature.schema';
import { PlanFeatureDocument } from '../schemas/plan-feature.schema';

@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  constructor(
    private readonly subscriptionPlanAdminService: SubscriptionPlanAdminService,
    private readonly featureAdminService: FeatureAdminService,
    private readonly planFeatureAdminService: PlanFeatureAdminService,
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
    return this.featureAdminService.getFeature(id);
  }

  async getAllFeatures(includeInactive: boolean = false): Promise<FeatureDocument[]> {
    return this.featureAdminService.getAllFeatures(includeInactive);
  }

  async getFeatureByKey(key: string): Promise<FeatureDocument> {
    return this.featureAdminService.getFeatureByKey(key);
  }

  async activateFeature(id: string): Promise<FeatureDocument> {
    return this.featureAdminService.activateFeature(id);
  }

  async deactivateFeature(id: string): Promise<FeatureDocument> {
    return this.featureAdminService.deactivateFeature(id);
  }

  async bulkCreateFeatures(features: CreateFeatureDto[]): Promise<FeatureDocument[]> {
    return this.featureAdminService.bulkCreateFeatures(features);
  }

  async bulkUpdateFeatureStatus(featureIds: string[], isActive: boolean): Promise<void> {
    return this.featureAdminService.bulkUpdateFeatureStatus(featureIds, isActive);
  }

  async searchFeatures(searchTerm: string): Promise<FeatureDocument[]> {
    return this.featureAdminService.searchFeatures(searchTerm);
  }

  // Plan-Feature Association Management
  async associateFeatureWithPlan(dto: CreatePlanFeatureDto): Promise<PlanFeatureDocument> {
    return this.planFeatureAdminService.associateFeatureWithPlan(dto);
  }

  async removeFeatureFromPlan(planId: string, featureId: string): Promise<void> {
    return this.planFeatureAdminService.removeFeatureFromPlan(planId, featureId);
  }

  async bulkAssociateFeatures(dto: BulkPlanFeatureDto): Promise<PlanFeatureDocument[]> {
    return this.planFeatureAdminService.bulkAssociateFeatures(dto);
  }

  async getPlanFeatures(planId: string, includeInactive: boolean = false): Promise<PlanFeatureDocument[]> {
    return this.planFeatureAdminService.getPlanFeatures(planId, includeInactive);
  }

  async updatePlanFeatureConfiguration(
    planId: string, 
    featureId: string, 
    configuration: Record<string, any>
  ): Promise<PlanFeatureDocument> {
    return this.planFeatureAdminService.updatePlanFeatureConfiguration(planId, featureId, configuration);
  }

  async togglePlanFeatureStatus(planId: string, featureId: string, isActive: boolean): Promise<PlanFeatureDocument> {
    return this.planFeatureAdminService.togglePlanFeatureStatus(planId, featureId, isActive);
  }

  async bulkRemoveFeatures(planId: string, featureIds: string[]): Promise<void> {
    return this.planFeatureAdminService.bulkRemoveFeatures(planId, featureIds);
  }

  async getFeatureEntitlements(planId: string): Promise<any[]> {
    return this.planFeatureAdminService.getFeatureEntitlements(planId);
  }

  async validateAssociationConflicts(planId: string, featureIds: string[]): Promise<string[]> {
    return this.planFeatureAdminService.validateAssociationConflicts(planId, featureIds);
  }

  // Combined Operations
  async getSubscriptionPlanWithFeatures(planId: string): Promise<{
    plan: SubscriptionPlanDocument;
    features: PlanFeatureDocument[];
    entitlements: any[];
  }> {
    this.logger.log(`Retrieving subscription plan with features: ${planId}`);

    const [plan, features, entitlements] = await Promise.all([
      this.getSubscriptionPlan(planId),
      this.getPlanFeatures(planId),
      this.getFeatureEntitlements(planId)
    ]);

    return { plan, features, entitlements };
  }

  async cloneSubscriptionPlan(
    sourcePlanId: string, 
    newPlanData: CreateSubscriptionPlanDto
  ): Promise<SubscriptionPlanDocument> {
    this.logger.log(`Cloning subscription plan: ${sourcePlanId}`);

    // Get source plan and its features
    const [sourcePlan, sourceFeatures] = await Promise.all([
      this.getSubscriptionPlan(sourcePlanId),
      this.getPlanFeatures(sourcePlanId)
    ]);

    // Create new plan
    const newPlan = await this.createSubscriptionPlan(newPlanData);

    // Associate features from source plan
    if (sourceFeatures.length > 0) {
      const bulkDto: BulkPlanFeatureDto = {
        subscriptionPlanId: newPlan._id.toString(),
        features: sourceFeatures.map(pf => ({
          featureId: pf.featureId.toString(),
          isActive: pf.isActive,
          configuration: pf.configuration,
          limit: pf.limit,
          accessType: pf.accessType,
          priority: pf.priority,
          validFrom: pf.validFrom?.toISOString(),
          validUntil: pf.validUntil?.toISOString(),
        })),
        replaceExisting: false
      };

      await this.bulkAssociateFeatures(bulkDto);
    }

    this.logger.log(`Successfully cloned subscription plan: ${newPlan._id}`);
    return newPlan;
  }
}
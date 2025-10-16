import { 
  ISubscriptionPlan, 
  ICreateSubscriptionPlanDto,
  IUpdateSubscriptionPlanDto
} from './subscription-plan.interface';
import { 
  IFeature, 
  ICreateFeatureDto,
  IUpdateFeatureDto
} from './feature.interface';
import { 
  IPlanFeature,
  ICreatePlanFeatureDto,
  IBulkPlanFeatureDto
} from './plan-feature.interface';

export interface IAdminService {
  // Subscription Plan Management
  createSubscriptionPlan(dto: ICreateSubscriptionPlanDto): Promise<ISubscriptionPlan>;
  updateSubscriptionPlan(id: string, dto: IUpdateSubscriptionPlanDto): Promise<ISubscriptionPlan>;
  deleteSubscriptionPlan(id: string): Promise<void>;
  getSubscriptionPlan(id: string): Promise<ISubscriptionPlan>;
  getAllSubscriptionPlans(): Promise<ISubscriptionPlan[]>;

  // Feature Management
  createFeature(dto: ICreateFeatureDto): Promise<IFeature>;
  updateFeature(id: string, dto: IUpdateFeatureDto): Promise<IFeature>;
  deleteFeature(id: string): Promise<void>;
  getFeature(id: string): Promise<IFeature>;
  getAllFeatures(): Promise<IFeature[]>;
  getFeatureByKey(key: string): Promise<IFeature>;

  // Plan-Feature Association Management
  associateFeatureWithPlan(dto: ICreatePlanFeatureDto): Promise<IPlanFeature>;
  removeFeatureFromPlan(planId: string, featureId: string): Promise<void>;
  bulkAssociateFeatures(dto: IBulkPlanFeatureDto): Promise<IPlanFeature[]>;
  getPlanFeatures(planId: string): Promise<IPlanFeature[]>;
  updatePlanFeatureConfiguration(planId: string, featureId: string, configuration: Record<string, any>): Promise<IPlanFeature>;
}
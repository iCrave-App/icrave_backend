import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AbstractRepository } from '../../common/database/abstract.repository';
import { PlanFeature, PlanFeatureDocument } from '../schemas/plan-feature.schema';

@Injectable()
export class PlanFeatureRepository extends AbstractRepository<PlanFeatureDocument> {
  protected readonly logger = new Logger(PlanFeatureRepository.name);

  constructor(
    @InjectModel(PlanFeature.name)
    private readonly planFeatureModel: Model<PlanFeatureDocument>,
  ) {
    super(planFeatureModel);
  }

  async findByPlanId(planId: string): Promise<PlanFeatureDocument[]> {
    return this.planFeatureModel
      .find({ subscriptionPlanId: planId, isActive: true })
      .populate('featureId')
      .exec();
  }

  async findByFeatureId(featureId: string): Promise<PlanFeatureDocument[]> {
    return this.planFeatureModel
      .find({ featureId, isActive: true })
      .populate('subscriptionPlanId')
      .exec();
  }

  async findByPlanAndFeature(planId: string, featureId: string): Promise<PlanFeatureDocument | null> {
    return this.planFeatureModel
      .findOne({ 
        subscriptionPlanId: planId, 
        featureId,
        isActive: true 
      })
      .populate(['subscriptionPlanId', 'featureId'])
      .exec();
  }

  async findFeaturesByPlanIds(planIds: string[]): Promise<PlanFeatureDocument[]> {
    return this.planFeatureModel
      .find({ 
        subscriptionPlanId: { $in: planIds },
        isActive: true 
      })
      .populate(['subscriptionPlanId', 'featureId'])
      .exec();
  }

  async findEntitledFeatures(planId: string): Promise<any[]> {
    const planFeatures = await this.planFeatureModel
      .find({ subscriptionPlanId: planId, isActive: true })
      .populate('featureId')
      .exec();

    return planFeatures
      .filter(pf => pf.featureId && (pf.featureId as any).isActive)
      .map(pf => ({
        feature: pf.featureId,
        configuration: pf.configuration
      }));
  }

  async bulkAssociateFeatures(planId: string, featureIds: string[]): Promise<PlanFeatureDocument[]> {
    const associations = featureIds.map(featureId => ({
      subscriptionPlanId: planId,
      featureId,
      isActive: true
    }));

    return this.planFeatureModel.insertMany(associations) as unknown as Promise<PlanFeatureDocument[]>;
  }

  async bulkRemoveFeatures(planId: string, featureIds: string[]): Promise<void> {
    await this.planFeatureModel
      .updateMany(
        {
          subscriptionPlanId: planId,
          featureId: { $in: featureIds }
        },
        { isActive: false }
      )
      .exec();
  }

  async removeAllPlanFeatures(planId: string): Promise<void> {
    await this.planFeatureModel
      .updateMany(
        { subscriptionPlanId: planId },
        { isActive: false }
      )
      .exec();
  }

  async updateFeatureConfiguration(planId: string, featureId: string, configuration: Record<string, any>): Promise<PlanFeatureDocument | null> {
    return this.planFeatureModel
      .findOneAndUpdate(
        { 
          subscriptionPlanId: planId, 
          featureId,
          isActive: true 
        },
        { configuration },
        { new: true }
      )
      .populate(['subscriptionPlanId', 'featureId'])
      .exec();
  }

  async toggleFeatureStatus(planId: string, featureId: string, isActive: boolean): Promise<PlanFeatureDocument | null> {
    return this.planFeatureModel
      .findOneAndUpdate(
        { 
          subscriptionPlanId: planId, 
          featureId 
        },
        { isActive },
        { new: true }
      )
      .populate(['subscriptionPlanId', 'featureId'])
      .exec();
  }

  async findPlansWithFeature(featureKey: string): Promise<PlanFeatureDocument[]> {
    return this.planFeatureModel
      .find({ isActive: true })
      .populate({
        path: 'featureId',
        match: { key: featureKey, isActive: true }
      })
      .populate('subscriptionPlanId')
      .exec()
      .then(results => results.filter(pf => pf.featureId));
  }

  async bulkUpdateConfiguration(associations: Array<{ planId: string; featureId: string; configuration: Record<string, any> }>): Promise<void> {
    const bulkOps = associations.map(assoc => ({
      updateOne: {
        filter: { 
          subscriptionPlanId: assoc.planId, 
          featureId: assoc.featureId,
          isActive: true 
        },
        update: { configuration: assoc.configuration }
      }
    }));

    if (bulkOps.length > 0) {
      await this.planFeatureModel.bulkWrite(bulkOps);
    }
  }

  async getFeatureEntitlementMap(planIds: string[]): Promise<Map<string, string[]>> {
    const planFeatures = await this.planFeatureModel
      .find({ 
        subscriptionPlanId: { $in: planIds },
        isActive: true 
      })
      .populate('featureId')
      .exec();

    const entitlementMap = new Map<string, string[]>();
    
    planFeatures.forEach(pf => {
      const planId = pf.subscriptionPlanId.toString();
      const featureKey = (pf.featureId as any)?.key;
      
      if (featureKey && (pf.featureId as any)?.isActive) {
        if (!entitlementMap.has(planId)) {
          entitlementMap.set(planId, []);
        }
        entitlementMap.get(planId)!.push(featureKey);
      }
    });

    return entitlementMap;
  }
}
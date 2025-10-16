import {
  Injectable,
  Logger,
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { Types } from 'mongoose';
import { PlanFeatureRepository } from '../../repositories/plan-feature.repository';
import { SubscriptionPlanRepository } from '../../repositories/subscription-plan.repository';
import { FeatureRepository } from '../../repositories/feature.repository';
import { CreatePlanFeatureDto, BulkPlanFeatureDto } from '../../dto/admin';
import {
  PlanFeature,
  PlanFeatureDocument,
} from '../../schemas/plan-feature.schema';

@Injectable()
export class PlanFeatureAdminService {
  private readonly logger = new Logger(PlanFeatureAdminService.name);

  constructor(
    private readonly planFeatureRepository: PlanFeatureRepository,
    private readonly subscriptionPlanRepository: SubscriptionPlanRepository,
    private readonly featureRepository: FeatureRepository,
  ) {}

  async associateFeatureWithPlan(
    dto: CreatePlanFeatureDto,
  ): Promise<PlanFeatureDocument> {
    this.logger.log(
      `Associating feature ${dto.featureId} with plan ${dto.subscriptionPlanId}`,
    );

    // Validate that plan exists and is active
    const plan = await this.subscriptionPlanRepository.findById(
      dto.subscriptionPlanId,
    );
    if (!plan) {
      throw new NotFoundException(
        `Subscription plan with ID '${dto.subscriptionPlanId}' not found`,
      );
    }
    if (!plan.isActive) {
      throw new BadRequestException(
        `Cannot associate features with inactive subscription plan '${plan.name}'`,
      );
    }

    // Validate that feature exists and is active
    const feature = await this.featureRepository.findById(dto.featureId);
    if (!feature) {
      throw new NotFoundException(
        `Feature with ID '${dto.featureId}' not found`,
      );
    }
    if (!feature.isActive) {
      throw new BadRequestException(
        `Cannot associate inactive feature '${feature.name}' with plan`,
      );
    }

    // Check if association already exists
    const existingAssociation = await this.planFeatureRepository.findOne({
      subscriptionPlanId: dto.subscriptionPlanId,
      featureId: dto.featureId,
    });

    if (existingAssociation) {
      if (existingAssociation.isActive) {
        throw new ConflictException(
          `Feature '${feature.name}' is already associated with plan '${plan.name}'`,
        );
      } else {
        // Reactivate existing association
        const reactivated =
          await this.planFeatureRepository.toggleFeatureStatus(
            dto.subscriptionPlanId,
            dto.featureId,
            true,
          );

        // Update other properties if provided
        if (
          dto.configuration ||
          dto.limit !== undefined ||
          dto.accessType ||
          dto.priority !== undefined
        ) {
          const updateData: any = {};
          if (dto.configuration) updateData.configuration = dto.configuration;
          if (dto.limit !== undefined) updateData.limit = dto.limit;
          if (dto.accessType) updateData.accessType = dto.accessType;
          if (dto.priority !== undefined) updateData.priority = dto.priority;
          if (dto.validFrom) updateData.validFrom = new Date(dto.validFrom);
          if (dto.validUntil) updateData.validUntil = new Date(dto.validUntil);

          return this.planFeatureRepository.findOneAndUpdate(
            { _id: reactivated!._id },
            updateData,
          ) as any;
        }

        this.logger.log(
          `Reactivated existing association: ${reactivated!._id}`,
        );
        return reactivated!;
      }
    }

    // Create new association
    const associationData = {
      ...dto,
      subscriptionPlanId: new Types.ObjectId(dto.subscriptionPlanId),
      featureId: new Types.ObjectId(dto.featureId),
      validFrom: dto.validFrom ? new Date(dto.validFrom) : undefined,
      validUntil: dto.validUntil ? new Date(dto.validUntil) : undefined,
    };

    try {
      const association = (await this.planFeatureRepository.create(
        associationData,
      )) as any;
      this.logger.log(
        `Successfully created plan-feature association: ${association._id}`,
      );
      return association;
    } catch (error) {
      this.logger.error(
        `Failed to create plan-feature association: ${error.message}`,
        error.stack,
      );

      // Handle MongoDB duplicate key errors
      if (error.code === 11000) {
        throw new ConflictException(
          `Feature is already associated with this plan`,
        );
      }

      throw error;
    }
  }

  async removeFeatureFromPlan(
    planId: string,
    featureId: string,
  ): Promise<void> {
    this.logger.log(`Removing feature ${featureId} from plan ${planId}`);

    // Validate that plan exists
    const plan = await this.subscriptionPlanRepository.findById(planId);
    if (!plan) {
      throw new NotFoundException(
        `Subscription plan with ID '${planId}' not found`,
      );
    }

    // Validate that feature exists
    const feature = await this.featureRepository.findById(featureId);
    if (!feature) {
      throw new NotFoundException(`Feature with ID '${featureId}' not found`);
    }

    // Check if association exists and is active
    const association = await this.planFeatureRepository.findByPlanAndFeature(
      planId,
      featureId,
    );
    if (!association) {
      throw new NotFoundException(
        `Feature '${feature.name}' is not associated with plan '${plan.name}'`,
      );
    }

    // Soft delete the association
    await this.planFeatureRepository.toggleFeatureStatus(
      planId,
      featureId,
      false,
    );
    this.logger.log(
      `Successfully removed feature ${featureId} from plan ${planId}`,
    );
  }

  async bulkAssociateFeatures(
    dto: BulkPlanFeatureDto,
  ): Promise<PlanFeatureDocument[]> {
    this.logger.log(
      `Bulk associating ${dto.features.length} features with plan ${dto.subscriptionPlanId}`,
    );

    // Validate that plan exists and is active
    const plan = await this.subscriptionPlanRepository.findById(
      dto.subscriptionPlanId,
    );
    if (!plan) {
      throw new NotFoundException(
        `Subscription plan with ID '${dto.subscriptionPlanId}' not found`,
      );
    }
    if (!plan.isActive) {
      throw new BadRequestException(
        `Cannot associate features with inactive subscription plan '${plan.name}'`,
      );
    }

    // Validate that all features exist and are active
    const featureIds = dto.features.map((f) => f.featureId);
    const features = await this.featureRepository.findByIds(featureIds);

    if (features.length !== featureIds.length) {
      const existingIds = features.map((f) => f._id.toString());
      const missingIds = featureIds.filter((id) => !existingIds.includes(id));
      throw new NotFoundException(
        `Features not found: ${missingIds.join(', ')}`,
      );
    }

    const inactiveFeatures = features.filter((f) => !f.isActive);
    if (inactiveFeatures.length > 0) {
      const inactiveNames = inactiveFeatures.map((f) => f.name);
      throw new BadRequestException(
        `Cannot associate inactive features: ${inactiveNames.join(', ')}`,
      );
    }

    // If replaceExisting is true, deactivate all existing associations
    if (dto.replaceExisting) {
      await this.planFeatureRepository.removeAllPlanFeatures(
        dto.subscriptionPlanId,
      );
    }

    const results: PlanFeatureDocument[] = [];
    const errors: string[] = [];

    // Process each feature association
    for (const featureAssoc of dto.features) {
      try {
        const associationDto: CreatePlanFeatureDto = {
          subscriptionPlanId: dto.subscriptionPlanId,
          featureId: featureAssoc.featureId,
          isActive: featureAssoc.isActive,
          configuration: featureAssoc.configuration,
          limit: featureAssoc.limit,
          accessType: featureAssoc.accessType,
          priority: featureAssoc.priority,
          validFrom: featureAssoc.validFrom,
          validUntil: featureAssoc.validUntil,
        };

        const association = await this.associateFeatureWithPlan(associationDto);
        results.push(association as PlanFeatureDocument);
      } catch (error) {
        const feature = features.find(
          (f) => f._id.toString() === featureAssoc.featureId,
        );
        const featureName = feature?.name || featureAssoc.featureId;
        errors.push(`${featureName}: ${error.message}`);

        // Continue processing other features unless it's a critical error
        if (error instanceof NotFoundException) {
          throw error; // Stop processing if plan or feature doesn't exist
        }
      }
    }

    if (errors.length > 0) {
      this.logger.warn(
        `Bulk association completed with errors: ${errors.join('; ')}`,
      );
      // You might want to throw an error here or return partial results with error info
      // For now, we'll log the errors and return successful associations
    }

    this.logger.log(
      `Successfully bulk associated ${results.length} features with plan ${dto.subscriptionPlanId}`,
    );
    return results;
  }

  async getPlanFeatures(
    planId: string,
    includeInactive: boolean = false,
  ): Promise<PlanFeatureDocument[]> {
    this.logger.log(
      `Retrieving features for plan: ${planId} (includeInactive: ${includeInactive})`,
    );

    // Validate that plan exists
    const plan = await this.subscriptionPlanRepository.findById(planId);
    if (!plan) {
      throw new NotFoundException(
        `Subscription plan with ID '${planId}' not found`,
      );
    }

    if (includeInactive) {
      return this.planFeatureRepository.find({ subscriptionPlanId: planId });
    } else {
      return this.planFeatureRepository.findByPlanId(planId);
    }
  }

  async updatePlanFeatureConfiguration(
    planId: string,
    featureId: string,
    configuration: Record<string, any>,
  ): Promise<PlanFeatureDocument> {
    this.logger.log(
      `Updating configuration for feature ${featureId} in plan ${planId}`,
    );

    // Validate that plan exists
    const plan = await this.subscriptionPlanRepository.findById(planId);
    if (!plan) {
      throw new NotFoundException(
        `Subscription plan with ID '${planId}' not found`,
      );
    }

    // Validate that feature exists
    const feature = await this.featureRepository.findById(featureId);
    if (!feature) {
      throw new NotFoundException(`Feature with ID '${featureId}' not found`);
    }

    // Update configuration
    const updatedAssociation =
      await this.planFeatureRepository.updateFeatureConfiguration(
        planId,
        featureId,
        configuration,
      );

    if (!updatedAssociation) {
      throw new NotFoundException(
        `Feature '${feature.name}' is not associated with plan '${plan.name}'`,
      );
    }

    this.logger.log(
      `Successfully updated configuration for feature ${featureId} in plan ${planId}`,
    );
    return updatedAssociation;
  }

  async togglePlanFeatureStatus(
    planId: string,
    featureId: string,
    isActive: boolean,
  ): Promise<PlanFeatureDocument> {
    this.logger.log(
      `${
        isActive ? 'Activating' : 'Deactivating'
      } feature ${featureId} in plan ${planId}`,
    );

    // Validate that plan exists
    const plan = await this.subscriptionPlanRepository.findById(planId);
    if (!plan) {
      throw new NotFoundException(
        `Subscription plan with ID '${planId}' not found`,
      );
    }

    // Validate that feature exists
    const feature = await this.featureRepository.findById(featureId);
    if (!feature) {
      throw new NotFoundException(`Feature with ID '${featureId}' not found`);
    }

    const updatedAssociation =
      await this.planFeatureRepository.toggleFeatureStatus(
        planId,
        featureId,
        isActive,
      );
    if (!updatedAssociation) {
      throw new NotFoundException(
        `Feature '${feature.name}' is not associated with plan '${plan.name}'`,
      );
    }

    this.logger.log(
      `Successfully ${
        isActive ? 'activated' : 'deactivated'
      } feature ${featureId} in plan ${planId}`,
    );
    return updatedAssociation;
  }

  async bulkRemoveFeatures(
    planId: string,
    featureIds: string[],
  ): Promise<void> {
    this.logger.log(
      `Bulk removing ${featureIds.length} features from plan ${planId}`,
    );

    // Validate that plan exists
    const plan = await this.subscriptionPlanRepository.findById(planId);
    if (!plan) {
      throw new NotFoundException(
        `Subscription plan with ID '${planId}' not found`,
      );
    }

    // Validate that all features exist
    const features = await this.featureRepository.findByIds(featureIds);
    if (features.length !== featureIds.length) {
      const existingIds = features.map((f) => f._id.toString());
      const missingIds = featureIds.filter((id) => !existingIds.includes(id));
      throw new NotFoundException(
        `Features not found: ${missingIds.join(', ')}`,
      );
    }

    await this.planFeatureRepository.bulkRemoveFeatures(planId, featureIds);
    this.logger.log(
      `Successfully bulk removed ${featureIds.length} features from plan ${planId}`,
    );
  }

  async getFeatureEntitlements(planId: string): Promise<any[]> {
    this.logger.log(`Retrieving feature entitlements for plan: ${planId}`);

    // Validate that plan exists
    const plan = await this.subscriptionPlanRepository.findById(planId);
    if (!plan) {
      throw new NotFoundException(
        `Subscription plan with ID '${planId}' not found`,
      );
    }

    return this.planFeatureRepository.findEntitledFeatures(planId);
  }

  async validateAssociationConflicts(
    planId: string,
    featureIds: string[],
  ): Promise<string[]> {
    this.logger.log(`Validating association conflicts for plan ${planId}`);

    const conflicts: string[] = [];

    for (const featureId of featureIds) {
      const existingAssociation =
        await this.planFeatureRepository.findByPlanAndFeature(
          planId,
          featureId,
        );
      if (existingAssociation) {
        const feature = await this.featureRepository.findById(featureId);
        conflicts.push(feature?.name || featureId);
      }
    }

    return conflicts;
  }
}

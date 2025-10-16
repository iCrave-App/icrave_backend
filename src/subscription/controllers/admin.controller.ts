import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpStatus,
  HttpCode,
  Logger,
  ParseBoolPipe,
  DefaultValuePipe,
} from '@nestjs/common';
import { AccessTokenGuard } from '../../common/guards/accessToken.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { AccountType } from '../../users/enums/account-type.enum';
import { AdminService } from '../services/admin.service';
import {
  CreateSubscriptionPlanDto,
  UpdateSubscriptionPlanDto,
  CreateFeatureDto,
  UpdateFeatureDto,
  CreatePlanFeatureDto,
  BulkPlanFeatureDto,
} from '../dto/admin';
import { SuccessResponse } from '../../common/helpers/SuccessResponse';

@Controller('admin/subscription')
@UseGuards(AccessTokenGuard)
@Roles(AccountType.ADMIN)
export class AdminController {
  private readonly logger = new Logger(AdminController.name);

  constructor(private readonly adminService: AdminService) {}

  // Subscription Plan Management Endpoints

  @Post('plans')
  @HttpCode(HttpStatus.CREATED)
  async createSubscriptionPlan(@Body() dto: CreateSubscriptionPlanDto) {
    this.logger.log(`Creating subscription plan: ${dto.name}`);
    
    try {
      const plan = await this.adminService.createSubscriptionPlan(dto);
      
      this.logger.log(`Successfully created subscription plan: ${plan._id}`);
      return new SuccessResponse('Subscription plan created successfully', plan);
    } catch (error) {
      this.logger.error(`Failed to create subscription plan: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Get('plans')
  async getAllSubscriptionPlans(
    @Query('includeInactive', new DefaultValuePipe(false), ParseBoolPipe) includeInactive: boolean,
  ) {
    this.logger.log(`Retrieving all subscription plans (includeInactive: ${includeInactive})`);
    
    try {
      const plans = await this.adminService.getAllSubscriptionPlans(includeInactive);
      
      this.logger.log(`Successfully retrieved ${plans.length} subscription plans`);
      return new SuccessResponse('Subscription plans retrieved successfully', plans);
    } catch (error) {
      this.logger.error(`Failed to retrieve subscription plans: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Get('plans/:id')
  async getSubscriptionPlan(@Param('id') id: string) {
    this.logger.log(`Retrieving subscription plan: ${id}`);
    
    try {
      const plan = await this.adminService.getSubscriptionPlan(id);
      
      this.logger.log(`Successfully retrieved subscription plan: ${plan._id}`);
      return new SuccessResponse('Subscription plan retrieved successfully', plan);
    } catch (error) {
      this.logger.error(`Failed to retrieve subscription plan: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Get('plans/:id/with-features')
  async getSubscriptionPlanWithFeatures(@Param('id') id: string) {
    this.logger.log(`Retrieving subscription plan with features: ${id}`);
    
    try {
      const result = await this.adminService.getSubscriptionPlanWithFeatures(id);
      
      this.logger.log(`Successfully retrieved subscription plan with features: ${result.plan._id}`);
      return new SuccessResponse('Subscription plan with features retrieved successfully', result);
    } catch (error) {
      this.logger.error(`Failed to retrieve subscription plan with features: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Put('plans/:id')
  async updateSubscriptionPlan(
    @Param('id') id: string,
    @Body() dto: UpdateSubscriptionPlanDto,
  ) {
    this.logger.log(`Updating subscription plan: ${id}`);
    
    try {
      const plan = await this.adminService.updateSubscriptionPlan(id, dto);
      
      this.logger.log(`Successfully updated subscription plan: ${plan._id}`);
      return new SuccessResponse('Subscription plan updated successfully', plan);
    } catch (error) {
      this.logger.error(`Failed to update subscription plan: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Put('plans/:id/display-order')
  async updateDisplayOrder(
    @Param('id') id: string,
    @Body('displayOrder') displayOrder: number,
  ) {
    this.logger.log(`Updating display order for subscription plan: ${id} to ${displayOrder}`);
    
    try {
      const plan = await this.adminService.updateDisplayOrder(id, displayOrder);
      
      this.logger.log(`Successfully updated display order for subscription plan: ${plan._id}`);
      return new SuccessResponse('Display order updated successfully', plan);
    } catch (error) {
      this.logger.error(`Failed to update display order: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Put('plans/:id/restore')
  async restoreSubscriptionPlan(@Param('id') id: string) {
    this.logger.log(`Restoring subscription plan: ${id}`);
    
    try {
      const plan = await this.adminService.restoreSubscriptionPlan(id);
      
      this.logger.log(`Successfully restored subscription plan: ${plan._id}`);
      return new SuccessResponse('Subscription plan restored successfully', plan);
    } catch (error) {
      this.logger.error(`Failed to restore subscription plan: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Delete('plans/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteSubscriptionPlan(@Param('id') id: string) {
    this.logger.log(`Deleting subscription plan: ${id}`);
    
    try {
      await this.adminService.deleteSubscriptionPlan(id);
      
      this.logger.log(`Successfully deleted subscription plan: ${id}`);
      return new SuccessResponse('Subscription plan deleted successfully');
    } catch (error) {
      this.logger.error(`Failed to delete subscription plan: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Post('plans/:sourcePlanId/clone')
  @HttpCode(HttpStatus.CREATED)
  async cloneSubscriptionPlan(
    @Param('sourcePlanId') sourcePlanId: string,
    @Body() newPlanData: CreateSubscriptionPlanDto,
  ) {
    this.logger.log(`Cloning subscription plan: ${sourcePlanId}`);
    
    try {
      const plan = await this.adminService.cloneSubscriptionPlan(sourcePlanId, newPlanData);
      
      this.logger.log(`Successfully cloned subscription plan: ${plan._id}`);
      return new SuccessResponse('Subscription plan cloned successfully', plan);
    } catch (error) {
      this.logger.error(`Failed to clone subscription plan: ${error.message}`, error.stack);
      throw error;
    }
  }

  // Feature Management Endpoints

  @Post('features')
  @HttpCode(HttpStatus.CREATED)
  async createFeature(@Body() dto: CreateFeatureDto) {
    this.logger.log(`Creating feature: ${dto.key}`);
    
    try {
      const feature = await this.adminService.createFeature(dto);
      
      this.logger.log(`Successfully created feature: ${feature._id}`);
      return new SuccessResponse('Feature created successfully', feature);
    } catch (error) {
      this.logger.error(`Failed to create feature: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Post('features/bulk')
  @HttpCode(HttpStatus.CREATED)
  async bulkCreateFeatures(@Body('features') features: CreateFeatureDto[]) {
    this.logger.log(`Bulk creating ${features.length} features`);
    
    try {
      const createdFeatures = await this.adminService.bulkCreateFeatures(features);
      
      this.logger.log(`Successfully bulk created ${createdFeatures.length} features`);
      return new SuccessResponse('Features created successfully', createdFeatures);
    } catch (error) {
      this.logger.error(`Failed to bulk create features: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Get('features')
  async getAllFeatures(
    @Query('includeInactive', new DefaultValuePipe(false), ParseBoolPipe) includeInactive: boolean,
  ) {
    this.logger.log(`Retrieving all features (includeInactive: ${includeInactive})`);
    
    try {
      const features = await this.adminService.getAllFeatures(includeInactive);
      
      this.logger.log(`Successfully retrieved ${features.length} features`);
      return new SuccessResponse('Features retrieved successfully', features);
    } catch (error) {
      this.logger.error(`Failed to retrieve features: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Get('features/search')
  async searchFeatures(@Query('q') searchTerm: string) {
    this.logger.log(`Searching features with term: ${searchTerm}`);
    
    try {
      const features = await this.adminService.searchFeatures(searchTerm);
      
      this.logger.log(`Successfully found ${features.length} features matching search term`);
      return new SuccessResponse('Features search completed successfully', features);
    } catch (error) {
      this.logger.error(`Failed to search features: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Get('features/:id')
  async getFeature(@Param('id') id: string) {
    this.logger.log(`Retrieving feature: ${id}`);
    
    try {
      const feature = await this.adminService.getFeature(id);
      
      this.logger.log(`Successfully retrieved feature: ${feature._id}`);
      return new SuccessResponse('Feature retrieved successfully', feature);
    } catch (error) {
      this.logger.error(`Failed to retrieve feature: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Get('features/key/:key')
  async getFeatureByKey(@Param('key') key: string) {
    this.logger.log(`Retrieving feature by key: ${key}`);
    
    try {
      const feature = await this.adminService.getFeatureByKey(key);
      
      this.logger.log(`Successfully retrieved feature by key: ${feature._id}`);
      return new SuccessResponse('Feature retrieved successfully', feature);
    } catch (error) {
      this.logger.error(`Failed to retrieve feature by key: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Put('features/:id')
  async updateFeature(
    @Param('id') id: string,
    @Body() dto: UpdateFeatureDto,
  ) {
    this.logger.log(`Updating feature: ${id}`);
    
    try {
      const feature = await this.adminService.updateFeature(id, dto);
      
      this.logger.log(`Successfully updated feature: ${feature._id}`);
      return new SuccessResponse('Feature updated successfully', feature);
    } catch (error) {
      this.logger.error(`Failed to update feature: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Put('features/:id/activate')
  async activateFeature(@Param('id') id: string) {
    this.logger.log(`Activating feature: ${id}`);
    
    try {
      const feature = await this.adminService.activateFeature(id);
      
      this.logger.log(`Successfully activated feature: ${feature._id}`);
      return new SuccessResponse('Feature activated successfully', feature);
    } catch (error) {
      this.logger.error(`Failed to activate feature: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Put('features/:id/deactivate')
  async deactivateFeature(@Param('id') id: string) {
    this.logger.log(`Deactivating feature: ${id}`);
    
    try {
      const feature = await this.adminService.deactivateFeature(id);
      
      this.logger.log(`Successfully deactivated feature: ${feature._id}`);
      return new SuccessResponse('Feature deactivated successfully', feature);
    } catch (error) {
      this.logger.error(`Failed to deactivate feature: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Put('features/bulk/status')
  async bulkUpdateFeatureStatus(
    @Body('featureIds') featureIds: string[],
    @Body('isActive') isActive: boolean,
  ) {
    this.logger.log(`Bulk updating status for ${featureIds.length} features to ${isActive}`);
    
    try {
      await this.adminService.bulkUpdateFeatureStatus(featureIds, isActive);
      
      this.logger.log(`Successfully bulk updated feature status`);
      return new SuccessResponse('Feature status updated successfully');
    } catch (error) {
      this.logger.error(`Failed to bulk update feature status: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Delete('features/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteFeature(@Param('id') id: string) {
    this.logger.log(`Deleting feature: ${id}`);
    
    try {
      await this.adminService.deleteFeature(id);
      
      this.logger.log(`Successfully deleted feature: ${id}`);
      return new SuccessResponse('Feature deleted successfully');
    } catch (error) {
      this.logger.error(`Failed to delete feature: ${error.message}`, error.stack);
      throw error;
    }
  }

  // Plan-Feature Association Management Endpoints

  @Post('plans/:planId/features')
  @HttpCode(HttpStatus.CREATED)
  async associateFeatureWithPlan(
    @Param('planId') planId: string,
    @Body() dto: Omit<CreatePlanFeatureDto, 'subscriptionPlanId'>,
  ) {
    this.logger.log(`Associating feature ${dto.featureId} with plan ${planId}`);
    
    try {
      const association = await this.adminService.associateFeatureWithPlan({
        ...dto,
        subscriptionPlanId: planId,
      });
      
      this.logger.log(`Successfully associated feature with plan: ${association._id}`);
      return new SuccessResponse('Feature associated with plan successfully', association);
    } catch (error) {
      this.logger.error(`Failed to associate feature with plan: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Post('plans/:planId/features/bulk')
  @HttpCode(HttpStatus.CREATED)
  async bulkAssociateFeatures(
    @Param('planId') planId: string,
    @Body() dto: Omit<BulkPlanFeatureDto, 'subscriptionPlanId'>,
  ) {
    this.logger.log(`Bulk associating ${dto.features.length} features with plan ${planId}`);
    
    try {
      const associations = await this.adminService.bulkAssociateFeatures({
        ...dto,
        subscriptionPlanId: planId,
      });
      
      this.logger.log(`Successfully bulk associated ${associations.length} features with plan`);
      return new SuccessResponse('Features associated with plan successfully', associations);
    } catch (error) {
      this.logger.error(`Failed to bulk associate features with plan: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Get('plans/:planId/features')
  async getPlanFeatures(
    @Param('planId') planId: string,
    @Query('includeInactive', new DefaultValuePipe(false), ParseBoolPipe) includeInactive: boolean,
  ) {
    this.logger.log(`Retrieving features for plan: ${planId} (includeInactive: ${includeInactive})`);
    
    try {
      const features = await this.adminService.getPlanFeatures(planId, includeInactive);
      
      this.logger.log(`Successfully retrieved ${features.length} features for plan`);
      return new SuccessResponse('Plan features retrieved successfully', features);
    } catch (error) {
      this.logger.error(`Failed to retrieve plan features: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Get('plans/:planId/entitlements')
  async getFeatureEntitlements(@Param('planId') planId: string) {
    this.logger.log(`Retrieving feature entitlements for plan: ${planId}`);
    
    try {
      const entitlements = await this.adminService.getFeatureEntitlements(planId);
      
      this.logger.log(`Successfully retrieved ${entitlements.length} entitlements for plan`);
      return new SuccessResponse('Feature entitlements retrieved successfully', entitlements);
    } catch (error) {
      this.logger.error(`Failed to retrieve feature entitlements: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Put('plans/:planId/features/:featureId')
  async updatePlanFeatureConfiguration(
    @Param('planId') planId: string,
    @Param('featureId') featureId: string,
    @Body('configuration') configuration: Record<string, any>,
  ) {
    this.logger.log(`Updating configuration for plan ${planId} feature ${featureId}`);
    
    try {
      const association = await this.adminService.updatePlanFeatureConfiguration(
        planId,
        featureId,
        configuration,
      );
      
      this.logger.log(`Successfully updated plan feature configuration: ${association._id}`);
      return new SuccessResponse('Plan feature configuration updated successfully', association);
    } catch (error) {
      this.logger.error(`Failed to update plan feature configuration: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Put('plans/:planId/features/:featureId/status')
  async togglePlanFeatureStatus(
    @Param('planId') planId: string,
    @Param('featureId') featureId: string,
    @Body('isActive') isActive: boolean,
  ) {
    this.logger.log(`Toggling status for plan ${planId} feature ${featureId} to ${isActive}`);
    
    try {
      const association = await this.adminService.togglePlanFeatureStatus(
        planId,
        featureId,
        isActive,
      );
      
      this.logger.log(`Successfully toggled plan feature status: ${association._id}`);
      return new SuccessResponse('Plan feature status updated successfully', association);
    } catch (error) {
      this.logger.error(`Failed to toggle plan feature status: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Post('plans/:planId/features/validate')
  async validateAssociationConflicts(
    @Param('planId') planId: string,
    @Body('featureIds') featureIds: string[],
  ) {
    this.logger.log(`Validating association conflicts for plan ${planId} with ${featureIds.length} features`);
    
    try {
      const conflicts = await this.adminService.validateAssociationConflicts(planId, featureIds);
      
      this.logger.log(`Validation completed, found ${conflicts.length} conflicts`);
      return new SuccessResponse('Association validation completed', { conflicts });
    } catch (error) {
      this.logger.error(`Failed to validate association conflicts: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Delete('plans/:planId/features/:featureId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeFeatureFromPlan(
    @Param('planId') planId: string,
    @Param('featureId') featureId: string,
  ) {
    this.logger.log(`Removing feature ${featureId} from plan ${planId}`);
    
    try {
      await this.adminService.removeFeatureFromPlan(planId, featureId);
      
      this.logger.log(`Successfully removed feature from plan`);
      return new SuccessResponse('Feature removed from plan successfully');
    } catch (error) {
      this.logger.error(`Failed to remove feature from plan: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Delete('plans/:planId/features/bulk')
  @HttpCode(HttpStatus.NO_CONTENT)
  async bulkRemoveFeatures(
    @Param('planId') planId: string,
    @Body('featureIds') featureIds: string[],
  ) {
    this.logger.log(`Bulk removing ${featureIds.length} features from plan ${planId}`);
    
    try {
      await this.adminService.bulkRemoveFeatures(planId, featureIds);
      
      this.logger.log(`Successfully bulk removed features from plan`);
      return new SuccessResponse('Features removed from plan successfully');
    } catch (error) {
      this.logger.error(`Failed to bulk remove features from plan: ${error.message}`, error.stack);
      throw error;
    }
  }
}
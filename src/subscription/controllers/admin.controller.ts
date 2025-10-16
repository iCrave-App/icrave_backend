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
import { CreateSubscriptionPlanCategoryDto } from '../dto/admin/create-subscription-plan-category.dto';
import { UpdateSubscriptionPlanCategoryDto } from '../dto/admin/update-subscription-plan-category.dto';
import {
  CreateSubscriptionPlanDto,
  UpdateSubscriptionPlanDto,
  CreateFeatureDto,
  UpdateFeatureDto,
  CreateCategoryFeatureDto,
  UpdateCategoryFeatureDto,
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
  @HttpCode(HttpStatus.OK)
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
  @HttpCode(HttpStatus.OK)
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

  // Category-Feature Association Management Endpoints

  @Post('categories/:categoryId/features')
  @HttpCode(HttpStatus.CREATED)
  async associateFeatureWithCategory(
    @Param('categoryId') categoryId: string,
    @Body() dto: Omit<CreateCategoryFeatureDto, 'categoryId'>,
  ) {
    this.logger.log(`Associating feature ${dto.featureId} with category ${categoryId}`);
    
    try {
      const association = await this.adminService.associateFeatureWithCategory({
        ...dto,
        categoryId,
      });
      
      this.logger.log(`Successfully associated feature with category: ${association._id}`);
      return new SuccessResponse('Feature associated with category successfully', association);
    } catch (error) {
      this.logger.error(`Failed to associate feature with category: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Get('categories/:categoryId/features')
  async getCategoryFeatures(
    @Param('categoryId') categoryId: string,
    @Query('includeInactive', new DefaultValuePipe(false), ParseBoolPipe) includeInactive: boolean,
  ) {
    this.logger.log(`Retrieving features for category: ${categoryId} (includeInactive: ${includeInactive})`);
    
    try {
      const features = await this.adminService.getCategoryFeatures(categoryId, includeInactive);
      
      this.logger.log(`Successfully retrieved ${features.length} features for category`);
      return new SuccessResponse('Category features retrieved successfully', features);
    } catch (error) {
      this.logger.error(`Failed to retrieve category features: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Get('categories/with-features')
  async getCategoriesWithFeatures() {
    this.logger.log('Retrieving categories with their features');
    
    try {
      const categoriesWithFeatures = await this.adminService.getCategoriesWithFeatures();
      
      this.logger.log(`Successfully retrieved ${categoriesWithFeatures.length} categories with features`);
      return new SuccessResponse('Categories with features retrieved successfully', categoriesWithFeatures);
    } catch (error) {
      this.logger.error(`Failed to retrieve categories with features: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Get('features/:featureId/categories')
  async getFeatureCategories(@Param('featureId') featureId: string) {
    this.logger.log(`Retrieving categories for feature: ${featureId}`);
    
    try {
      const categories = await this.adminService.getFeatureCategories(featureId);
      
      this.logger.log(`Successfully retrieved ${categories.length} categories for feature`);
      return new SuccessResponse('Feature categories retrieved successfully', categories);
    } catch (error) {
      this.logger.error(`Failed to retrieve feature categories: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Put('categories/:categoryId/features/:featureId')
  async updateCategoryFeature(
    @Param('categoryId') categoryId: string,
    @Param('featureId') featureId: string,
    @Body() dto: UpdateCategoryFeatureDto,
  ) {
    this.logger.log(`Updating category feature association: ${categoryId}-${featureId}`);
    
    try {
      const association = await this.adminService.updateCategoryFeature(categoryId, featureId, dto);
      
      this.logger.log(`Successfully updated category feature association: ${association._id}`);
      return new SuccessResponse('Category feature association updated successfully', association);
    } catch (error) {
      this.logger.error(`Failed to update category feature association: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Delete('categories/:categoryId/features/:featureId')
  @HttpCode(HttpStatus.OK)
  async removeFeatureFromCategory(
    @Param('categoryId') categoryId: string,
    @Param('featureId') featureId: string,
  ) {
    this.logger.log(`Removing feature ${featureId} from category ${categoryId}`);
    
    try {
      await this.adminService.removeFeatureFromCategory(categoryId, featureId);
      
      this.logger.log(`Successfully removed feature from category`);
      return new SuccessResponse('Feature removed from category successfully');
    } catch (error) {
      this.logger.error(`Failed to remove feature from category: ${error.message}`, error.stack);
      throw error;
    }
  }

  // Subscription Plan Category Management Endpoints

  @Post('categories')
  @HttpCode(HttpStatus.CREATED)
  async createSubscriptionPlanCategory(@Body() dto: CreateSubscriptionPlanCategoryDto) {
    this.logger.log(`Creating subscription plan category: ${dto.name}`);
    
    try {
      const category = await this.adminService.createSubscriptionPlanCategory(dto);
      
      this.logger.log(`Successfully created subscription plan category: ${category._id}`);
      return new SuccessResponse('Subscription plan category created successfully', category);
    } catch (error) {
      this.logger.error(`Failed to create subscription plan category: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Get('categories')
  async getAllSubscriptionPlanCategories(
    @Query('isActive') isActive?: string,
  ) {
    this.logger.log(`Retrieving subscription plan categories (isActive: ${isActive})`);
    
    try {
      const categories = await this.adminService.getCategoriesWithPlanCounts(isActive);
      
      this.logger.log(`Successfully retrieved ${categories.length} categories with plan counts`);
      return new SuccessResponse('Categories with plan counts retrieved successfully', categories);
    } catch (error) {
      this.logger.error(`Failed to retrieve categories with plan counts: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Get('categories/:id/with-features')
  async getCategoryWithFeatures(@Param('id') id: string) {
    this.logger.log(`Retrieving category with features: ${id}`);
    
    try {
      const result = await this.adminService.getCategoryWithFeatures(id);
      
      this.logger.log(`Successfully retrieved category with features: ${result.category._id}`);
      return new SuccessResponse('Category with features retrieved successfully', result);
    } catch (error) {
      this.logger.error(`Failed to retrieve category with features: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Get('categories/simple')
  async getAllSubscriptionPlanCategoriesSimple(
    @Query('isActive') isActive?: string,
  ) {
    this.logger.log(`Retrieving simple subscription plan categories (isActive: ${isActive})`);
    
    try {
      const categories = await this.adminService.getAllSubscriptionPlanCategories(isActive);
      
      this.logger.log(`Successfully retrieved ${categories.length} subscription plan categories`);
      return new SuccessResponse('Subscription plan categories retrieved successfully', categories);
    } catch (error) {
      this.logger.error(`Failed to retrieve subscription plan categories: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Get('categories/active')
  async getActiveSubscriptionPlanCategories() {
    this.logger.log('Retrieving active subscription plan categories');
    
    try {
      const categories = await this.adminService.getActiveSubscriptionPlanCategories();
      
      this.logger.log(`Successfully retrieved ${categories.length} active subscription plan categories`);
      return new SuccessResponse('Active subscription plan categories retrieved successfully', categories);
    } catch (error) {
      this.logger.error(`Failed to retrieve active subscription plan categories: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Get('categories/plans-grouped')
  async getPlansGroupedByCategory() {
    this.logger.log('Retrieving subscription plans grouped by category');
    
    try {
      const groupedPlans = await this.adminService.getPlansGroupedByCategory();
      
      this.logger.log(`Successfully retrieved plans grouped by ${groupedPlans.length} categories`);
      return new SuccessResponse('Plans grouped by category retrieved successfully', groupedPlans);
    } catch (error) {
      this.logger.error(`Failed to retrieve plans grouped by category: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Get('categories/:id')
  async getSubscriptionPlanCategory(@Param('id') id: string) {
    this.logger.log(`Retrieving subscription plan category: ${id}`);
    
    try {
      const category = await this.adminService.getSubscriptionPlanCategory(id);
      
      this.logger.log(`Successfully retrieved subscription plan category: ${category._id}`);
      return new SuccessResponse('Subscription plan category retrieved successfully', category);
    } catch (error) {
      this.logger.error(`Failed to retrieve subscription plan category: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Put('categories/:id')
  async updateSubscriptionPlanCategory(
    @Param('id') id: string,
    @Body() dto: UpdateSubscriptionPlanCategoryDto,
  ) {
    this.logger.log(`Updating subscription plan category: ${id}`);
    
    try {
      const category = await this.adminService.updateSubscriptionPlanCategory(id, dto);
      
      this.logger.log(`Successfully updated subscription plan category: ${category._id}`);
      return new SuccessResponse('Subscription plan category updated successfully', category);
    } catch (error) {
      this.logger.error(`Failed to update subscription plan category: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Delete('categories/:id')
  @HttpCode(HttpStatus.OK)
  async deleteSubscriptionPlanCategory(@Param('id') id: string) {
    this.logger.log(`Deleting subscription plan category: ${id}`);
    
    try {
      await this.adminService.deleteSubscriptionPlanCategory(id);
      
      this.logger.log(`Successfully deleted subscription plan category: ${id}`);
      return new SuccessResponse('Subscription plan category deleted successfully');
    } catch (error) {
      this.logger.error(`Failed to delete subscription plan category: ${error.message}`, error.stack);
      throw error;
    }
  }
}
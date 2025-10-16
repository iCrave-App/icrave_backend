import { Injectable, Logger, ConflictException, NotFoundException, BadRequestException } from '@nestjs/common';
import { Types } from 'mongoose';
import { SubscriptionPlanRepository } from '../../repositories/subscription-plan.repository';
import { UserSubscriptionRepository } from '../../repositories/user-subscription.repository';
import { CreateSubscriptionPlanDto, UpdateSubscriptionPlanDto } from '../../dto/admin';
import { SubscriptionPlan, SubscriptionPlanDocument } from '../../schemas/subscription-plan.schema';

@Injectable()
export class SubscriptionPlanAdminService {
  private readonly logger = new Logger(SubscriptionPlanAdminService.name);

  constructor(
    private readonly subscriptionPlanRepository: SubscriptionPlanRepository,
    private readonly userSubscriptionRepository: UserSubscriptionRepository,
  ) {}

  async createSubscriptionPlan(dto: CreateSubscriptionPlanDto): Promise<SubscriptionPlanDocument> {
    this.logger.log(`Creating subscription plan: ${dto.name}`);

    // Check for duplicate name
    const existingByName = await this.subscriptionPlanRepository.findRawDoc({ name: dto.name });
    if (existingByName) {
      throw new ConflictException(`Subscription plan with name '${dto.name}' already exists`);
    }

    // Check for duplicate RevenueCat product ID
    const existingByProductId = await this.subscriptionPlanRepository.findRawDoc({ 
      revenueCatProductId: dto.revenueCatProductId 
    });
    if (existingByProductId) {
      throw new ConflictException(`Subscription plan with RevenueCat product ID '${dto.revenueCatProductId}' already exists`);
    }

    try {
      const planData = {
        ...dto,
        categoryId: new Types.ObjectId(dto.categoryId),
      };
      const subscriptionPlan = await this.subscriptionPlanRepository.create(planData);
      this.logger.log(`Successfully created subscription plan: ${subscriptionPlan._id}`);
      return subscriptionPlan;
    } catch (error) {
      this.logger.error(`Failed to create subscription plan: ${error.message}`, error.stack);
      
      // Handle MongoDB duplicate key errors
      if (error.code === 11000) {
        const field = Object.keys(error.keyPattern || {})[0];
        throw new ConflictException(`Subscription plan with this ${field} already exists`);
      }
      
      throw error;
    }
  }

  async updateSubscriptionPlan(id: string, dto: UpdateSubscriptionPlanDto): Promise<SubscriptionPlanDocument> {
    this.logger.log(`Updating subscription plan: ${id}`);

    const existingPlan = await this.subscriptionPlanRepository.findById(id);
    if (!existingPlan) {
      throw new NotFoundException(`Subscription plan with ID '${id}' not found`);
    }

    // Check for duplicate name (excluding current plan)
    if (dto.name && dto.name !== existingPlan.name) {
      const existingByName = await this.subscriptionPlanRepository.findRawDoc({ 
        name: dto.name,
        _id: { $ne: id }
      });
      if (existingByName) {
        throw new ConflictException(`Subscription plan with name '${dto.name}' already exists`);
      }
    }

    // Check for duplicate RevenueCat product ID (excluding current plan)
    if (dto.revenueCatProductId && dto.revenueCatProductId !== existingPlan.revenueCatProductId) {
      const existingByProductId = await this.subscriptionPlanRepository.findRawDoc({ 
        revenueCatProductId: dto.revenueCatProductId,
        _id: { $ne: id }
      });
      if (existingByProductId) {
        throw new ConflictException(`Subscription plan with RevenueCat product ID '${dto.revenueCatProductId}' already exists`);
      }
    }

    try {
      const updatedPlan = await this.subscriptionPlanRepository.findOneAndUpdate({ _id: id }, dto);
      if (!updatedPlan) {
        throw new NotFoundException(`Subscription plan with ID '${id}' not found`);
      }

      this.logger.log(`Successfully updated subscription plan: ${id}`);
      return updatedPlan as SubscriptionPlanDocument;
    } catch (error) {
      this.logger.error(`Failed to update subscription plan: ${error.message}`, error.stack);
      
      // Handle MongoDB duplicate key errors
      if (error.code === 11000) {
        const field = Object.keys(error.keyPattern || {})[0];
        throw new ConflictException(`Subscription plan with this ${field} already exists`);
      }
      
      throw error;
    }
  }

  async deleteSubscriptionPlan(id: string): Promise<void> {
    this.logger.log(`Soft deleting subscription plan: ${id}`);

    const existingPlan = await this.subscriptionPlanRepository.findById(id);
    if (!existingPlan) {
      throw new NotFoundException(`Subscription plan with ID '${id}' not found`);
    }

    // Check if plan has active subscriptions
    const activeSubscriptions = await this.userSubscriptionRepository.find({
      subscriptionPlanId: id,
      status: { $in: ['active', 'trial'] }
    });

    if (activeSubscriptions.length > 0) {
      throw new BadRequestException(
        `Cannot delete subscription plan with ${activeSubscriptions.length} active subscription(s). ` +
        'Please cancel or migrate active subscriptions first.'
      );
    }

    // Perform soft delete
    await this.subscriptionPlanRepository.softDelete(id);
    this.logger.log(`Successfully soft deleted subscription plan: ${id}`);
  }

  async getSubscriptionPlan(id: string): Promise<SubscriptionPlanDocument> {
    this.logger.log(`Retrieving subscription plan: ${id}`);

    const plan = await this.subscriptionPlanRepository.findById(id);
    if (!plan) {
      throw new NotFoundException(`Subscription plan with ID '${id}' not found`);
    }

    return plan;
  }

  async getAllSubscriptionPlans(includeInactive: boolean = false): Promise<SubscriptionPlanDocument[]> {
    this.logger.log(`Retrieving all subscription plans (includeInactive: ${includeInactive})`);

    if (includeInactive) {
      return this.subscriptionPlanRepository.findAllOrdered();
    } else {
      return this.subscriptionPlanRepository.findActivePlans();
    }
  }

  async getSubscriptionPlanByRevenueCatProductId(productId: string): Promise<SubscriptionPlanDocument> {
    this.logger.log(`Retrieving subscription plan by RevenueCat product ID: ${productId}`);

    const plan = await this.subscriptionPlanRepository.findByRevenueCatProductId(productId);
    if (!plan) {
      throw new NotFoundException(`Subscription plan with RevenueCat product ID '${productId}' not found`);
    }

    return plan;
  }

  async restoreSubscriptionPlan(id: string): Promise<SubscriptionPlanDocument> {
    this.logger.log(`Restoring subscription plan: ${id}`);

    const plan = await this.subscriptionPlanRepository.restore(id);
    if (!plan) {
      throw new NotFoundException(`Subscription plan with ID '${id}' not found`);
    }

    this.logger.log(`Successfully restored subscription plan: ${id}`);
    return plan;
  }

  async updateDisplayOrder(id: string, displayOrder: number): Promise<SubscriptionPlanDocument> {
    this.logger.log(`Updating display order for subscription plan: ${id} to ${displayOrder}`);

    const plan = await this.subscriptionPlanRepository.updateDisplayOrder(id, displayOrder);
    if (!plan) {
      throw new NotFoundException(`Subscription plan with ID '${id}' not found`);
    }

    this.logger.log(`Successfully updated display order for subscription plan: ${id}`);
    return plan;
  }
}
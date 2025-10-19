import {
  Controller,
  Get,
  UseGuards,
  Logger,
} from '@nestjs/common';
import { AccessTokenGuard } from '../../common/guards/accessToken.guard';
import { SubscriptionService } from '../services/subscription.service';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { UserDocument } from 'src/users/schemas';

@Controller('subscription')
export class SubscriptionController {
  private readonly logger = new Logger(SubscriptionController.name);

  constructor(private readonly subscriptionService: SubscriptionService) {}

  @Get('status')
  @UseGuards(AccessTokenGuard)
  async getUserSubscriptionStatus(@CurrentUser() user: UserDocument) {
    try {
      const userId = user._id.toString();
      this.logger.log(`Getting subscription status for user: ${userId}`);
      
      const status = await this.subscriptionService.getUserSubscriptionStatus(userId);
      
      return {
        success: true,
        data: status,
        message: 'Subscription status retrieved successfully',
      };
    } catch (error) {
      this.logger.error('Failed to get user subscription status', error);
      throw error;
    }
  }

  @Get('plans')
  async getAvailableSubscriptionPlans() {
    try {
      this.logger.log('Getting available subscription plans');
      
      const plans = await this.subscriptionService.getAvailableSubscriptionPlans();
      
      return {
        success: true,
        data: plans,
        message: 'Subscription plans retrieved successfully',
      };
    } catch (error) {
      this.logger.error('Failed to get available subscription plans', error);
      throw error;
    }
  }
}
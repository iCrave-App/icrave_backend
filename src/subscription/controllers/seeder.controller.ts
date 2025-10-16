import { Controller, Post, Get, UseGuards } from '@nestjs/common';
import { SubscriptionSeeder } from '../seeders/subscription.seeder';
import { AccessTokenGuard } from '../../common/guards/accessToken.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { AccountType } from '../../users/enums';

@Controller('subscription/seeder')
@UseGuards(AccessTokenGuard)
export class SeederController {
  constructor(
    private readonly subscriptionSeeder: SubscriptionSeeder
  ) {}

  @Post('seed')
  @Roles(AccountType.ADMIN) // Only admins can seed data
  async seedSubscriptions() {
    await this.subscriptionSeeder.seed();
    const data = await this.subscriptionSeeder.getSeededData();
    
    return {
      message: 'Subscription data seeded successfully',
      summary: {
        categories: data.categories.length,
        features: data.features.length,
        plans: data.plans.length,
        categoryFeatures: data.categoryFeatures.length
      },
      data
    };
  }
}
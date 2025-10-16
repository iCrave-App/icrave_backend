import { Command, CommandRunner } from 'nest-commander';
import { Logger } from '@nestjs/common';
import { SubscriptionSeeder } from '../seeders/subscription.seeder';

@Command({
  name: 'seed:subscriptions',
  description: 'Seed subscription plans and features',
})
export class SeedSubscriptionsCommand extends CommandRunner {
  private readonly logger = new Logger(SeedSubscriptionsCommand.name);

  constructor(private readonly subscriptionSeeder: SubscriptionSeeder) {
    super();
  }

  async run(): Promise<void> {
    this.logger.log('Starting subscription seeding process...');

    try {
      await this.subscriptionSeeder.seed();

      // Display seeded data summary
      const data = await this.subscriptionSeeder.getSeededData();

      this.logger.log('=== Seeding Summary ===');
      this.logger.log(`Features created: ${data.features.length}`);
      this.logger.log(`Plans created: ${data.plans.length}`);
      this.logger.log(
        `Category-Feature associations: ${data.categoryFeatures.length}`,
      );

      this.logger.log('\n=== Subscription Plans ===');
      data.plans.forEach((plan) => {
        this.logger.log(
          `- ${plan.name} (${plan.billingPeriod}) - $${plan.price}`,
        );
      });

      this.logger.log('\n=== Features by Tier ===');
      const featuresByTier = data.features.reduce((acc, feature) => {
        if (!acc[feature.tier]) acc[feature.tier] = [];
        acc[feature.tier].push(feature.name);
        return acc;
      }, {});

      Object.entries(featuresByTier).forEach(([tier, features]) => {
        this.logger.log(
          `${tier.toUpperCase()}: ${(features as string[]).length} features`,
        );
      });

      this.logger.log('\nSubscription seeding completed successfully! 🎉');
    } catch (error) {
      this.logger.error('Failed to seed subscriptions:', error);
      process.exit(1);
    }
  }
}

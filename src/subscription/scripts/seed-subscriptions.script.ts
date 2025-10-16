import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { AppModule } from '../../app.module';
import { SubscriptionSeeder } from '../seeders/subscription.seeder';

async function runSeeder() {
  const logger = new Logger('SubscriptionSeederScript');
  
  try {
    logger.log('Initializing NestJS application...');
    const app = await NestFactory.createApplicationContext(AppModule);
    
    logger.log('Getting seeder service...');
    const seeder = app.get(SubscriptionSeeder);
    
    logger.log('Starting subscription seeding...');
    await seeder.seed();
    
    // Display summary
    const data = await seeder.getSeededData();
    
    logger.log('=== Seeding Summary ===');
    logger.log(`Features created: ${data.features.length}`);
    logger.log(`Plans created: ${data.plans.length}`);
    logger.log(`Category-Feature associations: ${data.categoryFeatures.length}`);
    
    logger.log('\n=== Subscription Plans ===');
    data.plans.forEach(plan => {
      logger.log(`- ${plan.name} (${plan.billingPeriod}) - $${plan.price}`);
    });
    
    logger.log('\n=== Features by Tier ===');
    const featuresByTier = data.features.reduce((acc, feature) => {
      if (!acc[feature.tier]) acc[feature.tier] = [];
      acc[feature.tier].push(feature.name);
      return acc;
    }, {});
    
    Object.entries(featuresByTier).forEach(([tier, features]) => {
      logger.log(`${tier.toUpperCase()}: ${(features as string[]).length} features`);
    });

    logger.log('\nSubscription seeding completed successfully! 🎉');
    
    await app.close();
    process.exit(0);
  } catch (error) {
    logger.error('Failed to seed subscriptions:', error);
    process.exit(1);
  }
}

// Run the seeder
runSeeder();
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ConfigModule } from '@nestjs/config';

// Schemas
import { SubscriptionPlan, SubscriptionPlanSchema } from './schemas/subscription-plan.schema';
import { SubscriptionPlanCategory, SubscriptionPlanCategorySchema } from './schemas/subscription-plan-category.schema';
import { Feature, FeatureSchema } from './schemas/feature.schema';
import { UserSubscription, UserSubscriptionSchema } from './schemas/user-subscription.schema';
import { CategoryFeature, CategoryFeatureSchema } from './schemas/category-feature.schema';

// Controllers
import { WebhookController, AdminController, SubscriptionController } from './controllers';
import { SeederController } from './controllers/seeder.controller';

// Services
import { AdminService } from './services/admin.service';
import { SubscriptionService } from './services/subscription.service';
import { SubscriptionPlanAdminService } from './services/admin/subscription-plan-admin.service';
import { SubscriptionPlanCategoryAdminService } from './services/admin/subscription-plan-category-admin.service';
import { FeatureAdminService } from './services/admin/feature-admin.service';
import { CategoryFeatureAdminService } from './services/admin/category-feature-admin.service';

import { WebhookSecurityService } from './services/webhook-security.service';
import { WebhookValidationService } from './services/webhook-validation.service';
import { RevenueCatApiService } from './services/revenuecat-api.service';
import { InitialPurchaseProcessor } from './services/webhook-processors/initial-purchase-processor.service';
import { RenewalProcessor } from './services/webhook-processors/renewal-processor.service';
import { CancellationProcessor } from './services/webhook-processors/cancellation-processor.service';
import { ExpirationProcessor } from './services/webhook-processors/expiration-processor.service';
import { ProductChangeProcessor } from './services/webhook-processors/product-change-processor.service';

// Repositories
import { SubscriptionPlanRepository } from './repositories/subscription-plan.repository';
import { SubscriptionPlanCategoryRepository } from './repositories/subscription-plan-category.repository';
import { FeatureRepository } from './repositories/feature.repository';
import { UserSubscriptionRepository } from './repositories/user-subscription.repository';
import { CategoryFeatureRepository } from './repositories/category-feature.repository';

// Common modules
import { CommonModule } from '../common/common.module';
import { UsersModule } from '../users/users.module';

// Configuration
import { SubscriptionConfigService } from './config/subscription.config';

// Seeders
import { SubscriptionSeeder } from './seeders/subscription.seeder';

@Module({
  imports: [
    ConfigModule,
    CommonModule,
    UsersModule,
    MongooseModule.forFeature([
      { name: SubscriptionPlan.name, schema: SubscriptionPlanSchema },
      { name: SubscriptionPlanCategory.name, schema: SubscriptionPlanCategorySchema },
      { name: Feature.name, schema: FeatureSchema },
      { name: UserSubscription.name, schema: UserSubscriptionSchema },
      { name: CategoryFeature.name, schema: CategoryFeatureSchema },
    ]),
  ],
  controllers: [
    WebhookController,
    AdminController,
    SubscriptionController,
    SeederController,
  ],
  providers: [
    // Configuration
    SubscriptionConfigService,
    
    // Seeders
    SubscriptionSeeder,
    
    // Client Services
    SubscriptionService,
    
    // Admin Services
    AdminService,
    SubscriptionPlanAdminService,
    SubscriptionPlanCategoryAdminService,
    FeatureAdminService,
    CategoryFeatureAdminService,
    
    // Webhook Services
    WebhookSecurityService,
    WebhookValidationService,
    RevenueCatApiService,
    InitialPurchaseProcessor,
    RenewalProcessor,
    CancellationProcessor,
    ExpirationProcessor,
    ProductChangeProcessor,
    
    // Repositories
    SubscriptionPlanRepository,
    SubscriptionPlanCategoryRepository,
    FeatureRepository,
    UserSubscriptionRepository,
    CategoryFeatureRepository,
  ],
  exports: [
    // Configuration
    SubscriptionConfigService,
    
    // Client Services
    SubscriptionService,
    
    // Admin Services
    AdminService,
    SubscriptionPlanAdminService,
    SubscriptionPlanCategoryAdminService,
    FeatureAdminService,
    CategoryFeatureAdminService,
    
    // Webhook Services
    WebhookSecurityService,
    WebhookValidationService,
    RevenueCatApiService,
    
    // Repositories
    SubscriptionPlanRepository,
    SubscriptionPlanCategoryRepository,
    FeatureRepository,
    UserSubscriptionRepository,
    CategoryFeatureRepository,
  ],
})
export class SubscriptionModule {}
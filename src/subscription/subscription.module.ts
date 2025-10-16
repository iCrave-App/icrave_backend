import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ConfigModule } from '@nestjs/config';

// Schemas
import { SubscriptionPlan, SubscriptionPlanSchema } from './schemas/subscription-plan.schema';
import { Feature, FeatureSchema } from './schemas/feature.schema';
import { UserSubscription, UserSubscriptionSchema } from './schemas/user-subscription.schema';
import { PlanFeature, PlanFeatureSchema } from './schemas/plan-feature.schema';

// Controllers
import { WebhookController, AdminController } from './controllers';

// Services
import { AdminService } from './services/admin.service';
import { SubscriptionPlanAdminService } from './services/admin/subscription-plan-admin.service';
import { FeatureAdminService } from './services/admin/feature-admin.service';
import { PlanFeatureAdminService } from './services/admin/plan-feature-admin.service';

import { WebhookSecurityService } from './services/webhook-security.service';
import { WebhookValidationService } from './services/webhook-validation.service';
import { InitialPurchaseProcessor } from './services/initial-purchase-processor.service';
import { RenewalProcessor } from './services/renewal-processor.service';
import { CancellationProcessor } from './services/cancellation-processor.service';
import { ExpirationProcessor } from './services/expiration-processor.service';
import { ProductChangeProcessor } from './services/product-change-processor.service';

// Repositories
import { SubscriptionPlanRepository } from './repositories/subscription-plan.repository';
import { FeatureRepository } from './repositories/feature.repository';
import { UserSubscriptionRepository } from './repositories/user-subscription.repository';
import { PlanFeatureRepository } from './repositories/plan-feature.repository';

// Common modules
import { CommonModule } from '../common/common.module';
import { UsersModule } from '../users/users.module';

// Configuration
import { SubscriptionConfigService } from './config/subscription.config';

@Module({
  imports: [
    ConfigModule,
    CommonModule,
    UsersModule,
    MongooseModule.forFeature([
      { name: SubscriptionPlan.name, schema: SubscriptionPlanSchema },
      { name: Feature.name, schema: FeatureSchema },
      { name: UserSubscription.name, schema: UserSubscriptionSchema },
      { name: PlanFeature.name, schema: PlanFeatureSchema },
    ]),
  ],
  controllers: [
    WebhookController,
    AdminController,
  ],
  providers: [
    // Configuration
    SubscriptionConfigService,
    
    // Admin Services
    AdminService,
    SubscriptionPlanAdminService,
    FeatureAdminService,
    PlanFeatureAdminService,
    
    // Webhook Services
    WebhookSecurityService,
    WebhookValidationService,
    InitialPurchaseProcessor,
    RenewalProcessor,
    CancellationProcessor,
    ExpirationProcessor,
    ProductChangeProcessor,
    
    // Repositories
    SubscriptionPlanRepository,
    FeatureRepository,
    UserSubscriptionRepository,
    PlanFeatureRepository,
  ],
  exports: [
    // Configuration
    SubscriptionConfigService,
    
    // Admin Services
    AdminService,
    SubscriptionPlanAdminService,
    FeatureAdminService,
    PlanFeatureAdminService,
    
    // Webhook Services
    WebhookSecurityService,
    WebhookValidationService,
    
    // Repositories
    SubscriptionPlanRepository,
    FeatureRepository,
    UserSubscriptionRepository,
    PlanFeatureRepository,
  ],
})
export class SubscriptionModule {}
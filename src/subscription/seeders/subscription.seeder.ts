import { Injectable, Logger } from '@nestjs/common';
import { SubscriptionPlanRepository } from '../repositories/subscription-plan.repository';
import { SubscriptionPlanCategoryRepository } from '../repositories/subscription-plan-category.repository';
import { FeatureRepository } from '../repositories/feature.repository';
import { CategoryFeatureRepository } from '../repositories/category-feature.repository';

export interface FeatureSeedData {
  key: string;
  name: string;
  description: string;
  tier: 'basic' | 'premium' | 'enterprise';
  tags: string[];
  metadata?: Record<string, any>;
}

export interface CategorySeedData {
  name: string;
  description: string;
  slug: string;
  displayOrder: number;
  color: string;
  icon?: string;
  canBeUpgraded?: boolean;
  metadata?: Record<string, any>;
}

export interface PlanSeedData {
  name: string;
  description: string;
  revenueCatProductId: string;
  categorySlug: string;
  price: number;
  billingPeriod: 'monthly' | 'yearly' | 'lifetime' | 'weekly';
  displayOrder: number;
  metadata?: Record<string, any>;
}

export interface CategoryFeatureAssociation {
  categorySlug: string;
  featureKey: string;
  accessType: 'unlimited' | 'limited' | 'disabled';
  limit?: number;
  configuration?: Record<string, any>;
  priority?: number;
}

@Injectable()
export class SubscriptionSeeder {
  private readonly logger = new Logger(SubscriptionSeeder.name);

  constructor(
    private readonly subscriptionPlanRepository: SubscriptionPlanRepository,
    private readonly subscriptionPlanCategoryRepository: SubscriptionPlanCategoryRepository,
    private readonly featureRepository: FeatureRepository,
    private readonly categoryFeatureRepository: CategoryFeatureRepository,
  ) {}

  async seed(): Promise<void> {
    this.logger.log('Starting subscription seeding...');

    try {
      // Clear existing data (optional - remove if you want to preserve existing data)
      await this.clearExistingData();

      // Seed categories first
      const categories = await this.seedCategories();
      this.logger.log(`Seeded ${categories.length} categories`);

      // Seed features
      const features = await this.seedFeatures();
      this.logger.log(`Seeded ${features.length} features`);

      // Associate features with categories
      await this.seedCategoryFeatureAssociations(categories, features);
      this.logger.log('Completed category-feature associations');

      // Seed subscription plans
      const plans = await this.seedPlans(categories);
      this.logger.log(`Seeded ${plans.length} subscription plans`);

      this.logger.log('Subscription seeding completed successfully');
    } catch (error) {
      this.logger.error('Error during subscription seeding:', error);
      throw error;
    }
  }

  private async clearExistingData(): Promise<void> {
    this.logger.log('Clearing existing subscription data...');
    
    // Note: This will delete all existing data. Remove this method if you want to preserve existing data.
    await this.categoryFeatureRepository.deleteMany({});
    await this.subscriptionPlanRepository.deleteMany({});
    await this.subscriptionPlanCategoryRepository.deleteMany({});
    await this.featureRepository.deleteMany({});
  }

  private async seedCategories(): Promise<any[]> {
    const categoriesData: CategorySeedData[] = [
      {
        name: 'Free',
        description: 'Basic features at no cost',
        slug: 'free',
        displayOrder: 1,
        color: '#6B7280',
        icon: 'free',
        canBeUpgraded: true,
        metadata: {
          tier: 'free',
          popular: false,
          badge: 'Active'
        }
      },
      {
        name: 'Gold',
        description: 'Enhanced features for better dating experience',
        slug: 'gold',
        displayOrder: 2,
        color: '#F59E0B',
        icon: 'star',
        canBeUpgraded: true,
        metadata: {
          tier: 'gold',
          popular: false,
          badge: null
        }
      },
      {
        name: 'Premium',
        description: 'Advanced features for serious daters',
        slug: 'premium',
        displayOrder: 3,
        color: '#DC2626',
        icon: 'crown',
        canBeUpgraded: true,
        metadata: {
          tier: 'premium',
          popular: true,
          badge: 'Popular'
        }
      },
      {
        name: 'Elite',
        description: 'Ultimate dating experience with exclusive features',
        slug: 'elite',
        displayOrder: 4,
        color: '#7C3AED',
        icon: 'diamond',
        canBeUpgraded: false, // Elite tier cannot be upgraded further
        metadata: {
          tier: 'elite',
          popular: false,
          badge: 'VIP'
        }
      }
    ];

    const createdCategories = [];
    for (const categoryData of categoriesData) {
      try {
        const existingCategory = await this.subscriptionPlanCategoryRepository.findBySlug(categoryData.slug);
        if (!existingCategory) {
          const category = await this.subscriptionPlanCategoryRepository.create(categoryData);
          createdCategories.push(category);
          this.logger.log(`Created category: ${categoryData.name}`);
        } else {
          createdCategories.push(existingCategory);
          this.logger.log(`Category already exists: ${categoryData.name}`);
        }
      } catch (error) {
        this.logger.error(`Error creating category ${categoryData.name}:`, error);
      }
    }

    return createdCategories;
  }

  private async seedFeatures(): Promise<any[]> {
    const featuresData: FeatureSeedData[] = [
      // Core Features
      {
        key: 'unlimited_likes',
        name: 'Unlimited Likes',
        description: 'Like as many profiles as you want',
        tier: 'basic',
        tags: ['likes', 'core'],
        metadata: { category: 'interaction' }
      },
      {
        key: 'control_profile',
        name: 'Control your Profile',
        description: 'Manage and customize your dating profile',
        tier: 'basic',
        tags: ['profile', 'control'],
        metadata: { category: 'profile' }
      },
      {
        key: 'see_who_likes_you',
        name: 'See who likes you',
        description: 'View profiles of people who liked you',
        tier: 'basic',
        tags: ['likes', 'visibility'],
        metadata: { category: 'visibility' }
      },
      {
        key: 'blind_date_3_per_month',
        name: '3 Blind Date per month',
        description: 'Get 3 blind dates per month',
        tier: 'basic',
        tags: ['blind_date', 'limited'],
        metadata: { category: 'dating', limit: 3, period: 'monthly' }
      },
      {
        key: 'blind_date_unlimited',
        name: 'Unlimited Blind Date per month',
        description: 'Unlimited blind dates every month',
        tier: 'premium',
        tags: ['blind_date', 'unlimited'],
        metadata: { category: 'dating' }
      },
      {
        key: 'exclusive_room_access',
        name: 'Exclusive Access to the Room',
        description: 'Stay updated on exciting and trending topics',
        tier: 'basic',
        tags: ['room', 'exclusive'],
        metadata: { category: 'social' }
      },
      {
        key: 'hide_ads',
        name: 'Hide Ads',
        description: 'Enjoy an ad-free experience',
        tier: 'premium',
        tags: ['ads', 'premium'],
        metadata: { category: 'experience' }
      },
      {
        key: 'advanced_matching',
        name: 'Advanced Matching Algorithm',
        description: 'Get better matches with our advanced algorithm',
        tier: 'premium',
        tags: ['matching', 'advanced'],
        metadata: { category: 'matching' }
      },
      {
        key: 'incognito_mode',
        name: 'Incognito Mode',
        description: 'Browse profiles privately without being seen',
        tier: 'enterprise',
        tags: ['privacy', 'stealth'],
        metadata: { category: 'privacy' }
      },
      {
        key: 'video_chat',
        name: 'Video Chat',
        description: 'Video call your matches directly in the app',
        tier: 'enterprise',
        tags: ['video', 'communication'],
        metadata: { category: 'communication' }
      },
      {
        key: 'premium_support',
        name: 'Premium Support',
        description: '24/7 priority customer support',
        tier: 'enterprise',
        tags: ['support', 'priority'],
        metadata: { category: 'support' }
      }
    ];

    const createdFeatures = [];
    for (const featureData of featuresData) {
      try {
        const existingFeature = await this.featureRepository.findByKey(featureData.key);
        if (!existingFeature) {
          const feature = await this.featureRepository.create(featureData);
          createdFeatures.push(feature);
          this.logger.log(`Created feature: ${featureData.name}`);
        } else {
          createdFeatures.push(existingFeature);
          this.logger.log(`Feature already exists: ${featureData.name}`);
        }
      } catch (error) {
        this.logger.error(`Error creating feature ${featureData.name}:`, error);
      }
    }

    return createdFeatures;
  }

  private async seedCategoryFeatureAssociations(categories: any[], features: any[]): Promise<void> {
    // Create a map for easy lookup
    const categoryMap = new Map(categories.map(c => [c.slug, c]));
    const featureMap = new Map(features.map(f => [f.key, f]));

    const associations: CategoryFeatureAssociation[] = [
      // Free Tier Features (Basic access with upgrade prompts)
      { categorySlug: 'free', featureKey: 'unlimited_likes', accessType: 'disabled' },
      { categorySlug: 'free', featureKey: 'control_profile', accessType: 'disabled' },
      { categorySlug: 'free', featureKey: 'see_who_likes_you', accessType: 'disabled' },
      { categorySlug: 'free', featureKey: 'exclusive_room_access', accessType: 'disabled', configuration: { upgradeRequired: true } },

      // Gold Tier Features
      { categorySlug: 'gold', featureKey: 'unlimited_likes', accessType: 'unlimited' },
      { categorySlug: 'gold', featureKey: 'control_profile', accessType: 'unlimited' },
      { categorySlug: 'gold', featureKey: 'see_who_likes_you', accessType: 'unlimited' },
      { categorySlug: 'gold', featureKey: 'blind_date_3_per_month', accessType: 'limited', limit: 3, configuration: { resetPeriod: 'monthly' } },
      { categorySlug: 'gold', featureKey: 'exclusive_room_access', accessType: 'unlimited' },

      // Premium Tier Features
      { categorySlug: 'premium', featureKey: 'unlimited_likes', accessType: 'unlimited' },
      { categorySlug: 'premium', featureKey: 'control_profile', accessType: 'unlimited' },
      { categorySlug: 'premium', featureKey: 'see_who_likes_you', accessType: 'unlimited' },
      { categorySlug: 'premium', featureKey: 'blind_date_unlimited', accessType: 'unlimited' },
      { categorySlug: 'premium', featureKey: 'exclusive_room_access', accessType: 'unlimited' },
      { categorySlug: 'premium', featureKey: 'hide_ads', accessType: 'unlimited' },
      { categorySlug: 'premium', featureKey: 'advanced_matching', accessType: 'unlimited' },

      // Elite Tier Features
      { categorySlug: 'elite', featureKey: 'unlimited_likes', accessType: 'unlimited' },
      { categorySlug: 'elite', featureKey: 'control_profile', accessType: 'unlimited' },
      { categorySlug: 'elite', featureKey: 'see_who_likes_you', accessType: 'unlimited' },
      { categorySlug: 'elite', featureKey: 'blind_date_unlimited', accessType: 'unlimited' },
      { categorySlug: 'elite', featureKey: 'exclusive_room_access', accessType: 'unlimited' },
      { categorySlug: 'elite', featureKey: 'hide_ads', accessType: 'unlimited' },
      { categorySlug: 'elite', featureKey: 'advanced_matching', accessType: 'unlimited' },
      { categorySlug: 'elite', featureKey: 'incognito_mode', accessType: 'unlimited' },
      { categorySlug: 'elite', featureKey: 'video_chat', accessType: 'unlimited' },
      { categorySlug: 'elite', featureKey: 'premium_support', accessType: 'unlimited' },
    ];

    for (const association of associations) {
      try {
        const category = categoryMap.get(association.categorySlug);
        const feature = featureMap.get(association.featureKey);

        if (!category || !feature) {
          this.logger.warn(`Skipping association: category ${association.categorySlug} or feature ${association.featureKey} not found`);
          continue;
        }

        const existingAssociation = await this.categoryFeatureRepository.findByCategoryAndFeature(
          category._id.toString(),
          feature._id.toString()
        );

        if (!existingAssociation) {
          const associationData = {
            categoryId: category._id,
            featureId: feature._id,
            accessType: association.accessType,
            limit: association.limit,
            configuration: association.configuration,
            priority: association.priority || 0,
          };

          await this.categoryFeatureRepository.create(associationData);
          this.logger.log(`Created association: ${category.name} - ${feature.name}`);
        } else {
          this.logger.log(`Association already exists: ${category.name} - ${feature.name}`);
        }
      } catch (error) {
        this.logger.error(`Error creating association ${association.categorySlug} - ${association.featureKey}:`, error);
      }
    }
  }

  private async seedPlans(categories: any[]): Promise<any[]> {
    const plansData: PlanSeedData[] = [
      // Free Tier
      {
        name: 'Free Tier',
        description: 'Basic features, no cost',
        revenueCatProductId: 'free_tier',
        categorySlug: 'free',
        price: 0,
        billingPeriod: 'monthly',
        displayOrder: 1,
        metadata: { tier: 'free', popular: false }
      },

      // Gold Tier Plans
      {
        name: 'Gold Tier Weekly',
        description: 'A little extra for more features',
        revenueCatProductId: 'gold_tier_weekly',
        categorySlug: 'gold',
        price: 9.99,
        billingPeriod: 'weekly',
        displayOrder: 2,
        metadata: { tier: 'gold', popular: false }
      },
      {
        name: 'Gold Tier Monthly',
        description: 'A little extra for more features',
        revenueCatProductId: 'gold_tier_monthly',
        categorySlug: 'gold',
        price: 24.99,
        billingPeriod: 'monthly',
        displayOrder: 3,
        metadata: { tier: 'gold', popular: false }
      },

      // Premium Tier Plans
      {
        name: 'Premium Tier Weekly',
        description: 'Control your cravings and advance your search for love',
        categorySlug: 'premium',
        revenueCatProductId: 'premium_tier_weekly',
        price: 14.99,
        billingPeriod: 'weekly',
        displayOrder: 4,
        metadata: { tier: 'premium', popular: true }
      },
      {
        name: 'Premium Tier Monthly',
        description: 'Control your cravings and advance your search for love',
        categorySlug: 'premium',
        revenueCatProductId: 'premium_tier_monthly',
        price: 39.99,
        billingPeriod: 'monthly',
        displayOrder: 5,
        metadata: { tier: 'premium', popular: false }
      },

      // Elite Tier Plans
      {
        name: 'Elite Tier Weekly',
        description: 'Ultimate dating experience with exclusive features',
        categorySlug: 'elite',
        revenueCatProductId: 'elite_tier_weekly',
        price: 19.99,
        billingPeriod: 'weekly',
        displayOrder: 6,
        metadata: { tier: 'elite', popular: false }
      },
      {
        name: 'Elite Tier Monthly',
        description: 'Ultimate dating experience with exclusive features',
        categorySlug: 'elite',
        revenueCatProductId: 'elite_tier_monthly',
        price: 59.99,
        billingPeriod: 'monthly',
        displayOrder: 7,
        metadata: { tier: 'elite', popular: false }
      }
    ];

    // Create a map for easy category lookup
    const categoryMap = new Map(categories.map(c => [c.slug, c]));

    const createdPlans = [];
    for (const planData of plansData) {
      try {
        const existingPlan = await this.subscriptionPlanRepository.findByRevenueCatProductId(planData.revenueCatProductId);
        if (!existingPlan) {
          const category = categoryMap.get(planData.categorySlug);
          if (!category) {
            this.logger.error(`Category not found for slug: ${planData.categorySlug}`);
            continue;
          }

          const planCreateData = {
            ...planData,
            categoryId: category._id,
          };
          delete planCreateData.categorySlug; // Remove the slug as we now have the ID

          const plan = await this.subscriptionPlanRepository.create(planCreateData);
          createdPlans.push(plan);
          this.logger.log(`Created plan: ${planData.name}`);
        } else {
          createdPlans.push(existingPlan);
          this.logger.log(`Plan already exists: ${planData.name}`);
        }
      } catch (error) {
        this.logger.error(`Error creating plan ${planData.name}:`, error);
      }
    }

    return createdPlans;
  }

  async getSeededData(): Promise<{
    categories: any[];
    features: any[];
    plans: any[];
    categoryFeatures: any[];
  }> {
    this.logger.log('Retrieving seeded data...');

    const [categories, features, plans, categoryFeatures] = await Promise.all([
      this.subscriptionPlanCategoryRepository.findAllOrdered(),
      this.featureRepository.findActiveFeatures(),
      this.subscriptionPlanRepository.find({}),
      this.categoryFeatureRepository.findCategoriesWithFeatures(),
    ]);

    return {
      categories,
      features,
      plans,
      categoryFeatures,
    };
  }
}
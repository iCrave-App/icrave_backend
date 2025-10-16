// Example: Creating a subscription plan category with features

// Method 1: Using simple feature IDs (creates features with default settings)
const categoryWithSimpleFeatures = {
  name: 'Premium Plus',
  description: 'Enhanced premium features',
  slug: 'premium-plus',
  displayOrder: 5,
  color: '#8B5CF6',
  icon: 'premium-plus',
  canBeUpgraded: true,
  featureIds: [
    '507f1f77bcf86cd799439011', // unlimited_likes feature ID
    '507f1f77bcf86cd799439012', // see_who_likes_you feature ID
    '507f1f77bcf86cd799439013', // hide_ads feature ID
  ]
};

// Method 2: Using detailed feature configurations
const categoryWithDetailedFeatures = {
  name: 'Business',
  description: 'Business tier with custom limits',
  slug: 'business',
  displayOrder: 6,
  color: '#059669',
  icon: 'business',
  canBeUpgraded: false, // This is the highest tier
  features: [
    {
      featureId: '507f1f77bcf86cd799439011',
      isActive: true,
      accessType: 'unlimited',
      priority: 1
    },
    {
      featureId: '507f1f77bcf86cd799439014',
      isActive: true,
      accessType: 'limited',
      limit: 10,
      configuration: {
        resetPeriod: 'monthly',
        upgradePrompt: 'Upgrade for unlimited access'
      },
      priority: 2
    },
    {
      featureId: '507f1f77bcf86cd799439015',
      isActive: true,
      accessType: 'unlimited',
      configuration: {
        premiumSupport: true,
        responseTime: '1 hour'
      },
      priority: 3
    }
  ]
};

// Method 3: Combining both approaches
const categoryWithMixedFeatures = {
  name: 'Enterprise',
  description: 'Enterprise tier with mixed feature configuration',
  slug: 'enterprise',
  displayOrder: 7,
  color: '#DC2626',
  icon: 'enterprise',
  canBeUpgraded: false,
  // Simple features with default settings
  featureIds: [
    '507f1f77bcf86cd799439016',
    '507f1f77bcf86cd799439017'
  ],
  // Detailed feature configurations
  features: [
    {
      featureId: '507f1f77bcf86cd799439018',
      isActive: true,
      accessType: 'unlimited',
      configuration: {
        dedicatedSupport: true,
        customIntegrations: true
      },
      priority: 1
    }
  ]
};

// API Usage Examples:

// POST /admin/subscription/categories
// Body: categoryWithSimpleFeatures

// POST /admin/subscription/categories  
// Body: categoryWithDetailedFeatures

// POST /admin/subscription/categories
// Body: categoryWithMixedFeatures

// GET /admin/subscription/categories/:id/with-features
// Returns category with all associated features

export {
  categoryWithSimpleFeatures,
  categoryWithDetailedFeatures,
  categoryWithMixedFeatures
};
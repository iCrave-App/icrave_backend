export enum PaymentPlatform {
  GOOGLE_PLAY = 'google_play',
  APP_STORE = 'app_store',
  STRIPE = 'stripe'
}

export enum SubscriptionStatus {
  ACTIVE = 'active',
  EXPIRED = 'expired',
  CANCELLED = 'cancelled',
  PENDING = 'pending',
  REFUNDED = 'refunded'
}

export enum SubscriptionPlan {
  BASIC = 'basic',
  PREMIUM = 'premium',
  GOLD = 'gold'
}
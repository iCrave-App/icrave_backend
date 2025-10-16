export interface IFeatureEntitlementResponseDto {
  features: IEntitledFeatureDto[];
  planName?: string;
  subscriptionStatus?: string;
}

export interface IEntitledFeatureDto {
  key: string;
  name: string;
  description: string;
  isEntitled: boolean;
  configuration?: Record<string, any>;
}

export interface IFeatureAccessCheckDto {
  featureKey: string;
}

export interface IFeatureAccessResponseDto {
  hasAccess: boolean;
  feature: {
    key: string;
    name: string;
    description: string;
  };
  configuration?: Record<string, any>;
  reason?: string;
}
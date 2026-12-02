import { IsIn, IsOptional, IsString } from 'class-validator';

export class CreateCheckoutSessionDto {
  @IsIn(['subscription', 'coins'])
  mode: 'subscription' | 'coins';

  @IsOptional()
  @IsIn(['gold', 'vip'])
  tier?: 'gold' | 'vip';

  @IsOptional()
  @IsIn(['monthly', 'yearly'])
  billingCycle?: 'monthly' | 'yearly';

  @IsOptional()
  @IsString()
  packageId?: string;

  @IsOptional()
  @IsString()
  successUrl?: string;

  @IsOptional()
  @IsString()
  cancelUrl?: string;
}

import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface RevenueCatConfig {
  apiKey: string;
  webhookSecret: string;
  baseUrl: string;
  environment: string;
}

export interface SubscriptionConfig {
  revenueCat: RevenueCatConfig;
  database: {
    connectionString: string;
  };
}

@Injectable()
export class SubscriptionConfigService {
  constructor(private readonly configService: ConfigService) {}

  get revenueCat(): RevenueCatConfig {
    return {
      apiKey: this.configService.get<string>('revenueCat.apiKey'),
      webhookSecret: this.configService.get<string>('revenueCat.webhookSecret'),
      baseUrl: this.configService.get<string>('revenueCat.baseUrl'),
      environment: this.configService.get<string>('revenueCat.environment'),
    };
  }

  get database() {
    return {
      connectionString: this.configService.get<string>('dbUrl'),
    };
  }

  get webhookSecret(): string {
    const secret = this.revenueCat.webhookSecret;
    if (!secret) {
      throw new Error('RevenueCat webhook secret is not configured');
    }
    return secret;
  }

  get apiKey(): string {
    const apiKey = this.revenueCat.apiKey;
    if (!apiKey) {
      throw new Error('RevenueCat API key is not configured');
    }
    return apiKey;
  }

  get baseUrl(): string {
    return this.revenueCat.baseUrl;
  }

  get environment(): string {
    return this.revenueCat.environment;
  }

  validateConfiguration(): void {
    const requiredFields = [
      'revenueCat.webhookSecret',
      'revenueCat.apiKey',
      'dbUrl',
    ];

    const missingFields = requiredFields.filter(
      (field) => !this.configService.get(field),
    );

    if (missingFields.length > 0) {
      throw new Error(
        `Missing required configuration fields: ${missingFields.join(', ')}`,
      );
    }
  }
}
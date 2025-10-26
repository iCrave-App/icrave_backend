import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class WebhookSecurityService {
  private readonly logger = new Logger(WebhookSecurityService.name);

  constructor(private readonly configService: ConfigService) {}

  verifySignature(
    signature: string,
    secret?: string,
  ): boolean {
    try {
      const webhookSecret = secret || this.getWebhookSecret();
      
      if (!webhookSecret) {
        this.logger.error('Webhook secret not configured');
        return false;
      }

      if (!signature) {
        this.logger.warn('Missing signature for verification');
        return false;
      }

      const isValid = signature === webhookSecret;
      return isValid;
    } catch (error) {
      this.logger.error('Error during signature verification', {
        error: error.message,
        stack: error.stack,
      });
      return false;
    }
  }


  /**
   * Retrieves the webhook secret from configuration
   * Supports multiple secret sources for flexibility
   * 
   * @returns The webhook secret string
   */
  private getWebhookSecret(): string {
    return (
      this.configService.get<string>('REVENUECAT_WEBHOOK_SECRET') ||
      this.configService.get<string>('WEBHOOK_SECRET') ||
      ''
    );
  }
}
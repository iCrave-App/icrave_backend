import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';

@Injectable()
export class WebhookSecurityService {
  private readonly logger = new Logger(WebhookSecurityService.name);

  constructor(private readonly configService: ConfigService) {}

  /**
   * Verifies the HMAC-SHA256 signature of a webhook payload
   * Uses timing-safe comparison to prevent timing attacks
   * 
   * @param payload - The raw webhook payload as string
   * @param signature - The signature from the webhook header
   * @param secret - The webhook secret (optional, defaults to config)
   * @returns boolean indicating if signature is valid
   */
  verifySignature(
    payload: string,
    signature: string,
    secret?: string,
  ): boolean {
    try {
      const webhookSecret = secret || this.getWebhookSecret();
      
      if (!webhookSecret) {
        this.logger.error('Webhook secret not configured');
        return false;
      }

      if (!signature || !payload) {
        this.logger.warn('Missing signature or payload for verification');
        return false;
      }

      // Remove 'sha256=' prefix if present (common in webhook signatures)
      const cleanSignature = signature.startsWith('sha256=') 
        ? signature.slice(7) 
        : signature;

      // Generate expected signature
      const expectedSignature = crypto
        .createHmac('sha256', webhookSecret)
        .update(payload, 'utf8')
        .digest('hex');

      // Use timing-safe comparison to prevent timing attacks
      const isValid = this.timingSafeEqual(cleanSignature, expectedSignature);

      if (!isValid) {
        this.logger.warn('Webhook signature verification failed', {
          receivedSignature: cleanSignature.substring(0, 8) + '...',
          expectedSignature: expectedSignature.substring(0, 8) + '...',
        });
      }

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
   * Performs timing-safe comparison of two strings
   * Prevents timing attacks by ensuring comparison takes constant time
   * 
   * @param received - The received signature
   * @param expected - The expected signature
   * @returns boolean indicating if strings are equal
   */
  private timingSafeEqual(received: string, expected: string): boolean {
    try {
      // Ensure both strings are the same length to prevent timing attacks
      if (received.length !== expected.length) {
        return false;
      }

      // Convert to buffers for crypto.timingSafeEqual
      const receivedBuffer = Buffer.from(received, 'hex');
      const expectedBuffer = Buffer.from(expected, 'hex');

      // Ensure buffers are the same length
      if (receivedBuffer.length !== expectedBuffer.length) {
        return false;
      }

      // Use Node.js built-in timing-safe comparison
      return crypto.timingSafeEqual(
        new Uint8Array(receivedBuffer),
        new Uint8Array(expectedBuffer)
      );
    } catch (error) {
      this.logger.error('Error in timing-safe comparison', {
        error: error.message,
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

  /**
   * Validates that webhook security is properly configured
   * Used for health checks and startup validation
   * 
   * @returns boolean indicating if security is properly configured
   */
  isSecurityConfigured(): boolean {
    const secret = this.getWebhookSecret();
    const isConfigured = !!secret && secret.length >= 32; // Minimum 32 chars for security

    if (!isConfigured) {
      this.logger.warn('Webhook security not properly configured', {
        hasSecret: !!secret,
        secretLength: secret?.length || 0,
      });
    }

    return isConfigured;
  }

  /**
   * Generates a secure webhook secret for development/testing
   * Should not be used in production
   * 
   * @returns A randomly generated webhook secret
   */
  generateWebhookSecret(): string {
    return crypto.randomBytes(32).toString('hex');
  }
}
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { google } from 'googleapis';

@Injectable()
export class GooglePlayService {
  private readonly logger = new Logger(GooglePlayService.name);
  private androidPublisher;

  constructor(private configService: ConfigService) {
    this.initializeGooglePlay();
  }

  private async initializeGooglePlay() {
    try {
      const serviceAccountKey = this.configService.get('GOOGLE_SERVICE_ACCOUNT_KEY');
      const auth = new google.auth.GoogleAuth({
        credentials: JSON.parse(serviceAccountKey),
        scopes: ['https://www.googleapis.com/auth/androidpublisher'],
      });

      this.androidPublisher = google.androidpublisher({
        version: 'v3',
        auth,
      });
    } catch (error) {
      this.logger.error('Failed to initialize Google Play service', error);
    }
  }

  async verifySubscription(packageName: string, subscriptionId: string, purchaseToken: string) {
    try {
      const response = await this.androidPublisher.purchases.subscriptions.get({
        packageName,
        subscriptionId,
        token: purchaseToken,
      });

      return {
        isValid: response.data.paymentState === 1, // 1 = paid
        expiryTime: parseInt(response.data.expiryTimeMillis),
        autoRenewing: response.data.autoRenewing,
        orderId: response.data.orderId,
        purchaseType: response.data.purchaseType,
        acknowledgementState: response.data.acknowledgementState,
        data: response.data,
      };
    } catch (error) {
      this.logger.error('Google Play verification failed', error);
      return { isValid: false, error: error.message };
    }
  }

  async verifyProduct(packageName: string, productId: string, purchaseToken: string) {
    try {
      const response = await this.androidPublisher.purchases.products.get({
        packageName,
        productId,
        token: purchaseToken,
      });

      return {
        isValid: response.data.purchaseState === 0, // 0 = purchased
        purchaseTime: parseInt(response.data.purchaseTimeMillis),
        orderId: response.data.orderId,
        acknowledgementState: response.data.acknowledgementState,
        data: response.data,
      };
    } catch (error) {
      this.logger.error('Google Play product verification failed', error);
      return { isValid: false, error: error.message };
    }
  }

  async acknowledgeSubscription(packageName: string, subscriptionId: string, purchaseToken: string) {
    try {
      await this.androidPublisher.purchases.subscriptions.acknowledge({
        packageName,
        subscriptionId,
        token: purchaseToken,
      });
      return { success: true };
    } catch (error) {
      this.logger.error('Failed to acknowledge subscription', error);
      return { success: false, error: error.message };
    }
  }
}
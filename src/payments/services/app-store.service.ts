import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

@Injectable()
export class AppStoreService {
  private readonly logger = new Logger(AppStoreService.name);
  private readonly productionUrl = 'https://buy.itunes.apple.com/verifyReceipt';
  private readonly sandboxUrl = 'https://sandbox.itunes.apple.com/verifyReceipt';

  constructor(private configService: ConfigService) {}

  async verifyReceipt(receiptData: string, sandbox = false) {
    const url = sandbox ? this.sandboxUrl : this.productionUrl;
    const password = this.configService.get('APP_STORE_SHARED_SECRET');

    try {
      const response = await axios.post(url, {
        'receipt-data': receiptData,
        password,
        'exclude-old-transactions': true,
      });

      const { status, receipt, latest_receipt_info } = response.data;

      // Status 21007 means sandbox receipt sent to production
      if (status === 21007 && !sandbox) {
        return this.verifyReceipt(receiptData, true);
      }

      return {
        isValid: status === 0,
        status,
        receipt,
        latestReceiptInfo: latest_receipt_info,
        data: response.data,
      };
    } catch (error) {
      this.logger.error('App Store verification failed', error);
      return { isValid: false, error: error.message };
    }
  }

  async verifySubscription(receiptData: string, productId: string, sandbox = false) {
    const verification = await this.verifyReceipt(receiptData, sandbox);
    
    if (!verification.isValid) {
      return verification;
    }

    const subscriptions = verification.latestReceiptInfo || [];
    const subscription = subscriptions.find(sub => sub.product_id === productId);

    if (!subscription) {
      return { isValid: false, error: 'Subscription not found' };
    }

    const expiresDate = parseInt(subscription.expires_date_ms);
    const isActive = expiresDate > Date.now();

    return {
      isValid: true,
      isActive,
      expiresDate,
      originalTransactionId: subscription.original_transaction_id,
      transactionId: subscription.transaction_id,
      purchaseDate: parseInt(subscription.purchase_date_ms),
      subscription,
      data: verification.data,
    };
  }

  parseReceiptData(receiptData: any) {
    const inApp = receiptData.in_app || [];
    const subscriptions = [];

    inApp.forEach(item => {
      subscriptions.push({
        productId: item.product_id,
        transactionId: item.transaction_id,
        originalTransactionId: item.original_transaction_id,
        purchaseDate: new Date(parseInt(item.purchase_date_ms)),
        expiresDate: item.expires_date_ms ? new Date(parseInt(item.expires_date_ms)) : null,
        isTrialPeriod: item.is_trial_period === 'true',
        isInIntroOfferPeriod: item.is_in_intro_offer_period === 'true',
      });
    });

    return subscriptions;
  }
}
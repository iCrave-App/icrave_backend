import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Subscription, SubscriptionDocument } from '../schemas/subscription.schema';
import { GooglePlayService } from './google-play.service';
import { AppStoreService } from './app-store.service';
import { PaymentPlatform, SubscriptionStatus, SubscriptionPlan } from '../enums/payment-platform.enum';
import { VerifyGooglePlayPurchaseDto, VerifyAppStorePurchaseDto } from '../dto/verify-purchase.dto';
import { convertToObjectId } from 'src/common/helpers/helpers';

@Injectable()
export class PaymentsService {
  constructor(
    @InjectModel(Subscription.name)
    private subscriptionModel: Model<SubscriptionDocument>,
    private googlePlayService: GooglePlayService,
    private appStoreService: AppStoreService,
  ) {}

  async verifyGooglePlayPurchase(userId: string, dto: VerifyGooglePlayPurchaseDto) {
    const verification = await this.googlePlayService.verifySubscription(
      dto.packageName,
      dto.productId,
      dto.purchaseToken
    );

    if (!verification.isValid) {
      throw new BadRequestException('Invalid Google Play purchase');
    }

    const subscription = await this.createSubscription({
      userId: convertToObjectId(userId),
      plan: dto.plan,
      platform: PaymentPlatform.GOOGLE_PLAY,
      transactionId: verification.orderId,
      status: SubscriptionStatus.ACTIVE,
      startDate: new Date(),
      endDate: new Date(verification.expiryTime),
      amount: this.getPlanPrice(dto.plan),
      autoRenew: verification.autoRenewing,
      platformData: verification.data,
    });

    // Acknowledge the purchase
    await this.googlePlayService.acknowledgeSubscription(
      dto.packageName,
      dto.productId,
      dto.purchaseToken
    );

    return subscription;
  }

  async verifyAppStorePurchase(userId: string, dto: VerifyAppStorePurchaseDto) {
    const verification = await this.appStoreService.verifySubscription(
      dto.receiptData,
      dto.productId,
      dto.sandbox
    );

    if (!verification.isValid) {
      throw new BadRequestException('Invalid App Store purchase');
    }

    const subscription = await this.createSubscription({
      userId: convertToObjectId(userId),
      plan: dto.plan,
      platform: PaymentPlatform.APP_STORE,
      transactionId: verification.transactionId,
      originalTransactionId: verification.originalTransactionId,
      status: verification.isActive ? SubscriptionStatus.ACTIVE : SubscriptionStatus.EXPIRED,
      startDate: new Date(verification.purchaseDate),
      endDate: new Date(verification.expiresDate),
      amount: this.getPlanPrice(dto.plan),
      autoRenew: true,
      platformData: verification.data,
    });

    return subscription;
  }

  async getUserSubscriptions(userId: string) {
    return this.subscriptionModel
      .find({ userId: convertToObjectId(userId) })
      .sort({ createdAt: -1 })
      .exec();
  }

  async getActiveSubscription(userId: string) {
    return this.subscriptionModel
      .findOne({
        userId: convertToObjectId(userId),
        status: SubscriptionStatus.ACTIVE,
        endDate: { $gt: new Date() },
      })
      .exec();
  }

  async cancelSubscription(userId: string, subscriptionId: string, reason?: string) {
    const subscription = await this.subscriptionModel.findOneAndUpdate(
      {
        _id: convertToObjectId(subscriptionId),
        userId: convertToObjectId(userId),
      },
      {
        status: SubscriptionStatus.CANCELLED,
        cancelledAt: new Date(),
        cancellationReason: reason,
        autoRenew: false,
      },
      { new: true }
    );

    return subscription;
  }

  async renewSubscription(subscriptionId: string, newEndDate: Date) {
    return this.subscriptionModel.findByIdAndUpdate(
      subscriptionId,
      {
        endDate: newEndDate,
        status: SubscriptionStatus.ACTIVE,
      },
      { new: true }
    );
  }

  private async createSubscription(data: Partial<Subscription>) {
    const subscription = new this.subscriptionModel(data);
    return subscription.save();
  }

  private getPlanPrice(plan: SubscriptionPlan): number {
    const prices = {
      [SubscriptionPlan.BASIC]: 9.99,
      [SubscriptionPlan.PREMIUM]: 19.99,
      [SubscriptionPlan.GOLD]: 29.99,
    };
    return prices[plan] || 0;
  }

  async getSubscriptionStats() {
    const stats = await this.subscriptionModel.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalRevenue: { $sum: '$amount' },
        },
      },
    ]);

    const planStats = await this.subscriptionModel.aggregate([
      {
        $group: {
          _id: '$plan',
          count: { $sum: 1 },
          revenue: { $sum: '$amount' },
        },
      },
    ]);

    return { statusStats: stats, planStats };
  }
}
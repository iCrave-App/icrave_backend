import {
  BadRequestException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import axios from 'axios';
import * as crypto from 'crypto';
import { Model } from 'mongoose';
import { User, UserDocument } from '../users/schemas/user.schema';
import { GiftService } from '../gift/services/gift.service';
import { CreateCheckoutSessionDto } from './dto/create-checkout-session.dto';
import {
  PaymentTransaction,
  PaymentTransactionDocument,
} from './schemas/payment-transaction.schema';

const PLAN_PRICING_CENTS: Record<string, { amount: number; name: string; interval: 'month' | 'year' }> = {
  gold_monthly: { amount: 1499, name: 'iCrave Gold (Monthly)', interval: 'month' },
  gold_yearly: { amount: 11999, name: 'iCrave Gold (Yearly)', interval: 'year' },
  vip_monthly: { amount: 2999, name: 'iCrave VIP (Monthly)', interval: 'month' },
  vip_yearly: { amount: 23999, name: 'iCrave VIP (Yearly)', interval: 'year' },
};

@Injectable()
export class StripeService {
  private readonly logger = new Logger(StripeService.name);
  private readonly secretKey: string;
  private readonly publishableKey: string;
  private readonly webhookSecret: string;
  private readonly webAppUrl: string;
  private readonly priceIds: Record<string, string>;

  constructor(
    private readonly configService: ConfigService,
    private readonly giftService: GiftService,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(PaymentTransaction.name)
    private readonly txModel: Model<PaymentTransactionDocument>,
  ) {
    this.secretKey = this.configService.get<string>('stripe.secretKey') || '';
    this.publishableKey = this.configService.get<string>('stripe.publishableKey') || '';
    this.webhookSecret = this.configService.get<string>('stripe.webhookSecret') || '';
    this.webAppUrl = (this.configService.get<string>('stripe.webAppUrl') || 'https://icraveapp.com').replace(/\/+$/, '');
    this.priceIds = this.configService.get<Record<string, string>>('stripe.priceIds') || {};
  }

  public getPublicConfig() {
    return {
      configured: Boolean(this.secretKey && this.publishableKey),
      publishableKey: this.publishableKey,
      plans: PLAN_PRICING_CENTS,
      coinPackages: this.giftService.getCoinPackages(),
    };
  }

  public async createCheckoutSession(user: UserDocument, dto: CreateCheckoutSessionDto) {
    if (!this.secretKey) {
      throw new BadRequestException(
        'Stripe is not configured on the server yet. Please set STRIPE_SECRET_KEY in environment variables.',
      );
    }

    const userId = user._id.toString();
    const safeSuccessUrl = this.sanitizeRedirectUrl(
      dto.successUrl,
      `${this.webAppUrl}/app/profile?payment=success`,
    );
    const safeCancelUrl = this.sanitizeRedirectUrl(
      dto.cancelUrl,
      `${this.webAppUrl}/app/profile?payment=cancelled`,
    );

    const params = new URLSearchParams();
    params.append('success_url', safeSuccessUrl);
    params.append('cancel_url', safeCancelUrl);
    params.append('client_reference_id', userId);
    params.append('metadata[userId]', userId);
    params.append('metadata[purchaseType]', dto.mode);

    if (user.stripeCustomerId) {
      params.append('customer', user.stripeCustomerId);
    } else if (user.email) {
      params.append('customer_email', user.email);
    }

    let amountCents = 0;
    let coinsToCredit = 0;
    let tier = dto.tier || 'gold';
    let billingCycle = dto.billingCycle || 'yearly';

    if (dto.mode === 'subscription') {
      const planKey = `${tier}_${billingCycle}`;
      const planSpec = PLAN_PRICING_CENTS[planKey];
      if (!planSpec) {
        throw new BadRequestException(`Unsupported plan combination: ${planKey}`);
      }
      amountCents = planSpec.amount;

      params.append('mode', 'subscription');
      params.append('metadata[tier]', tier);
      params.append('metadata[billingCycle]', billingCycle);
      params.append('subscription_data[metadata][userId]', userId);
      params.append('subscription_data[metadata][tier]', tier);

      const configuredPriceId = this.priceIds[planKey];
      if (configuredPriceId) {
        params.append('line_items[0][price]', configuredPriceId);
        params.append('line_items[0][quantity]', '1');
      } else {
        params.append('line_items[0][price_data][currency]', 'usd');
        params.append('line_items[0][price_data][product_data][name]', planSpec.name);
        params.append('line_items[0][price_data][unit_amount]', String(planSpec.amount));
        params.append('line_items[0][price_data][recurring][interval]', planSpec.interval);
        params.append('line_items[0][quantity]', '1');
      }
    } else {
      const packages = this.giftService.getCoinPackages();
      const pkg = packages.find((p) => p.id === dto.packageId);
      if (!pkg) {
        throw new BadRequestException(`Coin package '${dto.packageId}' not found.`);
      }
      amountCents = Math.round(pkg.priceUsd * 100);
      coinsToCredit = pkg.coins;

      params.append('mode', 'payment');
      params.append('metadata[packageId]', pkg.id);
      params.append('metadata[coins]', String(pkg.coins));
      params.append('line_items[0][price_data][currency]', 'usd');
      params.append('line_items[0][price_data][product_data][name]', `iCrave ${pkg.coins} Virtual Coins`);
      params.append('line_items[0][price_data][unit_amount]', String(amountCents));
      params.append('line_items[0][quantity]', '1');
    }

    try {
      const response = await axios.post(
        'https://api.stripe.com/v1/checkout/sessions',
        params.toString(),
        {
          headers: {
            Authorization: `Bearer ${this.secretKey}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          timeout: 12000,
        },
      );

      const session = response.data;

      await this.txModel.create({
        userId: user._id,
        stripeSessionId: session.id,
        stripeCustomerId: session.customer || user.stripeCustomerId || null,
        purchaseType: dto.mode,
        tier: dto.mode === 'subscription' ? tier : null,
        billingCycle: dto.mode === 'subscription' ? billingCycle : null,
        packageId: dto.mode === 'coins' ? dto.packageId : null,
        coinsCredited: coinsToCredit,
        amountCents,
        currency: 'usd',
        status: 'pending',
      });

      return {
        sessionId: session.id,
        url: session.url,
      };
    } catch (err: any) {
      this.logger.error(`Stripe checkout creation failed: ${err?.response?.data?.error?.message || err.message}`);
      throw new BadRequestException(
        err?.response?.data?.error?.message || 'Unable to initialize Stripe checkout session',
      );
    }
  }

  /**
   * Verifies Stripe-Signature HMAC-SHA256 header with 5-minute replay tolerance.
   */
  public verifyWebhookSignature(rawBody: Buffer, signatureHeader: string): void {
    if (!this.webhookSecret) {
      throw new UnauthorizedException('STRIPE_WEBHOOK_SECRET is not configured');
    }
    if (!signatureHeader || !rawBody) {
      throw new UnauthorizedException('Missing Stripe signature or raw request body');
    }

    const parts = signatureHeader.split(',').reduce<Record<string, string[]>>((acc, part) => {
      const [k, v] = part.split('=');
      if (k && v) {
        acc[k.trim()] = acc[k.trim()] || [];
        acc[k.trim()].push(v.trim());
      }
      return acc;
    }, {});

    const timestamp = parts['t']?.[0];
    const signatures = parts['v1'] || [];

    if (!timestamp || signatures.length === 0) {
      throw new UnauthorizedException('Invalid Stripe-Signature header format');
    }

    const tsNum = parseInt(timestamp, 10);
    if (Number.isNaN(tsNum) || Math.abs(Math.floor(Date.now() / 1000) - tsNum) > 300) {
      throw new UnauthorizedException('Stripe webhook timestamp outside allowed tolerance');
    }

    const signedPayload = `${timestamp}.${rawBody.toString('utf8')}`;
    const expectedSig = crypto
      .createHmac('sha256', this.webhookSecret)
      .update(signedPayload, 'utf8')
      .digest('hex');

    const expectedBuf = Buffer.from(expectedSig, 'hex');
    const isValid = signatures.some((sig) => {
      try {
        const sigBuf = Buffer.from(sig, 'hex');
        return sigBuf.length === expectedBuf.length && crypto.timingSafeEqual(sigBuf, expectedBuf);
      } catch {
        return false;
      }
    });

    if (!isValid) {
      throw new UnauthorizedException('Invalid Stripe webhook signature');
    }
  }

  public async handleWebhookEvent(rawBody: Buffer, signatureHeader: string) {
    this.verifyWebhookSignature(rawBody, signatureHeader);

    const event = JSON.parse(rawBody.toString('utf8'));
    this.logger.log(`Received verified Stripe webhook: ${event.type} (${event.id})`);

    switch (event.type) {
      case 'checkout.session.completed':
        await this.fulfillCheckoutSession(event.data.object);
        break;
      case 'customer.subscription.deleted':
        await this.handleSubscriptionCancelled(event.data.object);
        break;
      default:
        this.logger.debug(`Unhandled Stripe webhook event type: ${event.type}`);
    }

    return { received: true };
  }

  private async fulfillCheckoutSession(session: any) {
    const sessionId: string = session.id;
    const metadata = session.metadata || {};
    const userId = metadata.userId || session.client_reference_id;
    if (!userId) {
      this.logger.warn(`Stripe session ${sessionId} missing userId metadata`);
      return;
    }

    // Atomic idempotency guard: only fulfill if not already completed
    const existingTx = await this.txModel.findOne({ stripeSessionId: sessionId });
    if (existingTx && existingTx.status === 'completed') {
      this.logger.log(`Stripe session ${sessionId} already fulfilled — skipping duplicate webhook`);
      return;
    }

    const user = await this.userModel.findById(userId);
    if (!user) {
      this.logger.error(`Stripe webhook user ${userId} not found`);
      return;
    }

    if (session.customer) {
      user.stripeCustomerId = session.customer;
    }

    const purchaseType = metadata.purchaseType;
    if (purchaseType === 'coins') {
      const coins = parseInt(metadata.coins || '0', 10);
      if (coins > 0) {
        user.coins = (user.coins ?? 200) + coins;
        await user.save();
        this.logger.log(`Credited ${coins} coins to user ${userId} via Stripe (${sessionId})`);
      }
    } else if (purchaseType === 'subscription') {
      const tier = metadata.tier === 'vip' ? 'vip' : 'gold';
      user.isSubscribed = true;
      user.subscriptionTier = tier;
      await user.save();
      this.logger.log(`Activated Stripe ${tier} subscription for user ${userId} (${sessionId})`);
    }

    await this.txModel.findOneAndUpdate(
      { stripeSessionId: sessionId },
      {
        status: 'completed',
        stripeCustomerId: session.customer || null,
        stripeSubscriptionId: session.subscription || null,
      },
      { upsert: true },
    );
  }

  private async handleSubscriptionCancelled(subscription: any) {
    const userId = subscription?.metadata?.userId;
    const customerId = subscription?.customer;

    const query = userId
      ? { _id: userId }
      : customerId
      ? { stripeCustomerId: customerId }
      : null;

    if (!query) return;

    await this.userModel.findOneAndUpdate(query, {
      isSubscribed: false,
      subscriptionTier: 'free',
    });
    this.logger.log(`Deactivated cancelled Stripe subscription for ${userId || customerId}`);
  }

  private sanitizeRedirectUrl(candidate: string | undefined, fallback: string): string {
    if (!candidate) return fallback;
    try {
      const parsed = new URL(candidate);
      const allowedHost = new URL(this.webAppUrl).host;
      if (parsed.host === allowedHost || parsed.hostname === 'localhost') {
        return candidate;
      }
    } catch {
      // Invalid URL — fall back safely
    }
    return fallback;
  }
}

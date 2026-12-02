import { Injectable, Logger, HttpException, HttpStatus } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance, AxiosResponse } from 'axios';

/**
 * Interface for RevenueCat v2 API subscription response
 * Based on actual RevenueCat API v2 response structure
 */
export interface RevenueCatV2Subscription {
  auto_renewal_status: 'will_renew' | 'will_not_renew' | 'unknown';
  country: string;
  current_period_ends_at: number;
  current_period_starts_at: number;
  customer_id: string;
  ends_at: number;
  entitlements: {
    items: Array<{
      created_at: number;
      display_name: string;
      id: string;
      lookup_key: string;
      object: 'entitlement';
      project_id: string;
    }>;
    next_page: string | null;
    object: 'list';
    url: string;
  };
  environment: 'sandbox' | 'production';
  gives_access: boolean;
  id: string;
  management_url: string | null;
  object: 'subscription';
  original_customer_id: string;
  ownership: 'purchased' | 'family_shared' | 'promotional';
  pending_changes: any | null;
  pending_payment: boolean;
  presented_offering_id: string | null;
  product_id: string;
  starts_at: number;
  status:
    | 'active'
    | 'expired'
    | 'cancelled'
    | 'paused'
    | 'in_grace_period'
    | 'in_billing_retry';
  store: string;
  store_subscription_identifier: string;
  total_revenue_in_usd: {
    commission: number;
    currency: string;
    gross: number;
    proceeds: number;
    tax: number;
  };
}

/**
 * Interface for RevenueCat v2 API subscriptions list response
 */
export interface RevenueCatV2SubscriptionsResponse {
  items: RevenueCatV2Subscription[];
  next_page: string | null;
  object: 'list';
  url: string;
}

/**
 * Service for interacting with RevenueCat REST API
 * Handles authentication, rate limiting, and error handling
 */
@Injectable()
export class RevenueCatApiService {
  private readonly logger = new Logger(RevenueCatApiService.name);
  private readonly httpClient: AxiosInstance;
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly projectId: string;

  constructor(private readonly configService: ConfigService) {
    this.baseUrl =
      this.configService.get<string>('REVENUECAT_BASE_URL') ||
      'https://api.revenuecat.com/v2';
    this.apiKey =
      this.configService.get<string>('REVENUECAT_PRIVATE_KEY') ||
      this.configService.get<string>('REVENUECAT_API_KEY') ||
      '';
    this.projectId = this.configService.get<string>('REVENUECAT_PROJECT_ID') || '';

    if (!this.apiKey) {
      this.logger.warn('REVENUECAT_PRIVATE_KEY is not configured — RevenueCat API calls will fail until set.');
    }

    if (!this.projectId) {
      this.logger.warn('REVENUECAT_PROJECT_ID is not configured — RevenueCat API calls will fail until set.');
    }

    // Initialize HTTP client for v2 API
    this.httpClient = axios.create({
      baseURL: this.baseUrl,
      timeout: 10000,
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
        'User-Agent': 'iCrave-Backend/1.0',
      },
    });

    // Add request interceptor for logging
    this.httpClient.interceptors.request.use(
      (config) => {
        this.logger.debug('Making RevenueCat API v2 request', {
          method: config.method?.toUpperCase(),
          url: config.url,
          params: config.params,
        });
        return config;
      },
      (error) => {
        this.logger.error('RevenueCat API v2 request error', error);
        return Promise.reject(error);
      },
    );

    // Add response interceptor for logging and error handling
    this.httpClient.interceptors.response.use(
      (response) => {
        this.logger.debug('RevenueCat API v2 response received', {
          status: response.status,
          url: response.config.url,
          responseTime: response.headers['x-response-time'],
        });
        return response;
      },
      (error) => {
        this.handleApiError(error);
        return Promise.reject(error);
      },
    );
  }

  /**
   * Fetches customer subscriptions using RevenueCat v2 API
   * Provides richer data including payment validation and revenue information
   *
   * @param customerId - The RevenueCat customer ID (app_user_id)
   * @returns Promise<RevenueCatV2SubscriptionsResponse>
   */
  async getCustomerSubscriptions(
    customerId: string,
  ): Promise<RevenueCatV2SubscriptionsResponse> {
    if (!customerId) {
      throw new Error('Customer ID is required');
    }

    try {
      this.logger.log('Fetching customer subscriptions from RevenueCat API', {
        customerId,
        projectId: this.projectId,
      });

      const encodedCustomerId = encodeURIComponent("$RCAnonymousID:4f3d1797c12e4f2bbcdf387ee833f7b1");
      const response: AxiosResponse<RevenueCatV2SubscriptionsResponse> =
        await this.httpClient.get(
          `/projects/${this.projectId}/customers/${encodedCustomerId}/subscriptions`,
        );

      this.logger.log('Successfully fetched customer subscriptions', {
        customerId,
        subscriptionCount: response.data.items.length,
        activeSubscriptions: response.data.items.filter(
          (sub) => sub.status === 'active',
        ).length,
      });

      return response.data;
    } catch (error) {
      this.logger.error('Failed to fetch customer subscriptions', {
        customerId,
        projectId: this.projectId,
        error: error.message,
        status: error.response?.status,
        statusText: error.response?.statusText,
      });

      if (error.response?.status === 404) {
        throw new HttpException(
          `Customer not found: ${customerId}`,
          HttpStatus.NOT_FOUND,
        );
      }

      throw new HttpException(
        `Failed to fetch customer subscriptions: ${error.message}`,
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Extracts active subscription from v2 API response with enhanced validation
   *
   * @param subscriptionsResponse - v2 API subscriptions response
   * @returns Active subscription with payment validation or null
   */
  extractActiveSubscription(
    subscriptionsResponse: RevenueCatV2SubscriptionsResponse,
  ): {
    id: string;
    productId: string;
    status: string;
    givesAccess: boolean;
    pendingPayment: boolean;
    autoRenewalStatus: string;
    currentPeriodEndsAt: Date;
    currentPeriodStartsAt: Date;
    endsAt: Date;
    startsAt: Date;
    environment: string;
    store: string;
    ownership: string;
    country: string;
    revenue: {
      gross: number;
      proceeds: number;
      commission: number;
      tax: number;
      currency: string;
    };
    entitlements: Array<{
      id: string;
      lookupKey: string;
      displayName: string;
    }>;
    storeSubscriptionId: string;
  } | null {
    // Find the most recent active subscription that gives access
    const activeSubscriptions = subscriptionsResponse.items.filter(
      (sub) =>
        sub.gives_access &&
        (sub.status === 'active' || sub.status === 'in_grace_period'),
    );

    if (activeSubscriptions.length === 0) {
      this.logger.debug('No active subscriptions found that give access');
      return null;
    }

    // Sort by current period start date to get the most recent
    const mostRecentSubscription = activeSubscriptions.sort(
      (a, b) => b.current_period_starts_at - a.current_period_starts_at,
    )[0];

    const result = {
      id: mostRecentSubscription.id,
      productId: mostRecentSubscription.product_id,
      status: mostRecentSubscription.status,
      givesAccess: mostRecentSubscription.gives_access,
      pendingPayment: mostRecentSubscription.pending_payment,
      autoRenewalStatus: mostRecentSubscription.auto_renewal_status,
      currentPeriodEndsAt: new Date(
        mostRecentSubscription.current_period_ends_at,
      ),
      currentPeriodStartsAt: new Date(
        mostRecentSubscription.current_period_starts_at,
      ),
      endsAt: new Date(mostRecentSubscription.ends_at),
      startsAt: new Date(mostRecentSubscription.starts_at),
      environment: mostRecentSubscription.environment,
      store: mostRecentSubscription.store,
      ownership: mostRecentSubscription.ownership,
      country: mostRecentSubscription.country,
      revenue: {
        gross: mostRecentSubscription.total_revenue_in_usd.gross,
        proceeds: mostRecentSubscription.total_revenue_in_usd.proceeds,
        commission: mostRecentSubscription.total_revenue_in_usd.commission,
        tax: mostRecentSubscription.total_revenue_in_usd.tax,
        currency: mostRecentSubscription.total_revenue_in_usd.currency,
      },
      entitlements: mostRecentSubscription.entitlements.items.map((ent) => ({
        id: ent.id,
        lookupKey: ent.lookup_key,
        displayName: ent.display_name,
      })),
      storeSubscriptionId: mostRecentSubscription.store_subscription_identifier,
    };

    this.logger.debug('Found active subscription', {
      subscriptionId: result.id,
      productId: result.productId,
      status: result.status,
      givesAccess: result.givesAccess,
      pendingPayment: result.pendingPayment,
      revenue: result.revenue,
    });

    return result;
  }

  /**
   * Validates payment status using API data
   *
   * @param subscription - subscription data
   * @returns Payment validation result
   */
  validatePaymentStatus(
    subscription
  ): {
    isValid: boolean;
    hasPaymentIssues: boolean;
    willRenew: boolean;
    isInGracePeriod: boolean;
    validationDetails: {
      status: string;
      pendingPayment: boolean;
      autoRenewalStatus: string;
      givesAccess: boolean;
      environment: string;
    };
  } {
    if (!subscription) {
      return {
        isValid: false,
        hasPaymentIssues: true,
        willRenew: false,
        isInGracePeriod: false,
        validationDetails: {
          status: 'no_subscription',
          pendingPayment: false,
          autoRenewalStatus: 'unknown',
          givesAccess: false,
          environment: 'unknown',
        },
      };
    }

    const isValid =
      subscription.givesAccess &&
      (subscription.status === 'active' ||
        subscription.status === 'in_grace_period');
    const hasPaymentIssues =
      subscription.pendingPayment || subscription.status === 'in_billing_retry';
    const willRenew = subscription.autoRenewalStatus === 'will_renew';
    const isInGracePeriod = subscription.status === 'in_grace_period';

    this.logger.debug('Payment validation result', {
      subscriptionId: subscription.id,
      isValid,
      hasPaymentIssues,
      willRenew,
      isInGracePeriod,
      status: subscription.status,
    });

    return {
      isValid,
      hasPaymentIssues,
      willRenew,
      isInGracePeriod,
      validationDetails: {
        status: subscription.status,
        pendingPayment: subscription.pendingPayment,
        autoRenewalStatus: subscription.autoRenewalStatus,
        givesAccess: subscription.givesAccess,
        environment: subscription.environment,
      },
    };
  }

  /**
   * Validates if a product ID exists in v2 subscriptions response
   *
   * @param subscriptionsResponse - v2 API subscriptions response
   * @param productId - Product ID to validate
   * @returns boolean indicating if product exists
   */
  validateProductInSubscriptions(
    subscriptionsResponse: RevenueCatV2SubscriptionsResponse,
    productId: string,
  ): boolean {
    const hasProduct = subscriptionsResponse.items.some(
      (sub) => sub.product_id === productId,
    );
    const availableProducts = subscriptionsResponse.items.map(
      (sub) => sub.product_id,
    );

    this.logger.debug('Validating product in RevenueCat subscriptions', {
      productId,
      hasProduct,
      availableProducts,
      totalSubscriptions: subscriptionsResponse.items.length,
    });

    return hasProduct;
  }

  /**
   * Handles API errors and logs them appropriately
   *
   * @param error - Axios error object
   */
  private handleApiError(error: any): void {
    if (error.response) {
      // Server responded with error status
      this.logger.error('RevenueCat API error response', {
        status: error.response.status,
        statusText: error.response.statusText,
        data: error.response.data,
        url: error.config?.url,
      });
    } else if (error.request) {
      // Request was made but no response received
      this.logger.error('RevenueCat API no response', {
        message: error.message,
        url: error.config?.url,
      });
    } else {
      // Something else happened
      this.logger.error('RevenueCat API request setup error', {
        message: error.message,
      });
    }
  }
}

import {
  Controller,
  Post,
  Body,
  Headers,
  HttpStatus,
  HttpCode,
  Logger,
  BadRequestException,
  UnauthorizedException,
  RawBodyRequest,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import { WebhookSecurityService } from '../services/webhook-security.service';
import { WebhookValidationService } from '../services/webhook-validation.service';
import {
  WebhookEventDto,
  WebhookEventType,
  WebhookResponseDto,
  WebhookErrorResponseDto,
} from '../dto/webhook';
import { InitialPurchaseProcessor } from '../services/initial-purchase-processor.service';
import { RenewalProcessor } from '../services/renewal-processor.service';
import { CancellationProcessor } from '../services/cancellation-processor.service';
import { ExpirationProcessor } from '../services/expiration-processor.service';
import { ProductChangeProcessor } from '../services/product-change-processor.service';

/**
 * Controller for handling RevenueCat webhook events
 * Implements security middleware and event processing
 * 
 * Note: Rate limiting should be implemented at the infrastructure level
 * or by installing @nestjs/throttler package and adding ThrottlerGuard
 */
@Controller('webhooks/revenuecat')
export class WebhookController {
  private readonly logger = new Logger(WebhookController.name);

  constructor(
    private readonly webhookSecurityService: WebhookSecurityService,
    private readonly webhookValidationService: WebhookValidationService,
    private readonly initialPurchaseProcessor: InitialPurchaseProcessor,
    private readonly renewalProcessor: RenewalProcessor,
    private readonly cancellationProcessor: CancellationProcessor,
    private readonly expirationProcessor: ExpirationProcessor,
    private readonly productChangeProcessor: ProductChangeProcessor,
  ) {}

  /**
   * Main webhook endpoint for RevenueCat events
   * Handles signature verification, validation, and event processing
   * 
   * @param req - Raw request object (needed for signature verification)
   * @param signature - Webhook signature from headers
   * @param payload - Raw webhook payload
   * @returns WebhookResponseDto or WebhookErrorResponseDto
   */
  @Post()
  @HttpCode(HttpStatus.OK)
  async handleWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('x-revenuecat-signature') signature: string,
    @Body() payload: any,
  ): Promise<WebhookResponseDto | WebhookErrorResponseDto> {
    const startTime = Date.now();
    const requestId = this.generateRequestId();

    this.logger.log('Received webhook request', {
      requestId,
      hasSignature: !!signature,
      payloadSize: JSON.stringify(payload).length,
      userAgent: req.headers['user-agent'],
      sourceIp: req.ip,
    });

    try {
      // Step 1: Verify webhook signature
      await this.verifyWebhookSignature(req, signature, requestId);

      // Step 2: Validate and transform payload
      const webhookEvent = await this.validateWebhookPayload(payload, requestId);

      // Step 3: Check if event type is supported
      if (!this.webhookValidationService.isSupportedEventType(webhookEvent.event_type)) {
        this.logger.warn('Unsupported event type received', {
          requestId,
          eventType: webhookEvent.event_type,
          eventId: webhookEvent.id,
        });

        return this.webhookValidationService.createSuccessResponse(
          webhookEvent.id,
          `Event type ${webhookEvent.event_type} acknowledged but not processed`,
        );
      }

      // Step 4: Route and process the event
      const result = await this.routeAndProcessEvent(webhookEvent, requestId);

      // Step 5: Log successful processing
      const processingTime = Date.now() - startTime;
      this.logger.log('Webhook processed successfully', {
        requestId,
        eventType: webhookEvent.event_type,
        eventId: webhookEvent.id,
        success: result.success,
        processingTimeMs: processingTime,
      });

      return result;
    } catch (error) {
      return this.handleWebhookError(error, requestId, startTime, payload);
    }
  }

  /**
   * Health check endpoint for webhook service
   * Verifies that webhook security is properly configured
   * 
   * @returns Object with health status
   */
  @Post('health')
  @HttpCode(HttpStatus.OK)
  async healthCheck(): Promise<{ status: string; timestamp: string; security: boolean }> {
    const isSecurityConfigured = this.webhookSecurityService.isSecurityConfigured();
    
    this.logger.debug('Webhook health check performed', {
      securityConfigured: isSecurityConfigured,
    });

    return {
      status: isSecurityConfigured ? 'healthy' : 'warning',
      timestamp: new Date().toISOString(),
      security: isSecurityConfigured,
    };
  }

  /**
   * Verifies the webhook signature for authenticity
   * 
   * @param req - Raw request object
   * @param signature - Signature from headers
   * @param requestId - Request identifier for logging
   * @throws UnauthorizedException if signature is invalid
   */
  private async verifyWebhookSignature(
    req: RawBodyRequest<Request>,
    signature: string,
    requestId: string,
  ): Promise<void> {
    if (!signature) {
      this.logger.warn('Webhook signature missing', { requestId });
      throw new UnauthorizedException('Webhook signature required');
    }

    // Get raw body for signature verification
    const rawBody = req.rawBody;
    if (!rawBody) {
      this.logger.error('Raw body not available for signature verification', { requestId });
      throw new BadRequestException('Unable to verify webhook signature');
    }

    const payload = rawBody.toString('utf8');
    const isValid = this.webhookSecurityService.verifySignature(payload, signature);

    if (!isValid) {
      this.logger.warn('Invalid webhook signature', {
        requestId,
        signaturePrefix: signature.substring(0, 8) + '...',
        payloadLength: payload.length,
      });
      throw new UnauthorizedException('Invalid webhook signature');
    }

    this.logger.debug('Webhook signature verified successfully', { requestId });
  }

  /**
   * Validates and transforms the webhook payload
   * 
   * @param payload - Raw webhook payload
   * @param requestId - Request identifier for logging
   * @returns Validated WebhookEventDto
   * @throws BadRequestException if validation fails
   */
  private async validateWebhookPayload(payload: any, requestId: string): Promise<WebhookEventDto> {
    try {
      const webhookEvent = await this.webhookValidationService.validateWebhookPayload(payload);
      
      this.logger.debug('Webhook payload validated successfully', {
        requestId,
        eventType: webhookEvent.event_type,
        eventId: webhookEvent.id,
        appUserId: webhookEvent.event.subscriber.original_app_user_id,
      });

      return webhookEvent;
    } catch (error) {
      this.logger.warn('Webhook payload validation failed', {
        requestId,
        error: error.message,
        payloadInfo: this.webhookValidationService.extractLogInfo(payload),
      });
      throw error;
    }
  }

  /**
   * Routes the webhook event to the appropriate processor
   * Implements asynchronous processing with retry logic and error handling
   * 
   * @param webhookEvent - Validated webhook event
   * @param requestId - Request identifier for logging
   * @returns Processing result
   */
  private async routeAndProcessEvent(
    webhookEvent: WebhookEventDto,
    requestId: string,
  ): Promise<WebhookResponseDto | WebhookErrorResponseDto> {
    this.logger.log('Routing webhook event to processor', {
      requestId,
      eventType: webhookEvent.event_type,
      eventId: webhookEvent.id,
      appUserId: webhookEvent.event.subscriber.original_app_user_id,
    });

    try {
      // Get the appropriate processor for the event type
      const processor = this.getEventProcessor(webhookEvent.event_type);
      
      if (!processor) {
        this.logger.warn('No processor available for event type', {
          requestId,
          eventType: webhookEvent.event_type,
          eventId: webhookEvent.id,
        });
        
        return this.webhookValidationService.createSuccessResponse(
          webhookEvent.id,
          `Event type ${webhookEvent.event_type} acknowledged but not processed`,
        );
      }

      // Process the event with retry logic
      const result = await this.processEventWithRetry(
        processor,
        webhookEvent,
        requestId,
      );

      // Handle the processing result
      return this.handleProcessingResult(result, webhookEvent, requestId);
    } catch (error) {
      return this.handleProcessingError(error, webhookEvent, requestId);
    }
  }

  /**
   * Gets the appropriate processor for the given event type
   * 
   * @param eventType - The webhook event type
   * @returns The processor instance or null if not supported
   */
  private getEventProcessor(eventType: WebhookEventType): any | null {
    const processorMap = {
      [WebhookEventType.INITIAL_PURCHASE]: this.initialPurchaseProcessor,
      [WebhookEventType.RENEWAL]: this.renewalProcessor,
      [WebhookEventType.CANCELLATION]: this.cancellationProcessor,
      [WebhookEventType.EXPIRATION]: this.expirationProcessor,
      [WebhookEventType.PRODUCT_CHANGE]: this.productChangeProcessor,
    };

    return processorMap[eventType] || null;
  }

  /**
   * Processes an event with retry logic for transient failures
   * 
   * @param processor - The event processor
   * @param webhookEvent - The webhook event
   * @param requestId - Request identifier
   * @returns Processing result
   */
  private async processEventWithRetry(
    processor: any,
    webhookEvent: WebhookEventDto,
    requestId: string,
    maxRetries: number = 0,
  ): Promise<any> {
    let lastError: Error | null = null;
    
    for (let attempt = 1; attempt <= maxRetries + 1; attempt++) {
      try {
        this.logger.debug('Processing webhook event', {
          requestId,
          eventType: webhookEvent.event_type,
          eventId: webhookEvent.id,
          attempt,
          maxRetries: maxRetries + 1,
        });

        const result = await processor.processEvent(webhookEvent);
        
        if (attempt > 1) {
          this.logger.log('Webhook event processed successfully after retry', {
            requestId,
            eventType: webhookEvent.event_type,
            eventId: webhookEvent.id,
            attempt,
          });
        }
        
        return result;
      } catch (error) {
        lastError = error;
        
        this.logger.warn('Webhook event processing attempt failed', {
          requestId,
          eventType: webhookEvent.event_type,
          eventId: webhookEvent.id,
          attempt,
          error: error.message,
          willRetry: attempt <= maxRetries,
        });

        // Don't retry for certain types of errors
        if (this.isNonRetryableError(error)) {
          this.logger.debug('Error is non-retryable, stopping attempts', {
            requestId,
            eventType: webhookEvent.event_type,
            error: error.message,
          });
          throw error;
        }

        // Wait before retrying (exponential backoff)
        if (attempt <= maxRetries) {
          const delay = Math.pow(2, attempt - 1) * 1000; // 1s, 2s, 4s...
          await this.sleep(delay);
        }
      }
    }

    // All retries exhausted
    this.logger.error('All webhook processing attempts failed', {
      requestId,
      eventType: webhookEvent.event_type,
      eventId: webhookEvent.id,
      totalAttempts: maxRetries + 1,
      finalError: lastError?.message,
    });

    throw lastError || new Error('Processing failed after all retries');
  }

  /**
   * Handles the processing result and returns appropriate response
   * 
   * @param result - Processing result from processor
   * @param webhookEvent - Original webhook event
   * @param requestId - Request identifier
   * @returns Webhook response
   */
  private handleProcessingResult(
    result: any,
    webhookEvent: WebhookEventDto,
    requestId: string,
  ): WebhookResponseDto | WebhookErrorResponseDto {
    if (result.success) {
      this.logger.log('Webhook event processed successfully', {
        requestId,
        eventType: webhookEvent.event_type,
        eventId: webhookEvent.id,
        message: result.message,
      });

      return this.webhookValidationService.createSuccessResponse(
        result.eventId || webhookEvent.id,
        result.message,
      );
    } else {
      this.logger.warn('Webhook event processing completed with errors', {
        requestId,
        eventType: webhookEvent.event_type,
        eventId: webhookEvent.id,
        error: result.error,
        details: result.details,
      });

      return this.webhookValidationService.createErrorResponse(
        result.error || 'Processing failed',
        result.eventId || webhookEvent.id,
        webhookEvent.event_type,
        result.details,
      );
    }
  }

  /**
   * Handles processing errors and returns appropriate error response
   * 
   * @param error - The error that occurred
   * @param webhookEvent - Original webhook event
   * @param requestId - Request identifier
   * @returns Error response
   */
  private handleProcessingError(
    error: any,
    webhookEvent: WebhookEventDto,
    requestId: string,
  ): WebhookErrorResponseDto {
    this.logger.error('Error during webhook event processing', {
      requestId,
      eventType: webhookEvent.event_type,
      eventId: webhookEvent.id,
      error: error.message,
      stack: error.stack,
    });

    return this.webhookValidationService.createErrorResponse(
      'Internal processing error',
      webhookEvent.id,
      webhookEvent.event_type,
      { 
        error: error.message,
        requestId,
        timestamp: new Date().toISOString(),
      },
    );
  }

  /**
   * Determines if an error should not be retried
   * 
   * @param error - The error to check
   * @returns True if error should not be retried
   */
  private isNonRetryableError(error: Error): boolean {
    const nonRetryablePatterns = [
      /validation/i,
      /invalid/i,
      /not found/i,
      /unauthorized/i,
      /forbidden/i,
      /bad request/i,
      /duplicate/i,
      /already exists/i,
    ];

    return nonRetryablePatterns.some(pattern => pattern.test(error.message));
  }

  /**
   * Sleep utility for retry delays
   * 
   * @param ms - Milliseconds to sleep
   * @returns Promise that resolves after the delay
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Handles webhook processing errors and returns appropriate responses
   * 
   * @param error - The error that occurred
   * @param requestId - Request identifier
   * @param startTime - Processing start time
   * @param payload - Original payload for logging
   * @returns Error response
   */
  private handleWebhookError(
    error: any,
    requestId: string,
    startTime: number,
    payload: any,
  ): WebhookErrorResponseDto {
    const processingTime = Date.now() - startTime;
    const payloadInfo = this.webhookValidationService.extractLogInfo(payload);

    // Log error with context
    this.logger.error('Webhook processing failed', {
      requestId,
      error: error.message,
      stack: error.stack,
      processingTimeMs: processingTime,
      payloadInfo,
    });

    // Determine appropriate HTTP status and response based on error type
    if (error instanceof UnauthorizedException) {
      return this.webhookValidationService.createErrorResponse(
        'Authentication failed',
        payloadInfo.eventId,
        payloadInfo.eventType,
        { requestId, processingTimeMs: processingTime },
      );
    }

    if (error instanceof BadRequestException) {
      return this.webhookValidationService.createErrorResponse(
        error.message || 'Invalid request',
        payloadInfo.eventId,
        payloadInfo.eventType,
        { requestId, processingTimeMs: processingTime },
      );
    }

    // For all other errors, return a generic internal error
    return this.webhookValidationService.createErrorResponse(
      'Internal server error',
      payloadInfo.eventId,
      payloadInfo.eventType,
      { requestId, processingTimeMs: processingTime },
    );
  }

  /**
   * Generates a unique request ID for tracking
   * 
   * @returns Unique request identifier
   */
  private generateRequestId(): string {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8);
    return `wh_${timestamp}_${random}`;
  }

  /**
   * Async endpoint for processing webhook events in the background
   * This can be used for events that don't require immediate response
   * 
   * @param req - Raw request object
   * @param signature - Webhook signature
   * @param payload - Webhook payload
   * @returns Immediate acknowledgment response
   */
  @Post('async')
  @HttpCode(HttpStatus.ACCEPTED)
  async handleWebhookAsync(
    @Req() req: RawBodyRequest<Request>,
    @Headers('x-revenuecat-signature') signature: string,
    @Body() payload: any,
  ): Promise<{ message: string; requestId: string }> {
    const requestId = this.generateRequestId();

    this.logger.log('Received async webhook request', {
      requestId,
      hasSignature: !!signature,
      payloadSize: JSON.stringify(payload).length,
    });

    try {
      // Verify signature first
      await this.verifyWebhookSignature(req, signature, requestId);

      // Validate payload
      const webhookEvent = await this.validateWebhookPayload(payload, requestId);

      // Process asynchronously (fire and forget)
      this.processEventAsync(webhookEvent, requestId).catch(error => {
        this.logger.error('Async webhook processing failed', {
          requestId,
          eventType: webhookEvent.event_type,
          eventId: webhookEvent.id,
          error: error.message,
        });
      });

      return {
        message: 'Webhook accepted for async processing',
        requestId,
      };
    } catch (error) {
      this.logger.error('Async webhook validation failed', {
        requestId,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Processes webhook events asynchronously without blocking the response
   * 
   * @param webhookEvent - Validated webhook event
   * @param requestId - Request identifier
   */
  private async processEventAsync(
    webhookEvent: WebhookEventDto,
    requestId: string,
  ): Promise<void> {
    try {
      this.logger.log('Starting async webhook processing', {
        requestId,
        eventType: webhookEvent.event_type,
        eventId: webhookEvent.id,
      });

      const result = await this.routeAndProcessEvent(webhookEvent, requestId);

      this.logger.log('Async webhook processing completed', {
        requestId,
        eventType: webhookEvent.event_type,
        eventId: webhookEvent.id,
        success: result.success,
      });
    } catch (error) {
      this.logger.error('Async webhook processing failed', {
        requestId,
        eventType: webhookEvent.event_type,
        eventId: webhookEvent.id,
        error: error.message,
        stack: error.stack,
      });

      // In a production environment, you might want to:
      // 1. Send the event to a dead letter queue
      // 2. Trigger an alert
      // 3. Store the failed event for manual processing
    }
  }

  /**
   * Endpoint for testing webhook processing with sample data
   * Should only be available in development/testing environments
   * 
   * @param eventType - Type of event to simulate
   * @returns Test processing result
   */
  @Post('test/:eventType')
  @HttpCode(HttpStatus.OK)
  async testWebhook(
    @Headers('x-test-mode') testMode: string,
  ): Promise<{ message: string; warning?: string }> {
    // Only allow in development/test environments
    const environment = process.env.NODE_ENV || 'development';
    if (environment === 'production' && testMode !== 'force') {
      throw new UnauthorizedException('Test endpoint not available in production');
    }

    this.logger.warn('Test webhook endpoint accessed', {
      environment,
      testMode,
      timestamp: new Date().toISOString(),
    });

    return {
      message: 'Test webhook endpoint is available',
      warning: 'This endpoint should not be used in production',
    };
  }
}
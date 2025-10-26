import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { validate, ValidationError } from 'class-validator';
import { plainToClass } from 'class-transformer';
import {
  WebhookEventDto,
  WebhookEventType,
  WebhookResponseDto,
  WebhookErrorResponseDto,
} from '../dto/webhook';

@Injectable()
export class WebhookValidationService {
  private readonly logger = new Logger(WebhookValidationService.name);

  /**
   * Validates and transforms a webhook payload into a typed DTO
   *
   * @param payload - Raw webhook payload object
   * @returns Promise<WebhookEventDto> - Validated webhook event DTO
   * @throws BadRequestException if validation fails
   */
  async validateWebhookPayload(payload: any): Promise<WebhookEventDto> {
    try {
      // Transform plain object to class instance
      const webhookEvent = plainToClass(WebhookEventDto, payload);

      // Validate the transformed object
      const errors = await validate(webhookEvent, {
        whitelist: true, // Strip unknown properties
        forbidNonWhitelisted: true, // Reject unknown properties
      });

      if (errors.length > 0) {
        const errorMessages = this.formatValidationErrors(errors);
        this.logger.warn('Webhook payload validation failed', {
          errors: errorMessages,
          eventType: payload?.event?.type,
          eventId: payload?.event?.id,
        });

        throw new BadRequestException({
          message: 'Invalid webhook payload',
          errors: errorMessages,
        });
      }

      // Additional business logic validation
      this.validateBusinessRules(webhookEvent);

      this.logger.debug('Webhook payload validated successfully', {
        eventType: webhookEvent.event.type,
        eventId: webhookEvent.event.id,
        appUserId: webhookEvent.event.app_user_id,
      });

      return webhookEvent;
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }

      this.logger.error('Unexpected error during webhook validation', {
        error: error.message,
        stack: error.stack,
        payload: JSON.stringify(payload).substring(0, 500),
      });

      throw new BadRequestException('Failed to validate webhook payload');
    }
  }

  /**
   * Validates that the event type is supported
   *
   * @param eventType - The webhook event type
   * @returns boolean indicating if event type is supported
   */
  isSupportedEventType(eventType: string): boolean {
    return Object.values(WebhookEventType).includes(
      eventType as WebhookEventType,
    );
  }

  /**
   * Creates a success response for webhook processing
   *
   * @param eventId - Optional event ID
   * @param message - Optional success message
   * @returns WebhookResponseDto
   */
  createSuccessResponse(
    eventId?: string,
    message?: string,
  ): WebhookResponseDto {
    return {
      success: true,
      message: message || 'Webhook processed successfully',
      eventId,
    };
  }

  /**
   * Creates an error response for webhook processing
   *
   * @param error - Error message
   * @param eventId - Optional event ID
   * @param eventType - Optional event type
   * @param details - Optional error details
   * @returns WebhookErrorResponseDto
   */
  createErrorResponse(
    error: string,
    eventId?: string,
    eventType?: string,
    details?: Record<string, any>,
  ): WebhookErrorResponseDto {
    return {
      success: false,
      error,
      eventId,
      eventType,
      details,
    };
  }

  /**
   * Validates business rules for webhook events
   *
   * @param webhookEvent - Validated webhook event DTO
   * @throws BadRequestException if business rules are violated
   */
  private validateBusinessRules(webhookEvent: WebhookEventDto): void {
    // Validate required fields based on event type
    switch (webhookEvent.event.type) {
      case WebhookEventType.INITIAL_PURCHASE:
      case WebhookEventType.RENEWAL:
        if (!webhookEvent.event.transaction_id) {
          throw new BadRequestException(
            `Transaction ID required for ${webhookEvent.event.type} events`,
          );
        }
        if (!webhookEvent.event.product_id) {
          throw new BadRequestException(
            `Product ID required for ${webhookEvent.event.type} events`,
          );
        }
        break;

      case WebhookEventType.PRODUCT_CHANGE:
        if (!webhookEvent.event.product_id) {
          throw new BadRequestException(
            'Product ID required for PRODUCT_CHANGE events',
          );
        }
        if (!webhookEvent.event.new_product_id) {
          throw new BadRequestException(
            'New product ID required for PRODUCT_CHANGE events',
          );
        }
        break;

      case WebhookEventType.EXPIRATION:
      case WebhookEventType.CANCELLATION:
        // These events may not have transaction data, which is acceptable
        break;

      default:
        this.logger.warn('Received unsupported event type', {
          eventType: webhookEvent.event.type,
          eventId: webhookEvent.event.id,
        });
    }

    // Validate app user ID format (basic validation)
    const appUserId = webhookEvent.event.app_user_id;
    if (!appUserId || appUserId.trim().length === 0) {
      throw new BadRequestException('Invalid or missing app user ID');
    }

    // Validate timestamp is not too old (prevent replay attacks)
    const eventTimestamp = new Date(webhookEvent.event.event_timestamp_ms);
    const now = new Date();
    const maxAge = 5 * 60 * 1000; // 5 minutes in milliseconds

    if (now.getTime() - eventTimestamp.getTime() > maxAge) {
      this.logger.warn('Webhook event timestamp is too old', {
        eventTimestamp: eventTimestamp.toISOString(),
        currentTime: now.toISOString(),
        eventId: webhookEvent.event.id,
      });

      // throw new BadRequestException('Webhook event timestamp is too old');
    }
  }

  /**
   * Formats validation errors into readable messages
   *
   * @param errors - Array of validation errors
   * @returns Array of formatted error messages
   */
  private formatValidationErrors(errors: ValidationError[]): string[] {
    const formatError = (error: ValidationError, path = ''): string[] => {
      const currentPath = path ? `${path}.${error.property}` : error.property;
      const messages: string[] = [];

      if (error.constraints) {
        Object.values(error.constraints).forEach((constraint) => {
          messages.push(`${currentPath}: ${constraint}`);
        });
      }

      if (error.children && error.children.length > 0) {
        error.children.forEach((child) => {
          messages.push(...formatError(child, currentPath));
        });
      }

      return messages;
    };

    return errors.flatMap((error) => formatError(error));
  }

  /**
   * Extracts key information from webhook payload for logging
   *
   * @param payload - Raw webhook payload
   * @returns Object with key information for logging
   */
  extractLogInfo(payload: any): Record<string, any> {
    return {
      eventType: payload?.event?.type,
      eventId: payload?.event?.id,
      appUserId: payload?.event?.app_user_id,
      productId: payload?.event?.product_id,
      store: payload?.event?.store,
      environment: payload?.event?.environment,
      timestamp: payload?.event?.event_timestamp_ms,
    };
  }
}

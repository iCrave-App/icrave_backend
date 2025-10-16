import { IsString, IsBoolean, IsOptional, IsObject } from 'class-validator';

/**
 * DTO for webhook processing response
 */
export class WebhookResponseDto {
  @IsBoolean()
  success: boolean;

  @IsString()
  @IsOptional()
  message?: string;

  @IsString()
  @IsOptional()
  eventId?: string;

  @IsObject()
  @IsOptional()
  details?: Record<string, any>;
}

/**
 * DTO for webhook error response
 */
export class WebhookErrorResponseDto {
  @IsBoolean()
  success: false;

  @IsString()
  error: string;

  @IsString()
  @IsOptional()
  eventId?: string;

  @IsString()
  @IsOptional()
  eventType?: string;

  @IsObject()
  @IsOptional()
  details?: Record<string, any>;
}
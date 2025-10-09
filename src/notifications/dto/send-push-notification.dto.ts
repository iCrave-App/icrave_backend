import { IsString, IsOptional, IsArray, IsObject } from 'class-validator';

export class SendPushNotificationDto {
  @IsString()
  title: string;

  @IsString()
  message: string;

  @IsOptional()
  @IsString()
  userId?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  userIds?: string[];

  @IsOptional()
  @IsString()
  notificationType?: string;

  @IsOptional()
  @IsObject()
  data?: Record<string, any>;
}

export class BulkPushNotificationDto {
  @IsString()
  title: string;

  @IsString()
  message: string;

  @IsArray()
  @IsString({ each: true })
  userIds: string[];

  @IsOptional()
  @IsString()
  notificationType?: string;

  @IsOptional()
  @IsObject()
  data?: Record<string, any>;
}
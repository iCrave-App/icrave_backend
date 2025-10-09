import { IsString, IsOptional, IsObject, IsMongoId } from 'class-validator';

export class SendNotificationDto {
  @IsMongoId()
  userId: string;

  @IsString()
  notificationType: string;

  @IsString()
  title: string;

  @IsString()
  message: string;

  @IsOptional()
  @IsObject()
  data?: object;
}
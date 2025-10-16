import { IsString, IsOptional, IsBoolean, IsEnum, IsObject, IsNumber, IsDateString, Min } from 'class-validator';
import { Transform } from 'class-transformer';

export class CreatePlanFeatureDto {
  @IsString()
  subscriptionPlanId: string;

  @IsString()
  featureId: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean = true;

  @IsOptional()
  @IsObject()
  configuration?: Record<string, any>;

  @IsOptional()
  @IsNumber()
  @Min(0)
  limit?: number;

  @IsOptional()
  @IsEnum(['unlimited', 'limited', 'disabled'])
  accessType?: string = 'unlimited';

  @IsOptional()
  @IsNumber()
  @Min(0)
  priority?: number = 0;

  @IsOptional()
  @IsDateString()
  validFrom?: string;

  @IsOptional()
  @IsDateString()
  validUntil?: string;
}
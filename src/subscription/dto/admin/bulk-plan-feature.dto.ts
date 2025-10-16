import { IsString, IsArray, ValidateNested, IsOptional, IsBoolean } from 'class-validator';
import { Type } from 'class-transformer';
import { CreatePlanFeatureDto } from './create-plan-feature.dto';

export class BulkPlanFeatureDto {
  @IsString()
  subscriptionPlanId: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BulkFeatureAssociationDto)
  features: BulkFeatureAssociationDto[];

  @IsOptional()
  @IsBoolean()
  replaceExisting?: boolean = false;
}

export class BulkFeatureAssociationDto {
  @IsString()
  featureId: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean = true;

  @IsOptional()
  configuration?: Record<string, any>;

  @IsOptional()
  limit?: number;

  @IsOptional()
  accessType?: string = 'unlimited';

  @IsOptional()
  priority?: number = 0;

  @IsOptional()
  validFrom?: string;

  @IsOptional()
  validUntil?: string;
}
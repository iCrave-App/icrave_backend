import { PartialType } from '@nestjs/mapped-types';
import { CreateCategoryFeatureDto } from './create-category-feature.dto';
import { IsOptional, IsString } from 'class-validator';

export class UpdateCategoryFeatureDto extends PartialType(CreateCategoryFeatureDto) {
  @IsOptional()
  @IsString()
  categoryId?: string;

  @IsOptional()
  @IsString()
  featureId?: string;
}
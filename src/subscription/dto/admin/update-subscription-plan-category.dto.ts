import { PartialType } from '@nestjs/mapped-types';
import { CreateSubscriptionPlanCategoryDto } from './create-subscription-plan-category.dto';

export class UpdateSubscriptionPlanCategoryDto extends PartialType(CreateSubscriptionPlanCategoryDto) {}
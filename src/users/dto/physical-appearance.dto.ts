import { IsEnum, IsOptional, IsString } from "class-validator";
import { Gender, PhysicalAppearanceCategory } from "../enums";

export class GetPhysicalAppearanceDto {
  @IsOptional()
  @IsString()
  @IsEnum(PhysicalAppearanceCategory)
  category?: string;

  @IsOptional()
  @IsString()
  @IsEnum(Gender)
  gender?: string;
}
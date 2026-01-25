import { Transform } from "class-transformer";
import { IsEnum, IsNumber, IsOptional, Max, Min } from "class-validator";
import { IFilterDto } from "src/common/dto";
import { MatchType } from "../enums";

export class FindMatchesDto extends IFilterDto {
  @IsOptional()
  @IsNumber()
  @Transform(({ value }) => parseFloat(value), { toClassOnly: true })
  // @Max(200)
  maxDistance: number;

  @IsOptional()
  @IsNumber()
  @Transform(({ value }) => parseFloat(value), { toClassOnly: true })
  @Min(18)
  minAge: number;

  @IsOptional()
  @Transform(({ value }) => parseFloat(value), { toClassOnly: true })
  @IsNumber()
  @Min(18)
  maxAge: number;

  @IsOptional()
  @IsEnum(MatchType)
  matchType?: string;
}
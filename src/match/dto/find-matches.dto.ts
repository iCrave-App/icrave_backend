import { Transform } from "class-transformer";
import { IsNumber, IsNumberString, IsOptional, Max, Min } from "class-validator";
import { IFilterDto } from "src/common/dto";

export class FindMatchesDto extends IFilterDto {
  @IsOptional()
  @IsNumber()
  @Transform(({ value }) => parseFloat(value), { toClassOnly: true })
  @Max(200)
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
}
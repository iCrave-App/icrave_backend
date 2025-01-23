import { IsNumber, IsOptional, Max, Min } from "class-validator";
import { IFilterDto } from "src/common/dto";

export class FindMatchesDto extends IFilterDto {
  @IsOptional()
  @IsNumber()
  @Max(200)
  maxDistance: number;

  @IsOptional()
  @IsNumber()
  @Min(18)
  minAge: number;

  @IsOptional()
  @IsNumber()
  @Min(18)
  maxAge: number;
}
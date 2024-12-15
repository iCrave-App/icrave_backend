import {
  IsBooleanString,
  IsDateString,
  IsNumberString,
  IsOptional,
  IsString,
} from 'class-validator';

export class IFilterDto {
  @IsNumberString()
  @IsOptional()
  page?: string;

  @IsNumberString()
  @IsOptional()
  limit?: string;

  @IsBooleanString()
  @IsOptional()
  count?: string;

  @IsString()
  @IsOptional()
  searchTerm?: string;

  @IsDateString()
  @IsOptional()
  startDate?: Date;

  @IsDateString()
  @IsOptional()
  endDate?: Date;
}

export interface IFilterResponse {
  skip: number;
  limit: number;
  page: number;
}


export interface IPaginationResponse {
  page: number;
  perPage: number;
}

import { IsOptional, IsDateString } from 'class-validator';

export class GetStatsDto {
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;
}

export class GetUsersDto {
  @IsOptional()
  page?: number = 1;

  @IsOptional()
  limit?: number = 10;

  @IsOptional()
  search?: string;

  @IsOptional()
  status?: string;
}

export class BanUserDto {
  userId: string;
  reason?: string;
}
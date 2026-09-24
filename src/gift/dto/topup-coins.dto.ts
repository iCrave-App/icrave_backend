import { IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class TopUpCoinsDto {
  @IsNotEmpty()
  @IsString()
  packageId: string;

  @IsNotEmpty()
  @IsNumber()
  @Min(10)
  coins: number;

  @IsOptional()
  @IsString()
  paymentReference?: string;
}

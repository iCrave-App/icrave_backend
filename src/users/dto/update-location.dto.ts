import { IsNotEmpty, IsNumber } from "class-validator";

export class UpdateLocationDto {
  @IsNumber()
  @IsNotEmpty()
  longitude: string;

  @IsNumber()
  @IsNotEmpty()
  latitude: string;
} 
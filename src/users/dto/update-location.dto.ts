import { IsNotEmpty, IsNumberString, IsString } from "class-validator";

export class UpdateLocationDto {
  @IsNumberString()
  @IsNotEmpty()
  longitude: string;

  @IsNumberString()
  @IsNotEmpty()
  latitude: string;

  @IsString()
  @IsNotEmpty()
  address: string;
} 
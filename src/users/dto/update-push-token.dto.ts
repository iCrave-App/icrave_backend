import { IsOptional, IsString } from "class-validator";

export class UpdatePushTokenDto {
  @IsString()
  @IsOptional()
  pushToken: string;
} 
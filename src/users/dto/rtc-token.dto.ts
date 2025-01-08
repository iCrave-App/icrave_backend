import { IsNotEmpty, IsOptional, IsString } from "class-validator";

export class RTCTokenDto {
  @IsString()
  @IsNotEmpty()
  receiverId: string;
} 
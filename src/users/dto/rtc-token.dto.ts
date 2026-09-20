import { IsOptional, IsString } from "class-validator";

export class RTCTokenDto {
  @IsString()
  @IsOptional()
  receiverId?: string;

  @IsString()
  @IsOptional()
  channelName?: string;
} 
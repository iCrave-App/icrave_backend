import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class SendGiftDto {
  @IsNotEmpty()
  @IsString()
  receiverId: string;

  @IsNotEmpty()
  @IsString()
  giftId: string;

  @IsOptional()
  @IsString()
  roomId?: string;

  @IsOptional()
  @IsString()
  message?: string;
}

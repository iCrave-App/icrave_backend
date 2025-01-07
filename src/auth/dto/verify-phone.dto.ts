import { IsString, IsNotEmpty } from 'class-validator';

export class VerifyPhoneDto {
  @IsString()
  @IsNotEmpty()
  otp: string;

  @IsNotEmpty()
  @IsString()
  verificationKey: string;
}

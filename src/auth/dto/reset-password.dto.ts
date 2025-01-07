import { IsNotEmpty, IsString, IsStrongPassword } from 'class-validator';

export class ResetPasswordDto {
  @IsString()
  @IsNotEmpty()
  otp: string;

  @IsNotEmpty()
  @IsString()
  verificationKey: string;

  @IsNotEmpty()
  @IsStrongPassword()
  password: string;
}

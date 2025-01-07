import {
  IsNotEmpty,
  IsString,
} from 'class-validator';

export class LoginPhoneDto {
  @IsString()
  @IsNotEmpty()
  countryCode: string;

  @IsString()
  @IsNotEmpty()
  phoneNumber: string;
}

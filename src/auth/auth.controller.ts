import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { AccessTokenGuard } from 'src/common/guards/accessToken.guard';
import { RefreshTokenGuard } from 'src/common/guards/refreshToken.guard';
import { RateLimit, RateLimitGuard } from 'src/common/guards/rate-limit.guard';
import { SuccessResponse } from 'src/common/helpers/SuccessResponse';
import { AuthService } from './auth.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { UserDocument } from 'src/users/schemas/user.schema';
import { GoogleAuthDto } from './dto/google-auth.dto';
import { AppleAuthDto } from './dto/apple-auth.dto';
import {
  LoginPhoneDto,
  LoginUserDto,
  RegisterUserDto,
  ResendVerificationEmailDto,
  ResetPasswordDto,
  VerifyEmailDto,
  VerifyPhoneDto,
} from './dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AccountType } from 'src/users/enums';

@Controller('auth')
@UseGuards(RateLimitGuard)
export class AuthController {
  constructor(private authService: AuthService) {}

  @HttpCode(201)
  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.ADMIN)
  @RateLimit({ limit: 10, ttlSeconds: 900, keyPrefix: 'auth_register' })
  @Post('register')
  async register(@Body() createUserDto: RegisterUserDto) {
    const response = await this.authService.register(createUserDto);
    return new SuccessResponse(
      'Registration Successful, Check your email for Verification Code',
      response,
    );
  }

  @HttpCode(200)
  @RateLimit({ limit: 10, ttlSeconds: 900, keyPrefix: 'auth_email_login' })
  @Post('email/login')
  async login(@Body() data: LoginUserDto) {
    const response = await this.authService.login(data);
    return new SuccessResponse('Login Successful', response);
  }

  // Strict OTP rate limit (max 3 requests per IP + phone per 15 mins) to prevent Twilio SMS pumping
  @HttpCode(200)
  @RateLimit({ limit: 3, ttlSeconds: 900, keyPrefix: 'auth_phone_otp' })
  @Post('phone/login')
  async phoneLogin(@Body() data: LoginPhoneDto) {
    const response = await this.authService.signInWithPhone(data);
    return new SuccessResponse('OTP Sent Successfully', response);
  }

  @HttpCode(200)
  @RateLimit({ limit: 8, ttlSeconds: 900, keyPrefix: 'auth_phone_verify' })
  @Post('phone/verify')
  async verifyPhone(@Body() data: VerifyPhoneDto) {
    const response = await this.authService.verifyPhoneNumber(data);
    return new SuccessResponse('Phone Number Verified Successfully', response);
  }

  @HttpCode(200)
  @RateLimit({ limit: 15, ttlSeconds: 900, keyPrefix: 'auth_google' })
  @Post('google')
  async googleAuth(@Body() data: GoogleAuthDto) {
    const response = await this.authService.authenticateWithGoogle(data);
    return new SuccessResponse('Google Auth Successful', response);
  }

  @HttpCode(200)
  @RateLimit({ limit: 15, ttlSeconds: 900, keyPrefix: 'auth_apple' })
  @Post('apple')
  async appleAuth(@Body() data: AppleAuthDto) {
    const response = await this.authService.authenticateWithApple(data);
    return new SuccessResponse('Apple Auth Successful', response);
  }

  @HttpCode(204)
  @UseGuards(AccessTokenGuard)
  @Post('logout')
  async logout(@CurrentUser() user: UserDocument) {
    await this.authService.logout(user._id.toString());
    return new SuccessResponse('Log out Successful');
  }

  @UseGuards(RefreshTokenGuard)
  @Get('refresh')
  async refreshTokens(@Req() req: Request | any) {
    const userId = req.user['sub'];
    const refreshToken = req.user['refreshToken'];
    const response = await this.authService.refreshTokens(userId, refreshToken);
    return new SuccessResponse('Token Refreshed Successfully', response);
  }

  @HttpCode(200)
  @RateLimit({ limit: 8, ttlSeconds: 900, keyPrefix: 'auth_verify_email' })
  @Post('verify-email')
  async verifyEmail(@Body() data: VerifyEmailDto) {
    await this.authService.verifyEmail(data);
    return new SuccessResponse('Email Verification Successful', null);
  }

  @HttpCode(200)
  @RateLimit({ limit: 3, ttlSeconds: 900, keyPrefix: 'auth_resend_email' })
  @Post('resend-verification-email')
  async resendVerificationEmail(@Body() data: ResendVerificationEmailDto) {
    const response = await this.authService.resendVerificationEmail(data);
    return new SuccessResponse('Email Verification Resent', response);
  }

  @HttpCode(200)
  @RateLimit({ limit: 3, ttlSeconds: 900, keyPrefix: 'auth_forgot_password' })
  @Post('forgot-password')
  async forgotPassword(@Body() data: ForgotPasswordDto) {
    const response = await this.authService.forgotPassword(data);
    return new SuccessResponse(
      'Forgot Password Email Sent Successful',
      response,
    );
  }

  @HttpCode(200)
  @RateLimit({ limit: 5, ttlSeconds: 900, keyPrefix: 'auth_reset_password' })
  @Post('reset-password')
  async resetPassword(@Body() data: ResetPasswordDto) {
    const response = await this.authService.resetPassword(data);
    return new SuccessResponse('Password Reset Successfully', response);
  }
}

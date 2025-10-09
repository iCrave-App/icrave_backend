import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiBody } from '@nestjs/swagger';
import { Request } from 'express';
import { AccessTokenGuard } from 'src/common/guards/accessToken.guard';
import { RefreshTokenGuard } from 'src/common/guards/refreshToken.guard';
import { SuccessResponse } from 'src/common/helpers/SuccessResponse';
import { AuthService } from './auth.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { UserDocument } from 'src/users/schemas/user.schema';
import { GoogleAuthDto } from './dto/google-auth.dto';
import { LoginPhoneDto, LoginUserDto, RegisterUserDto, ResendVerificationEmailDto, ResetPasswordDto, VerifyEmailDto, VerifyPhoneDto } from './dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AccountType } from 'src/users/enums';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @HttpCode(201)
  @UseGuards(AccessTokenGuard)
  @Roles(AccountType.ADMIN)
  @Post('register')
  @ApiOperation({ summary: 'Register new user (Admin only)' })
  @ApiResponse({ status: 201, description: 'User registered successfully' })
  @ApiBearerAuth('JWT-auth')
  async register(@Body() createUserDto: RegisterUserDto) {
    const response = await this.authService.register(createUserDto);
    return new SuccessResponse(
      'Registration Successful, Check your email for Verification Code',
      response,
    );
  }

  @HttpCode(200)
  @Post('email/login')
  @ApiOperation({ summary: 'Login with email' })
  @ApiResponse({ status: 200, description: 'Login successful' })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  async login(@Body() data: LoginUserDto) {
    const response = await this.authService.login(data);
    return new SuccessResponse('Login Successful', response);
  }

  @HttpCode(200)
  @Post('phone/login')
  @ApiOperation({ summary: 'Login with phone number' })
  @ApiResponse({ status: 200, description: 'OTP sent successfully' })
  async phoneLogin(@Body() data: LoginPhoneDto) {
    const response = await this.authService.signInWithPhone(data);
    return new SuccessResponse('OTP Sent Successfully', response);
  }

  @HttpCode(200)
  @Post('phone/verify')
  @ApiOperation({ summary: 'Verify phone number with OTP' })
  @ApiResponse({ status: 200, description: 'Phone verified successfully' })
  async verifyPhone(@Body() data: VerifyPhoneDto) {
    const response = await this.authService.verifyPhoneNumber(data);
    return new SuccessResponse('Phone Number Verified Successfully', response);
  }

  @HttpCode(200)
  @Post('google')
  @ApiOperation({ summary: 'Authenticate with Google' })
  @ApiResponse({ status: 200, description: 'Google authentication successful' })
  async googleAuth(@Body() data: GoogleAuthDto) {
    const response = await this.authService.authenticateWithGoogle(data);
    return new SuccessResponse('Google Auth Successful', response);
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
  @ApiOperation({ summary: 'Refresh access token' })
  @ApiResponse({ status: 200, description: 'Token refreshed successfully' })
  @ApiBearerAuth('JWT-auth')
  async refreshTokens(@Req() req: Request | any) {
    const userId = req.user['sub'];
    const refreshToken = req.user['refreshToken'];
    const response = await this.authService.refreshTokens(userId, refreshToken);
    return new SuccessResponse('Token Refreshed Successfully', response);
  }

  @HttpCode(200)
  @Post('verify-email')
  async verifyEmail(@Body() data: VerifyEmailDto) {
    await this.authService.verifyEmail(data);
    return new SuccessResponse('Email Verification Successful', null);
  }

  @HttpCode(200)
  @Post('resend-verification-email')
  async resendVerificationEmail(@Body() data: ResendVerificationEmailDto) {
    const response = await this.authService.resendVerificationEmail(data);
    return new SuccessResponse('Email Verification Resent', response);
  }

  @HttpCode(200)
  @Post('forgot-password')
  async forgotPassword(@Body() data: ForgotPasswordDto) {
    const response = await this.authService.forgotPassword(data);
    return new SuccessResponse(
      'Forgot Password Email Sent Successful',
      response,
    );
  }

  @HttpCode(200)
  @Post('reset-password')
  async resetPassword(@Body() data: ResetPasswordDto) {
    const response = await this.authService.resetPassword(data);
    return new SuccessResponse('Password Reset Successfully', response);
  }
}

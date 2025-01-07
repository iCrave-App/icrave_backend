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
import { SuccessResponse } from 'src/common/helpers/SuccessResponse';
import { AuthService } from './auth.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { UserDocument } from 'src/users/schemas/user.schema';
import { GoogleAuthDto } from './dto/google-auth.dto';
import { LoginPhoneDto, VerifyPhoneDto } from './dto';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @HttpCode(200)
  @Post('phone/login')
  async login(@Body() data: LoginPhoneDto) {
    const response = await this.authService.signInWithPhone(data);
    return new SuccessResponse('OTP Sent Successfully', response);
  }

  @HttpCode(200)
  @Post('phone/verify')
  async verifyPhone(@Body() data: VerifyPhoneDto) {
    const response = await this.authService.verifyPhoneNumber(data);
    return new SuccessResponse('Phone Number Verified Successfully', response);
  }

  @HttpCode(200)
  @Post('google')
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
  async refreshTokens(@Req() req: Request | any) {
    const userId = req.user['sub'];
    const refreshToken = req.user['refreshToken'];
    const response = await this.authService.refreshTokens(userId, refreshToken);
    return new SuccessResponse('Token Refreshed Successfully', response);
  }
}

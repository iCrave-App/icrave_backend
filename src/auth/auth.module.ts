import { Module } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { UsersModule } from 'src/users/users.module';
import { JwtModule } from '@nestjs/jwt';
import { AccessTokenStrategy } from './strategies/accessToken.strategy';
import { RefreshTokenStrategy } from './strategies/refreshToken.strategy';
import { NotificationsModule } from 'src/notifications/notifications.module';
import { GoogleOAuthProvider } from './providers/google-oauth';
import { UserVerifiedListener } from './listeners/user.verified.listener';
import { UserSignedInEventListener } from './listeners/user-created.listener';
import { CommonModule } from 'src/common/common.module';

@Module({
  imports: [JwtModule.register({}), UsersModule, NotificationsModule, CommonModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    AccessTokenStrategy,
    RefreshTokenStrategy,
    UserSignedInEventListener,
    UserVerifiedListener,
    GoogleOAuthProvider,
  ],
  exports: [AuthService],
})
export class AuthModule {}

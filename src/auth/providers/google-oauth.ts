import { OAuth2Client } from 'google-auth-library';
import { ConfigService } from '@nestjs/config';

export const GoogleOAuthProvider = {
  provide: OAuth2Client,
  useFactory: (configService: ConfigService) => {
    const clientId = configService.get('GOOGLE_OAUTH_CLIENT_ID');
    const clientSecret = configService.get('GOOGLE_OAUTH_CLIENT_SECRET');

    return new OAuth2Client(clientId, clientSecret);
  },
  inject: [ConfigService],
};
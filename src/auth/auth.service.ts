import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import * as crypto from 'crypto';
import * as otpGenerator from 'otp-generator';
import axios from 'axios';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { UserDocument } from 'src/users/schemas/user.schema';
import { AccessTokenStrategy } from './strategies/accessToken.strategy';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import { GoogleAuthDto } from './dto/google-auth.dto';
import { AppleAuthDto } from './dto/apple-auth.dto';
import { OAuth2Client } from 'google-auth-library';
import { IUserVerifiedEvent } from './events/user-verified.event';
import * as moment from 'moment';
import { LoginPhoneDto, LoginUserDto, RegisterUserDto, ResendVerificationEmailDto, ResetPasswordDto, VerifyEmailDto, VerifyPhoneDto } from './dto';
import { UsersService } from 'src/users/services/users.service';
import { USER_CREATED_EVENT, USER_PHONE_SIGNIN_EVENT, USER_PHONE_VERIFIED_EVENT, USER_VERIFIED_EVENT } from 'src/common/constants';
import { IPhoneVerificationPayload, IUserPhoneVerifiedEvent } from './interfaces/phone-verification-payload';
import { IEmailVerificationPayload } from './interfaces/email-verification-payload';
import { IUserCreatedEvent } from './interfaces/user-created-event.interface';
import { NotFoundError } from 'rxjs';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { IResetPassword } from './interfaces/reset-password.interface';
import { AccountType } from 'src/users/enums';
import { EmailService } from 'src/notifications/email.service';
import { TwilioService } from 'src/notifications/twilio.service';

@Injectable()
export class AuthService {
  protected readonly logger = new Logger(AuthService.name);
  private appleJwksCache: { keys: any[]; fetchedAt: number } | null = null;

  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private configService: ConfigService,
    private readonly client: OAuth2Client,
    private readonly jwtStrategy: AccessTokenStrategy,
    private eventEmitter: EventEmitter2,
    private readonly emailService: EmailService,
    private readonly twilioService: TwilioService,
  ) {
  }

  async signInWithPhone(LoginPhoneDto: LoginPhoneDto) {  
    const { countryCode, phoneNumber } = LoginPhoneDto;
    const { token, payload } = await this.getVerificationCode(countryCode, phoneNumber);

    const event: IPhoneVerificationPayload = {
      verificationCode: payload.verificationCode,
      phoneNumber: countryCode + phoneNumber,
      countryCode,
      partPhoneNumber: phoneNumber
    };
    this.eventEmitter.emit(USER_PHONE_SIGNIN_EVENT, event);

    return { verificationKey: token };
  }

  async register(createUserDto: RegisterUserDto) {
    // Check if user exists
    const userExists = await this.usersService.findByEmail(createUserDto.email);
    if (userExists) {
      throw new BadRequestException('User already exists');
    }

    // Hash password
    const hash = await this.hashData(createUserDto.password);
    const newUser = await this.usersService.createUser({
      ...createUserDto,
      password: hash,
      // accountType: AccountType.ADMIN
    });

    const { token, payload } = await this.getEmailVerificationCode(newUser);

    const event: IUserCreatedEvent = {
      otp: payload.verificationCode,
      email: newUser.email,
      authType: "email",
      name: newUser.firstName,
      userId: newUser._id.toString()
    };
    this.eventEmitter.emit(USER_CREATED_EVENT, event);

    return { verificationKey: token };
  }

  async login(data: LoginUserDto) {
    const user = await this.usersService.findByEmail(data.email);
    if (!user) throw new BadRequestException('User does not exist');

    if(user.accountType !== AccountType.ADMIN)
      throw new BadRequestException('Only Admin can login with email');

    if (!user.isEmailVerified)
      throw new BadRequestException('Email yet to be verified');

    if(user?.googleId)
      throw new BadRequestException('Kindly login with google');

    const passwordMatches = await argon2.verify(user?.password, data.password);
    if (!passwordMatches)
      throw new BadRequestException('Password is incorrect');

    const tokens = await this.getTokens(user._id.toString(), user.email);
    const _user = await this.updateRefreshToken(user, tokens.refreshToken);
    return { user: _user, tokens };
  }

  async logout(userId: string) {
    this.usersService.update(userId, { refreshToken: null });
  }

  async refreshTokens(userId: string, refreshToken: string) {
    const user = await this.usersService.findByUserId(userId);

    if (!user || !user.refreshToken)
      throw new ForbiddenException('Access Denied');

    const refreshTokenMatches = await argon2.verify(
      user.refreshToken,
      refreshToken,
    );
    if (!refreshTokenMatches) throw new ForbiddenException('Access Denied');

    const tokens = await this.getTokens(userId, user.email);
    await this.updateRefreshToken(user, tokens.refreshToken);
    return tokens;
  }

  private hashData(data: string) {
    return argon2.hash(data);
  }

  async updateRefreshToken(user: UserDocument, refreshToken: string) {
    const hashedRefreshToken = await this.hashData(refreshToken);

    // Single atomic update instead of two sequential writes
    return await this.usersService.update(user._id.toString(), {
      refreshToken: hashedRefreshToken,
      lastLoginAt: moment.utc().toDate(),
    });
  }

  async getTokens(userId: string, email: string) {
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(
        {
          sub: userId,
          email,
        },
        {
          secret: this.configService.get<string>('jwtAccessSecret'),
          expiresIn: '60m',
        },
      ),
      this.jwtService.signAsync(
        {
          sub: userId,
          email,
        },
        {
          secret: this.configService.get<string>('jwtRefreshSecret'),
          expiresIn: '7d',
        },
      ),
    ]);

    return {
      accessToken,
      refreshToken,
    };
  }

  private generateOTP(): string {
    const otp = otpGenerator.generate(6, {
      lowerCaseAlphabets: false,
      upperCaseAlphabets: false,
      specialChars: false,
    });
    return otp;
  }

  private async getVerificationCode(countryCode: string, phoneNumber: string) {
    const payload: IPhoneVerificationPayload = {
      verificationCode: this.generateOTP(),
      phoneNumber: countryCode + phoneNumber,
      countryCode,
      partPhoneNumber: phoneNumber
    };

    const token = this.jwtService.sign(payload, {
      secret: this.configService.get<string>('jwtAccessSecret'),
      expiresIn: `${this.configService.get('otpExpirationMinutes')}m`,
    });

    return { payload, token };
  }

  public async verifyPhoneNumber(data: VerifyPhoneDto) {
    const payload = await this.decodeConfirmationToken(data.verificationKey);
    const env = this.configService.get<string>('environment') || 'development';
    const isProd = env === 'production';

    // Optional static demo reviewer account for Apple/Google Play App Review
    const demoPhone = this.configService.get<string>('security.demoTestPhone');
    const demoOtp = this.configService.get<string>('security.demoTestOtp');
    const isDemoMatch =
      Boolean(demoPhone && demoOtp) &&
      payload.phoneNumber.replace(/\D/g, '') === demoPhone.replace(/\D/g, '') &&
      data.otp === demoOtp;

    if (!isDemoMatch) {
      let isValid = false;

      if (this.twilioService.isVerifyEnabled()) {
        isValid = await this.twilioService.checkVerifyOtp(payload.phoneNumber, data.otp);
      } else {
        isValid = payload.verificationCode === data.otp;
        // Allow '123456' ONLY in non-production environments when Twilio is not configured
        if (!isValid && !isProd && !this.twilioService.isConfigured() && data.otp === '123456') {
          isValid = true;
        }
      }

      if (!isValid) {
        throw new BadRequestException('Invalid Verification Code');
      }
    }

    let user = await this.usersService.findUser({ phoneNumber: payload.phoneNumber });

    if(!user) {
      let userPayload: Partial<UserDocument> = { 
        phoneNumber: payload.phoneNumber, 
        countryCode: payload.countryCode,
        partPhoneNumber: payload.partPhoneNumber,
        isPhoneVerified: true
      };

      user = await this.usersService.createUser(userPayload);

      const event: IUserPhoneVerifiedEvent = {
        userId: user._id.toString()
      };
      this.eventEmitter.emit(USER_PHONE_VERIFIED_EVENT, event);  
    }

    const tokens = await this.getTokens(user._id.toString(), user.email);
    const _user = await this.updateRefreshToken(user, tokens.refreshToken);
    return { user: _user, tokens };
  }

  private async decodeConfirmationToken(token: string) {
    try {
      const payload: IPhoneVerificationPayload = await this.jwtService.verify(
        token,
        {
          secret: this.configService.get('jwtAccessSecret'),
        },
      );

      if (
        typeof payload === 'object' &&
        'phoneNumber' in payload &&
        'verificationCode' in payload
      ) {
        return payload;
      }
      throw new BadRequestException();
    } catch (error) {
      if (error?.name === 'TokenExpiredError') {
        throw new BadRequestException('Token expired');
      }
      throw new BadRequestException('Bad confirmation token');
    }
  }

  async verifyToken(token: string) {
    try {      
      const result: JwtPayload = await this.jwtService.verifyAsync(token, {
        secret: this.configService.get('jwtAccessSecret'),
      });

      if (!result) return false;
      return result;
    } catch (error) {
      return false;
    }
  }

  async getUserFromToken(payload: JwtPayload) {
    try {
      const user = await this.jwtStrategy.validate(payload);      
      if (!user) return null;
      return user;
    } catch (error) {
      throw new BadRequestException(error);
    }
  }

  async getSingleUserDetail(filter: Record<string, string>) {
    try {
      const user = await this.usersService.findUser(filter);
      if (!user) return null;
      return user;
    } catch (error) {
      throw new BadRequestException(error);
    }
  }

  async authenticateWithGoogle(payload: GoogleAuthDto) {
    try {
      const { serverAuthCode } = payload;
  
      // Exchange serverAuthCode for Google access token and ID token
      const { id_token } = await this.getGoogleTokens(serverAuthCode);
    
      // Verify the Google ID token
      const googlePayload = await this.verifyGoogleToken(id_token); 

      const filter = {
        $or: [
          { googleId: googlePayload.sub },
          { email: googlePayload.email },
        ],
      };
      
      let user: UserDocument = await this.usersService.findUser(filter as any);

      if(user && !user?.googleId) {
        await this.usersService.update(user._id.toString(), { googleId: googlePayload.sub })
      }
      
      if(!user) {
        // Create a new user if they don't exist
        let userPayload: Partial<UserDocument> = { 
          googleId: googlePayload.sub, 
          email: googlePayload.email, 
          firstName: googlePayload.given_name,
          lastName: googlePayload.family_name,
        };

    
        user = await this.usersService.createUser(userPayload);

        const event: IUserVerifiedEvent = {
          email: user.email,
          name: user.firstName,
          userId: user._id.toString()
        }
        this.eventEmitter.emit(USER_VERIFIED_EVENT, event);
      }

      const tokens = await this.getTokens(user._id.toString(), user.email);
      const _user = await this.updateRefreshToken(user, tokens.refreshToken);
      return { user: _user, tokens };
    } catch (error) {
      this.logger.error(error);
      throw new BadRequestException("Unable to Authenticate with Google")
    }
  };

  async getGoogleTokens(code: string) {
    const { tokens } = await this.client.getToken(code);
    return tokens;
  }
  
  async verifyGoogleToken(idToken: string) {
    const clientId = this.configService.getOrThrow<string>('GOOGLE_OAUTH_CLIENT_ID');

    const ticket = await this.client.verifyIdToken({
      idToken,
      audience: clientId
    });
    const payload = ticket.getPayload();
    return payload;
  }

  private async getAppleSigningKey(kid: string): Promise<crypto.KeyObject> {
    const now = Date.now();
    if (!this.appleJwksCache || now - this.appleJwksCache.fetchedAt > 6 * 60 * 60 * 1000) {
      const res = await axios.get('https://appleid.apple.com/auth/keys', { timeout: 8000 });
      this.appleJwksCache = { keys: res.data?.keys || [], fetchedAt: now };
    }

    let jwk = this.appleJwksCache.keys.find((k) => k.kid === kid);
    if (!jwk) {
      // Force refresh once in case Apple rotated keys
      const res = await axios.get('https://appleid.apple.com/auth/keys', { timeout: 8000 });
      this.appleJwksCache = { keys: res.data?.keys || [], fetchedAt: Date.now() };
      jwk = this.appleJwksCache.keys.find((k) => k.kid === kid);
    }

    if (!jwk) {
      throw new BadRequestException('Unable to find matching Apple signing key');
    }

    return crypto.createPublicKey({ key: jwk, format: 'jwk' });
  }

  async verifyAppleIdentityToken(identityToken: string): Promise<{ sub: string; email?: string }> {
    const segments = identityToken.split('.');
    if (segments.length !== 3) {
      throw new BadRequestException('Malformed Apple identity token');
    }

    const header = JSON.parse(Buffer.from(segments[0], 'base64url').toString('utf8'));
    if (!header?.kid) {
      throw new BadRequestException('Apple token missing key identifier (kid)');
    }

    const publicKey = await this.getAppleSigningKey(header.kid);
    const pem = publicKey.export({ type: 'spki', format: 'pem' }).toString();

    const verified: any = await this.jwtService.verifyAsync(identityToken, {
      secret: pem,
      algorithms: ['RS256'],
      issuer: 'https://appleid.apple.com',
    });

    const allowedAudiences = [
      this.configService.get<string>('apple.clientId'),
      this.configService.get<string>('apple.webServiceId'),
    ].filter(Boolean);

    if (allowedAudiences.length > 0 && !allowedAudiences.includes(verified.aud)) {
      throw new BadRequestException('Apple token audience mismatch');
    }

    return {
      sub: verified.sub,
      email: verified.email,
    };
  }

  async authenticateWithApple(payload: AppleAuthDto) {
    try {
      const appleUser = await this.verifyAppleIdentityToken(payload.identityToken);
      const resolvedEmail = (appleUser.email || payload.email || '').toLowerCase().trim() || undefined;

      const orFilters: any[] = [{ appleId: appleUser.sub }];
      if (resolvedEmail) {
        orFilters.push({ email: resolvedEmail });
      }

      let user: UserDocument = await this.usersService.findUser({ $or: orFilters } as any);

      if (user && !user.appleId) {
        await this.usersService.update(user._id.toString(), { appleId: appleUser.sub });
      }

      if (!user) {
        const userPayload: Partial<UserDocument> = {
          appleId: appleUser.sub,
          ...(resolvedEmail ? { email: resolvedEmail, isEmailVerified: true } : {}),
          firstName: payload.firstName || 'iCrave Member',
          lastName: payload.lastName || '',
        };

        user = await this.usersService.createUser(userPayload);

        if (user.email) {
          const event: IUserVerifiedEvent = {
            email: user.email,
            name: user.firstName,
            userId: user._id.toString(),
          };
          this.eventEmitter.emit(USER_VERIFIED_EVENT, event);
        }
      }

      const tokens = await this.getTokens(user._id.toString(), user.email);
      const _user = await this.updateRefreshToken(user, tokens.refreshToken);
      return { user: _user, tokens };
    } catch (error) {
      this.logger.error(`Apple authentication failed: ${error?.message || error}`);
      throw new BadRequestException('Unable to Authenticate with Apple');
    }
  }

  private async getEmailVerificationCode(user: UserDocument) {
    const payload: IEmailVerificationPayload = {
      userId: user._id.toString(),
      verificationCode: this.generateOTP(),
      email: user.email,
    };

    const token = this.jwtService.sign(payload, {
      secret: this.configService.get<string>('jwtAccessSecret'),
      expiresIn: `${this.configService.get('otpExpirationMinutes')}m`,
    });

    return { payload, token };
  }

  public async verifyEmail(data: VerifyEmailDto) {
    const payload = await this.decodeEmailConfirmationToken(data.verificationKey);
    const user = await this.usersService.findByEmail(payload.email);
    if (user.isEmailVerified) {
      throw new BadRequestException('Email already verified');
    }
    if (payload.verificationCode !== data.otp) {
      throw new BadRequestException('Invalid Verification Code');
    }
    const userInfo = await this.usersService.markEmailAsConfirmed(user._id.toString());

    const event: IUserVerifiedEvent = {
      email: user.email,
      name: user.firstName,
      userId: user._id.toString()
    }
    this.eventEmitter.emit(USER_VERIFIED_EVENT, event);

    return userInfo;
  }

  private async decodeEmailConfirmationToken(token: string) {
    try {
      const payload: IEmailVerificationPayload = await this.jwtService.verify(
        token,
        {
          secret: this.configService.get('jwtAccessSecret'),
        },
      );

      if (
        typeof payload === 'object' &&
        'userId' in payload &&
        'verificationCode' in payload
      ) {
        return payload;
      }
      throw new BadRequestException();
    } catch (error) {
      if (error?.name === 'TokenExpiredError') {
        throw new BadRequestException('Email confirmation token expired');
      }
      throw new BadRequestException('Bad confirmation token');
    }
  }

  public async resendVerificationEmail(data: ResendVerificationEmailDto) {
    const user = await this.usersService.findByEmail(data.email);

    if (!user) throw new NotFoundError('User Not Found');

    if(user?.googleId)
      throw new BadRequestException('Kindly login with google');

    if (user.isEmailVerified)
      throw new BadRequestException('Email already verified');

    const { token, payload } = await this.getEmailVerificationCode(user);

    const event: IUserCreatedEvent = {
      otp: payload.verificationCode,
      email: user.email,
      authType: "email",
      name: user.firstName,
      userId: user._id.toString()
    };
    this.eventEmitter.emit(USER_CREATED_EVENT, event);

    return { verificationKey: token };
  }

  public async forgotPassword(data: ForgotPasswordDto) {
    const user = await this.usersService.findByEmail(data.email);
    if (!user) return null;

    if(user?.googleId)
      throw new BadRequestException('Kindly login with google');

    const { token, payload } = await this.getEmailVerificationCode(user);
    const _payload: IResetPassword = {
      email: user.email,
      name: `${user.firstName}`,
      otp: payload.verificationCode
    };

    await this.emailService.sendForgotPasswordEmail(_payload);
    return { verificationKey: token };
  }

  public async resetPassword(data: ResetPasswordDto) {
    const payload = await this.decodeEmailConfirmationToken(data.verificationKey);
    if (payload.verificationCode !== data.otp)
      throw new BadRequestException('Invalid Verification Code');

    const hashedPassword = await this.hashData(data.password);
    await this.usersService.update(payload.userId, {
      password: hashedPassword,
    });
  }
}
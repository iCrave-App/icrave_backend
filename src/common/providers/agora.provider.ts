import { HttpService } from "@nestjs/axios";
import { BadRequestException, Injectable, Logger } from "@nestjs/common";
import crypto from 'crypto';
import { ConfigService } from "@nestjs/config";
import { RtcTokenBuilder, RtmTokenBuilder, RtcRole, RtmRole } from 'agora-access-token';
import * as agoraToken from 'agora-token'
import { IAgoraCreateUserResponse } from "../interfaces";
const { ChatTokenBuilder } = agoraToken;

@Injectable()
export class AgoraProvider {
  private logger = new Logger(AgoraProvider.name);
  private appID: string;
  private baseUrl: string;
  private orgName: string;
  private appName: string;
  private appCertificate: string;
  private expirationTimeInSeconds: number;

  constructor(
    private configService: ConfigService,
    private readonly httpService: HttpService,
  ) {
    this.baseUrl = this.configService.getOrThrow<string>("agora.baseUrl");
    this.appID = this.configService.getOrThrow<string>("agora.appID");
    this.appName = this.configService.getOrThrow<string>("agora.appName");
    this.orgName = this.configService.getOrThrow<string>("agora.orgName");
    this.appCertificate = this.configService.getOrThrow<string>("agora.appCertificate");
    this.expirationTimeInSeconds = this.configService.getOrThrow<number>("agora.expirationTimeInSeconds");
  }

  public generateRtcToken(channelName: string, uid: number = 0) {
    try {
      const currentTimestamp = Math.floor(Date.now() / 1000)
      const privilegeExpiredTs = currentTimestamp + this.expirationTimeInSeconds;

      const token = RtcTokenBuilder.buildTokenWithUid(this.appID, this.appCertificate, channelName, uid, RtcRole.PUBLISHER, privilegeExpiredTs);
      return token;
    } catch (err) {
      this.logger.error(err);
      throw new BadRequestException(err);
    }
  }

  generateAppToken() {
    try {
      const appToken = ChatTokenBuilder.buildAppToken(this.appID, this.appCertificate, this.expirationTimeInSeconds);
      return appToken;
    } catch (err) {
      this.logger.error(err);
      throw new BadRequestException(err);
    }
  }

  generateUserToken(username: string) {
    try {
      const userToken = ChatTokenBuilder.buildUserToken(this.appID, this.appCertificate, username, this.expirationTimeInSeconds);
      return userToken;
    } catch (err) {
      this.logger.error(err);
      throw new BadRequestException(err);
    }
  }

  generateUsername = (prefix = 'user') => {
    // Generate a random string of 8 characters
    const randomString = crypto.randomBytes(4).toString('hex');
    // Combine with timestamp to ensure uniqueness
    const timestamp = Date.now().toString(36);
    return `${prefix}_${randomString}_${timestamp}`;
  };

  generateRtmToken(account: string) {
    try {
      const currentTimestamp = Math.floor(Date.now() / 1000)
      const privilegeExpiredTs = currentTimestamp + this.expirationTimeInSeconds;

      const token = RtmTokenBuilder.buildToken(this.appID, this.appCertificate, account, RtmRole.Rtm_User, privilegeExpiredTs);
      return token;
    } catch (err) {
      this.logger.error(err);
      throw new BadRequestException(err);
    }
  }

  async createChatUser(username: string) {
    try {
      const payload = { username };

      const token = this.generateAppToken();
      const headers = {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      };

      const baseUrl = `${this.baseUrl}/${this.orgName}/${this.appName}/users`;
      const { data } = await this.httpService.axiosRef<IAgoraCreateUserResponse>({
        url: baseUrl,
        method: 'POST',
        data: payload,
        headers: headers
      });
      return data;
    } catch (err) {
      this.logger.error(err);
      throw new BadRequestException(err);
    }
  }
}
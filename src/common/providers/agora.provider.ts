import { HttpService } from "@nestjs/axios";
import { BadRequestException, Injectable, Logger } from "@nestjs/common";
import crypto from 'crypto';
import { ConfigService } from "@nestjs/config";
import { RtcTokenBuilder, RtmTokenBuilder, RtcRole } from 'agora-token';
import * as agoraToken from 'agora-token'
import { IAgoraCreateChatGroupRequest, IAgoraCreateChatGroupResponse, IAgoraCreateUserResponse, IAgoraDeleteChatGroupResponse, IAgoraEditChatGroupResponse, IAgoraChatGroupUserResponse, IAgoraUpdateChatGroupRequest } from "../interfaces";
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
      const token = RtcTokenBuilder.buildTokenWithUid(this.appID, this.appCertificate, channelName, uid, RtcRole.PUBLISHER, this.expirationTimeInSeconds, this.expirationTimeInSeconds);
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

  generateRtmToken(userId: string) {
    try {
      const token = RtmTokenBuilder.buildToken(this.appID, this.appCertificate, userId, this.expirationTimeInSeconds);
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

  async createChatGroup(payload: IAgoraCreateChatGroupRequest) {
    try {
      const token = this.generateAppToken();
      const headers = {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      };

      const baseUrl = `${this.baseUrl}/${this.orgName}/${this.appName}/chatgroups`;
      const { data } = await this.httpService.axiosRef<IAgoraCreateChatGroupResponse>({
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

  async editChatGroup(groupId: string, payload: IAgoraUpdateChatGroupRequest) {
    try {
      const token = this.generateAppToken();
      const headers = {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      };

      const baseUrl = `${this.baseUrl}/${this.orgName}/${this.appName}/chatgroups/${groupId}`;
      const { data } = await this.httpService.axiosRef<IAgoraEditChatGroupResponse>({
        url: baseUrl,
        method: 'PUT',
        data: payload,
        headers: headers
      });
      return data;
    } catch (err) {
      this.logger.error(err);
      throw new BadRequestException(err);
    }
  }

  async deleteChatGroup(groupId: string) {
    try {
      const token = this.generateAppToken();
      const headers = {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      };

      const baseUrl = `${this.baseUrl}/${this.orgName}/${this.appName}/chatgroups/${groupId}`;
      const { data } = await this.httpService.axiosRef<IAgoraDeleteChatGroupResponse>({
        url: baseUrl,
        method: 'DELETE',
        headers: headers
      });
      return data;
    } catch (err) {
      this.logger.error(err);
      throw new BadRequestException(err);
    }
  }
  
  async removeChatGroupMember(groupId: string, username: string) {
    try {
      const token = this.generateAppToken();
      const headers = {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      };

      const baseUrl = `${this.baseUrl}/${this.orgName}/${this.appName}/chatgroups/${groupId}/users/${username}`;
      const { data } = await this.httpService.axiosRef<IAgoraChatGroupUserResponse>({
        url: baseUrl,
        method: 'DELETE',
        headers: headers
      });
      return data;
    } catch (err) {
      this.logger.error(err);
      throw new BadRequestException(err);
    }
  }

  async addChatGroupMember(groupId: string, username: string) {
    try {
      const token = this.generateAppToken();
      const headers = {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      };

      const baseUrl = `${this.baseUrl}/${this.orgName}/${this.appName}/chatgroups/${groupId}/users/${username}`;
      const { data } = await this.httpService.axiosRef<IAgoraChatGroupUserResponse>({
        url: baseUrl,
        method: 'POST',
        headers: headers
      });
      return data;
    } catch (err) {
      this.logger.error(err);
      throw new BadRequestException(err);
    }
  }
}
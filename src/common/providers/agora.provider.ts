import { Injectable } from '@nestjs/common';
import { RtcTokenBuilder, RtcRole, RtmTokenBuilder, RtmRole } from 'agora-access-token';
import axios from 'axios';

@Injectable()
export class AgoraProvider {
  private readonly appId = process.env.AGORA_APP_ID;
  private readonly appCertificate = process.env.AGORA_APP_CERTIFICATE;
  private readonly restApiKey = process.env.AGORA_REST_API_KEY;
  private readonly restApiSecret = process.env.AGORA_REST_API_SECRET;
  private readonly baseUrl = 'https://api.agora.io/dev/v1';

  generateRtcToken(channelName: string, uid: number = 0, role: RtcRole = RtcRole.PUBLISHER): string {
    const expirationTimeInSeconds = 3600; // 1 hour
    const currentTimestamp = Math.floor(Date.now() / 1000);
    const privilegeExpiredTs = currentTimestamp + expirationTimeInSeconds;

    return RtcTokenBuilder.buildTokenWithUid(
      this.appId,
      this.appCertificate,
      channelName,
      uid,
      role,
      privilegeExpiredTs
    );
  }

  generateRtmToken(userId: string): string {
    const expirationTimeInSeconds = 3600; // 1 hour
    const currentTimestamp = Math.floor(Date.now() / 1000);
    const privilegeExpiredTs = currentTimestamp + expirationTimeInSeconds;

    return RtmTokenBuilder.buildToken(
      this.appId,
      this.appCertificate,
      userId,
      RtmRole.Rtm_User,
      privilegeExpiredTs
    );
  }

  generateUserToken(userId: string): string {
    return this.generateRtmToken(userId);
  }

  async createChatUser(username: string): Promise<boolean> {
    try {
      const auth = Buffer.from(`${this.restApiKey}:${this.restApiSecret}`).toString('base64');
      
      await axios.post(
        `${this.baseUrl}/apps/${this.appId}/users`,
        { username },
        {
          headers: {
            'Authorization': `Basic ${auth}`,
            'Content-Type': 'application/json'
          }
        }
      );
      
      return true;
    } catch (error) {
      console.error('Error creating Agora chat user:', error.response?.data || error.message);
      return false;
    }
  }

  async createChatRoom(options: {
    name: string;
    description: string;
    maxMembers: number;
    owner: string;
  }): Promise<string | null> {
    try {
      const auth = Buffer.from(`${this.restApiKey}:${this.restApiSecret}`).toString('base64');
      
      const response = await axios.post(
        `${this.baseUrl}/apps/${this.appId}/chatrooms`,
        {
          name: options.name,
          description: options.description,
          maxusers: options.maxMembers,
          owner: options.owner,
          members: [options.owner]
        },
        {
          headers: {
            'Authorization': `Basic ${auth}`,
            'Content-Type': 'application/json'
          }
        }
      );

      return response.data.data.id;
    } catch (error) {
      console.error('Error creating Agora chat room:', error.response?.data || error.message);
      return null;
    }
  }

  async joinChatRoom(roomId: string, username: string): Promise<boolean> {
    try {
      const auth = Buffer.from(`${this.restApiKey}:${this.restApiSecret}`).toString('base64');
      
      await axios.post(
        `${this.baseUrl}/apps/${this.appId}/chatrooms/${roomId}/users/${username}`,
        {},
        {
          headers: {
            'Authorization': `Basic ${auth}`,
            'Content-Type': 'application/json'
          }
        }
      );
      
      return true;
    } catch (error) {
      console.error('Error joining Agora chat room:', error.response?.data || error.message);
      return false;
    }
  }

  async leaveChatRoom(roomId: string, username: string): Promise<boolean> {
    try {
      const auth = Buffer.from(`${this.restApiKey}:${this.restApiSecret}`).toString('base64');
      
      await axios.delete(
        `${this.baseUrl}/apps/${this.appId}/chatrooms/${roomId}/users/${username}`,
        {
          headers: {
            'Authorization': `Basic ${auth}`,
            'Content-Type': 'application/json'
          }
        }
      );
      
      return true;
    } catch (error) {
      console.error('Error leaving Agora chat room:', error.response?.data || error.message);
      return false;
    }
  }

  async updateChatRoom(roomId: string, options: {
    name?: string;
    description?: string;
  }): Promise<boolean> {
    try {
      const auth = Buffer.from(`${this.restApiKey}:${this.restApiSecret}`).toString('base64');
      
      await axios.put(
        `${this.baseUrl}/apps/${this.appId}/chatrooms/${roomId}`,
        options,
        {
          headers: {
            'Authorization': `Basic ${auth}`,
            'Content-Type': 'application/json'
          }
        }
      );
      
      return true;
    } catch (error) {
      console.error('Error updating Agora chat room:', error.response?.data || error.message);
      return false;
    }
  }

  async deleteChatRoom(roomId: string): Promise<boolean> {
    try {
      const auth = Buffer.from(`${this.restApiKey}:${this.restApiSecret}`).toString('base64');
      
      await axios.delete(
        `${this.baseUrl}/apps/${this.appId}/chatrooms/${roomId}`,
        {
          headers: {
            'Authorization': `Basic ${auth}`,
            'Content-Type': 'application/json'
          }
        }
      );
      
      return true;
    } catch (error) {
      console.error('Error deleting Agora chat room:', error.response?.data || error.message);
      return false;
    }
  }

  async getChatRoomInfo(roomId: string): Promise<any> {
    try {
      const auth = Buffer.from(`${this.restApiKey}:${this.restApiSecret}`).toString('base64');
      
      const response = await axios.get(
        `${this.baseUrl}/apps/${this.appId}/chatrooms/${roomId}`,
        {
          headers: {
            'Authorization': `Basic ${auth}`,
            'Content-Type': 'application/json'
          }
        }
      );
      
      return response.data.data;
    } catch (error) {
      console.error('Error getting Agora chat room info:', error.response?.data || error.message);
      return null;
    }
  }
}
import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { NotificationsService } from './notifications.service';

@Injectable()
export class NotificationListener {
  constructor(private readonly notificationsService: NotificationsService) {}

  @OnEvent('match.new')
  async handleNewMatch(payload: { userId: string; matchUserName: string }) {
    await this.notificationsService.sendNewMatchNotification(payload.userId, payload.matchUserName);
  }

  @OnEvent('message.new')
  async handleNewMessage(payload: { userId: string; senderName: string; message: string }) {
    await this.notificationsService.sendMessageNotification(payload.userId, payload.senderName, payload.message);
  }

  @OnEvent('message.liked')
  async handleMessageLiked(payload: { userId: string; likerName: string }) {
    await this.notificationsService.sendMessageLikeNotification(payload.userId, payload.likerName);
  }

  @OnEvent('profile.liked')
  async handleProfileLiked(payload: { userId: string; likerName: string }) {
    await this.notificationsService.sendNewLikeNotification(payload.userId, payload.likerName);
  }

  @OnEvent('room.live')
  async handleRoomLive(payload: { roomId: string; roomName: string; creatorName: string; creatorId: string }) {
    await this.notificationsService.sendRoomLiveNotification(payload);
  }
}
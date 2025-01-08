import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { USER_PHONE_VERIFIED_EVENT, USER_VERIFIED_EVENT } from 'src/common/constants/events';
import { AgoraProvider } from 'src/common/providers';
import { EmailService } from 'src/notifications/email.service';
import { NotificationsService } from 'src/notifications/notifications.service';
import { IUserVerifiedEvent } from '../events/user-verified.event';

@Injectable()
export class UserVerifiedListener {
  constructor(
    private readonly emailService: EmailService,
    private readonly notificationsService: NotificationsService
  ) {}

  @OnEvent(USER_VERIFIED_EVENT)
  async handleUserVerifiedvent(event: IUserVerifiedEvent) {
    await this.notificationsService.sendWelcomeNotification(event);
    await this.emailService.sendWelcomeEmail(event);
  }

  @OnEvent(USER_PHONE_VERIFIED_EVENT)
  async handleUserPhoneVerifiedvent(event: IUserVerifiedEvent) {
    console.log(event)
  }
}

import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { USER_PHONE_SIGNIN_EVENT } from 'src/common/constants/events';
import { NotificationsService } from 'src/notifications/notifications.service';
import { IPhoneVerificationPayload } from '../interfaces/phone-verification-payload';

@Injectable()
export class UserSignedInEventListener {
  constructor(
    private readonly notificationsService: NotificationsService
  ) {}

  @OnEvent(USER_PHONE_SIGNIN_EVENT)
  async handleUserSignedInEvent(event: IPhoneVerificationPayload) {
    await this.notificationsService.sendPhoneVerificationCode(event);
  }
}

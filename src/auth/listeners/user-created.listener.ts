import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { USER_CREATED_EVENT, USER_PHONE_SIGNIN_EVENT } from 'src/common/constants/events';
import { EmailService } from 'src/notifications/email.service';
import { NotificationsService } from 'src/notifications/notifications.service';
import { IPhoneVerificationPayload } from '../interfaces/phone-verification-payload';
import { IUserCreatedEvent } from '../interfaces/user-created-event.interface';

@Injectable()
export class UserSignedInEventListener {
  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly emailService: EmailService,
  ) {}

  @OnEvent(USER_PHONE_SIGNIN_EVENT)
  async handleUserSignedInEvent(event: IPhoneVerificationPayload) {
    await this.notificationsService.sendPhoneVerificationCode(event);
  }


  @OnEvent(USER_CREATED_EVENT)
  async handleUserCreatedEvent(event: IUserCreatedEvent) {
    if(event.authType === "email") {
      console.log(event)
      await this.emailService.sendEmailVerificationCode(event);
    }
  }
}

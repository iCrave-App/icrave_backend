import { MailerService } from '@nestjs-modules/mailer';
import { Injectable, Logger } from '@nestjs/common';
import { UserCreatedEvent } from 'src/auth/events/user-created.event';
import { IResetPassword } from 'src/auth/interfaces/reset-password.interface';
import { IWelcomeEmail } from './interfaces';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  
  constructor(private readonly mailerService: MailerService) {}

  public async sendEmailVerificationCode(data: UserCreatedEvent) {
    try {
      await this.mailerService.sendMail({
        to: data.email,
        subject: 'Activate Your CrestStudy Account - Confirm Your Email',
        template: "verify-email",
        context: data
      });
    } catch (error) {
      this.logger.error(error);
    }
  }

  public async sendForgotPasswordEmail(data: IResetPassword) {
    try {
      await this.mailerService.sendMail({
        to: data.email,
        subject: 'Forgot Your CrestStudy Password? Let’s Fix That',
        template: "reset-password",
        context: data
      });
    } catch (error) {
      this.logger.error(error);
    }
  }

  public async sendWelcomeEmail(data: IWelcomeEmail) {
    try {
      await this.mailerService.sendMail({
        to: data.email,
        subject: 'Welcome to ICrave!',
        template: "welcome",
        context: data
      });
    } catch (error) {
      this.logger.error(error);
    }
  }
}

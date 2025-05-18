import { MailerService } from '@nestjs-modules/mailer';
import { Injectable, Logger } from '@nestjs/common';
import { UserCreatedEvent } from 'src/auth/events/user-created.event';
import { IResetPassword } from 'src/auth/interfaces/reset-password.interface';
import { IWelcomeEmail } from './interfaces';
import { IBlindDateCancelledEmail, IBlindDateConfirmationEmail, IBlindDateReminderEmail } from 'src/match/interfaces/blind-date-email.interface';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  
  constructor(private readonly mailerService: MailerService) {}

  public async sendEmailVerificationCode(data: UserCreatedEvent) {
    try {
      await this.mailerService.sendMail({
        to: data.email,
        subject: 'Activate Your ICrave Account - Confirm Your Email',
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
        subject: 'Forgot Your ICrave Password? Let’s Fix That',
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

  public async sendBlindDateConfirmationEmail(data: IBlindDateConfirmationEmail) {
    try {
      await this.mailerService.sendMail({
        to: data.email,
        subject: 'Your Blind Date is Confirmed!',
        template: 'blind-date-confirmation',
        context: data
      });
    } catch (error) {
      this.logger.error(error);
    }
  }

  public async sendBlindDateReminderEmail(data: IBlindDateReminderEmail) {
    try {
      await this.mailerService.sendMail({
        to: data.email,
        subject: 'Reminder: Your Blind Date is Tomorrow!',
        template: 'blind-date-reminder',
        context: data
      });
    } catch (error) {
      this.logger.error(error);
    }
  }

  public async sendBlindDateCancelledEmail(data: IBlindDateCancelledEmail) {
    try {
      await this.mailerService.sendMail({
        to: data.email,
         subject: 'Your Blind Date has been Cancelled',
        template: 'blind-date-cancelled',
        context: data
      });
    } catch (error) {
      this.logger.error(error);
    }
  }
}

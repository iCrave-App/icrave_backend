import { Module } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { NotificationsController } from './notifications.controller';
import { HandlebarsAdapter } from '@nestjs-modules/mailer/dist/adapters/handlebars.adapter';
import { OneSignalModule } from 'onesignal-api-client-nest';
import { EmailService } from './email.service';
import { PushNotificationService } from './push-notification.service';
import { NotificationHelper } from './notification.helper';
import { NotificationListener } from './notification.listener';
import { MailerModule } from '@nestjs-modules/mailer';
import { join } from 'path';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Notification, NotificationSchema } from './schemas';
import { MongooseModule } from '@nestjs/mongoose';
import { NotificationRepository } from './repositories';
import { UsersModule } from 'src/users/users.module';

@Module({
  controllers: [NotificationsController],
  providers: [NotificationsService, EmailService, NotificationRepository, PushNotificationService, NotificationHelper, NotificationListener],
  imports: [
    UsersModule,
    MailerModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => ({
        transport: {
          host: configService.getOrThrow<string>('mail.smtpHost'),
          secure: true,
          auth: {
            user: configService.getOrThrow<string>('mail.smtpUsername'),
            pass: configService.getOrThrow<string>('mail.smtpPassword')
          },
        },
        defaults: {
          from: '"ICrave" <no-reply@icrave.com>',
        },
        template: {
          dir: join(__dirname, 'email-templates'),
          adapter: new HandlebarsAdapter(),
          options: {
            strict: true,
          },
        },
      }),
      inject: [ConfigService]
    }),
    OneSignalModule.forRootAsync({
      useFactory: async (configService: ConfigService) => {
        return {
          appId: configService.getOrThrow<string>('onesignal.appId'),
          restApiKey: configService.getOrThrow<string>('onesignal.restApiKey'),
        };
      },
      inject: [ConfigService],
    }),
    MongooseModule.forFeature([{ name: Notification.name, schema: NotificationSchema }])
  ],
  exports: [EmailService, NotificationsService, PushNotificationService, NotificationHelper],
})
export class NotificationsModule {}

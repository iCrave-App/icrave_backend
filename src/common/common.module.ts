import { Module } from '@nestjs/common';
import { BullBoardModule } from "@bull-board/nestjs";
import { ExpressAdapter } from "@bull-board/express";
import { HttpModule } from '@nestjs/axios';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullModule, BullModuleOptions } from '@nestjs/bull';
import { CloudinaryService, TransactionHelperService } from './services';
import { AgoraProvider } from './providers';

@Module({
  imports: [
    BullModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService): Promise<any> => ({
        url: configService.get('REDIS_URL')
        // redis: {
        //   host: configService.get('REDIS_HOST'),
        //   port: configService.get('REDIS_PORT'),
        //   username: configService.get('REDIS_USERNAME'),
        //   password: configService.get('REDIS_PASSWORD'),
        // },
      }),
      inject: [ConfigService],
    }),
    BullBoardModule.forRoot({
      route: '/queues',
      adapter: ExpressAdapter
    }),
    HttpModule
  ],
  controllers: [],
  providers: [CloudinaryService, TransactionHelperService, AgoraProvider],
  exports: [CloudinaryService, TransactionHelperService, AgoraProvider]
})

export class CommonModule {
  static registerQueue(queues: BullModuleOptions) {
    return BullModule.registerQueue(queues);
  }
}

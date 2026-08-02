import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CommonModule } from 'src/common/common.module';
import { MatchController, BlindDateController } from './controllers';
import { BlindDateService, MatchService } from './services';
import { BlindDateRequest, BlindDateRequestSchema, UserBlock, UserBlockSchema,
  UserInteraction, UserInteractionSchema, UserMatch, UserMatchSchema, UserReport, UserReportSchema,
  SpeedDateQueue, SpeedDateQueueSchema, SpeedDateSession, SpeedDateSessionSchema } from './schemas';
import { BlindDateRequestRepository, UserBlockRepository,
   UserInteractionRepository, UserMatchRepository, UserReportRepository } from './repositories';
import { UsersModule } from 'src/users/users.module';
import { NotificationsModule } from 'src/notifications/notifications.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: UserInteraction.name, schema: UserInteractionSchema },
      { name: UserMatch.name, schema: UserMatchSchema },
      { name: UserBlock.name, schema: UserBlockSchema },
      { name: UserReport.name, schema: UserReportSchema },
      { name: BlindDateRequest.name, schema: BlindDateRequestSchema },
      { name: SpeedDateQueue.name, schema: SpeedDateQueueSchema },
      { name: SpeedDateSession.name, schema: SpeedDateSessionSchema },
    ]),
    CommonModule,
    UsersModule,
    NotificationsModule
  ],
  controllers: [MatchController, BlindDateController],
  providers: [MatchService, UserInteractionRepository, UserMatchRepository, UserBlockRepository, UserReportRepository,
    BlindDateRequestRepository, BlindDateService],
  exports: [MatchService, BlindDateService, UserMatchRepository, UserReportRepository, BlindDateRequestRepository],
})
export class MatchModule {}

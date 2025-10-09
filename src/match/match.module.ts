import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CommonModule } from 'src/common/common.module';
import { MatchController, BlindDateController } from './controllers';
import { BlindDateService, MatchService } from './services';
import { BlindDateRequest, BlindDateRequestSchema, UserBlock, UserBlockSchema, 
  UserInteraction, UserInteractionSchema, UserMatch, UserMatchSchema } from './schemas';
import { BlindDateRequestRepository, UserBlockRepository,
   UserInteractionRepository, UserMatchRepository } from './repositories';
import { UsersModule } from 'src/users/users.module';
import { NotificationsModule } from 'src/notifications/notifications.module';
import { ChatModule } from 'src/chat/chat.module';
import { forwardRef } from '@nestjs/common';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: UserInteraction.name, schema: UserInteractionSchema },
      { name: UserMatch.name, schema: UserMatchSchema },
      { name: UserBlock.name, schema: UserBlockSchema },
      { name: BlindDateRequest.name, schema: BlindDateRequestSchema },
    ]),
    CommonModule,
    UsersModule,
    NotificationsModule,
    forwardRef(() => ChatModule)
  ],
  controllers: [MatchController, BlindDateController],
  providers: [MatchService, UserInteractionRepository, UserMatchRepository, UserBlockRepository, 
    BlindDateRequestRepository, BlindDateService],
  exports: [MatchService, BlindDateService],
})
export class MatchModule {}

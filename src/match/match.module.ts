import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CommonModule } from 'src/common/common.module';
import { MatchController } from './controllers';
import { MatchService } from './services';
import { UserBlock, UserBlockSchema, UserInteraction, UserInteractionSchema, UserMatch, UserMatchSchema } from './schemas';
import { UserBlockRepository, UserInteractionRepository, UserMatchRepository } from './repositories';
import { UsersModule } from 'src/users/users.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: UserInteraction.name, schema: UserInteractionSchema },
      { name: UserMatch.name, schema: UserMatchSchema },
      { name: UserBlock.name, schema: UserBlockSchema },
    ]),
    CommonModule,
    UsersModule
  ],
  controllers: [MatchController],
  providers: [MatchService, UserInteractionRepository, UserMatchRepository, UserBlockRepository],
  exports: [],
})
export class MatchModule {}

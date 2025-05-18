import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { PhysicalAppearanceRepository, UsersRepository } from './repositories';
import { CommonModule } from 'src/common/common.module';
import { Interest, InterestSchema, OnboardingQuestion, OnboardingQuestionSchema, 
  PhysicalAppearance, PhysicalAppearanceSchema, User, UserSchema } from './schemas';
import { UsersService } from './services/users.service';
import { UsersController, UserProfileController } from './controllers';
import { InterestsRepository } from './repositories/interests.repository';
import { OnboardingQuestionRepository } from './repositories/onboarding-question.repository';
import { UserProfileService } from './services';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: OnboardingQuestion.name, schema: OnboardingQuestionSchema },
      { name: Interest.name, schema: InterestSchema },
      { name: PhysicalAppearance.name, schema: PhysicalAppearanceSchema },
    ]),
    CommonModule,
  ],
  controllers: [UsersController, UserProfileController],
  providers: [UsersRepository, InterestsRepository, OnboardingQuestionRepository, PhysicalAppearanceRepository, UsersService, UserProfileService],
  exports: [UsersRepository, InterestsRepository, OnboardingQuestionRepository, PhysicalAppearanceRepository, UsersService, UserProfileService],
})
export class UsersModule {}

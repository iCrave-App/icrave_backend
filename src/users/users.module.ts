import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { PhysicalAppearanceRepository, UsersRepository, NotificationSettingRepository, UserNotificationPreferenceRepository } from './repositories';
import { CommonModule } from 'src/common/common.module';
import { Interest, InterestSchema, OnboardingQuestion, OnboardingQuestionSchema, 
  PhysicalAppearance, PhysicalAppearanceSchema, User, UserSchema, NotificationSetting, NotificationSettingSchema, UserNotificationPreference, UserNotificationPreferenceSchema } from './schemas';
import { UsersService } from './services/users.service';
import { NotificationPreferenceService } from './services';
import { UsersController, UserProfileController, NotificationPreferenceController } from './controllers';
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
      { name: NotificationSetting.name, schema: NotificationSettingSchema },
      { name: UserNotificationPreference.name, schema: UserNotificationPreferenceSchema },
    ]),
    CommonModule,
  ],
  controllers: [UsersController, UserProfileController, NotificationPreferenceController],
  providers: [UsersRepository, InterestsRepository, OnboardingQuestionRepository, PhysicalAppearanceRepository, NotificationSettingRepository, UserNotificationPreferenceRepository, UsersService, UserProfileService, NotificationPreferenceService],
  exports: [UsersRepository, InterestsRepository, OnboardingQuestionRepository, PhysicalAppearanceRepository, NotificationSettingRepository, UserNotificationPreferenceRepository, UsersService, UserProfileService, NotificationPreferenceService],
})
export class UsersModule {}

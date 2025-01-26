import {
  BadRequestException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { User, UserDocument } from '../schemas/user.schema';
import { UsersRepository } from '../repositories';
import mongoose, { FilterQuery } from 'mongoose';
import { CompleteUserProfileDto, GetOnboardingQuestionDto, UpdateLocationDto, UpdatePushTokenDto } from '../dto';
import { CloudinaryService, TransactionHelperService } from 'src/common/services';
import { AgoraProvider } from 'src/common/providers';
import { generateAgoraUsername } from 'src/common/helpers/helpers';
import { IOnboardingResponseModel, IOnboardingResponses, IUserPicture } from '../interfaces';
import { OnboardingQuestionRepository } from '../repositories/onboarding-question.repository';
import { InterestsRepository } from '../repositories/interests.repository';
import { Interest, OnboardingQuestion, OnboardingQuestionDocument } from '../schemas';
import { OnboardingQuestionCategory } from '../enums';
import { ExceptionHelper } from 'src/common/helpers/error-handler';
import { IUserUpdateMatchStatEvent } from 'src/match/interfaces';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { UPDATE_USER_MATCH_STATS_EVENT } from 'src/common/constants';

@Injectable()
export class UserProfileService {
  protected readonly logger = new Logger(UserProfileService.name);

  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly onboardingQuestionRepository: OnboardingQuestionRepository,
    private readonly interestsRepository: InterestsRepository,
    private readonly cloudinaryService: CloudinaryService,
    private readonly transactionHelperService: TransactionHelperService,
    private readonly agoraProvider: AgoraProvider,
    private eventEmitter: EventEmitter2
  ) {}

  async completeUserProfile(
    user: UserDocument, 
    payload: CompleteUserProfileDto,
  ) {
    try {
      if(user?.hasCompletedProfile) throw new BadRequestException("Profile Completed Already");
      const { firstName, lastName, dob, gender, objective, interests, answers, preferredDistance, email, images = [], longitude, latitude, address } = payload;

      const agoraUsername = generateAgoraUsername();

      if (!images || images?.length < 2) {
        throw new BadRequestException("Minimum of 2 pictures required");
      }

      let pictures: IUserPicture[] = [];
      if (images && images.length > 0) {
        const uploadedPictures = await this.cloudinaryService.uploadMultipleFiles(images);
        pictures = uploadedPictures.map((url, index) => ({
          url, order: index + 1,
          current: index === 0,
        }));
      }

      const validInterests = await this.interestsRepository.find({
        _id: { $in: interests },
        isActive: true,
      });
  
      if (validInterests.length < 5) {
        throw new BadRequestException("At least 5 valid interests are required");
      }
      
      const questionIds = answers.map((answer) => answer.questionId);
      const validQuestions = await this.onboardingQuestionRepository.find({
        _id: { $in: questionIds },
      });

      if (validQuestions.length !== answers.length) {
        throw new BadRequestException("Invalid or missing onboarding questions");
      }

      const mappedAnswers: IOnboardingResponseModel[] = answers.map((answer) => {
        const question = validQuestions.find((q) => q._id.toString() === answer.questionId.toString());
        if (!question) {
          throw new BadRequestException(`Invalid question ID: ${answer.questionId}`);
        }

        return {
          _id: question._id,
          answer: answer.answer,
          category: question.category || "Uncategorized", // Add category (fallback if undefined)
        };
      });

      await this.transactionHelperService.runTransaction(
        async (session: mongoose.ClientSession) => {
          await this.agoraProvider.createChatUser(agoraUsername);
    
          await this.usersRepository.updateOne({ _id: user._id }, { 
            hasCompletedProfile: true, pictures, email, agoraUsername,
            firstName, lastName, dob, gender, objective, preferredDistance,
            interests: validInterests.map(i => i._id),
            onboardingResponses: mappedAnswers, address,
            location: { type: 'Point', coordinates: [Number(longitude), Number(latitude)] }
          }, session);
        },
      );

      const eventData: IUserUpdateMatchStatEvent = {
        userId: user._id.toString(),
      };
      this.eventEmitter.emit(UPDATE_USER_MATCH_STATS_EVENT, eventData);
    } catch (error) {
      ExceptionHelper.handleException(error);
    }
  }

  async seedDummyData() {
    const questions: OnboardingQuestion[] = [
      {
        question: "What’s your drinking style?",
        options: ["I don't drink", "Occasionally", "Socially on weekends", "Most nights", "Sober Curious", "Sober"],
        category: OnboardingQuestionCategory.LIFESTYLE,
        weightage: 7,
        isMandatory: true,
      },
      {
        question: "What’s your smoking habit?",
        options: ["Non-Smoker", "Social Smoker", "Smokes regularly", "Smokes when drinking", "Trying to quit"],
        category: OnboardingQuestionCategory.LIFESTYLE,
        weightage: 8,
        isMandatory: true,
      },
      {
        question: "How often do you workout?",
        options: ["Never", "Occasionally", "A few times a week", "Everyday"],
        category: OnboardingQuestionCategory.LIFESTYLE,
        weightage: 6,
      },
      {
        question: "Do you have any pets?",
        options: ["Cat", "Dog", "Bird", "Fish", "Reptile", "Amphibian", "Don't have but love pets", "Other"],
        category: OnboardingQuestionCategory.LIFESTYLE,
        weightage: 4,
      },
      {
        question: "What’s your communication style?",
        options: ["Direct and to the point", "Friendly and casual", "Formal and professional", "Expressive and emotional"],
        category: OnboardingQuestionCategory.PREFERENCES,
        weightage: 5,
      },
      {
        question: "How do you express love?",
        options: ["Words of affirmation", "Acts of service", "Receiving gifts", "Quality time", "Physical touch"],
        category: OnboardingQuestionCategory.PREFERENCES,
        weightage: 9,
      },
      {
        question: "What’s your education level?",
        options: ["High School", "Some College", "Bachelor's Degree", "Master's Degree", "PhD", "Trade School", "Other"],
        category: OnboardingQuestionCategory.LIFESTYLE,
        weightage: 5,
      },
      {
        question: "What’s your Zodiac sign?",
        options: ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"],
        category: OnboardingQuestionCategory.LIFESTYLE,
        weightage: 3,
      },
      {
        question: "What are your deal-breakers in a relationship?",
        options: ["Smoking", "Drinking", "Pets", "Long-distance relationships", "Different religions", "Other"],
        category: OnboardingQuestionCategory.DEAL_BREAKERS,
        weightage: 10,
        isMandatory: true,
      },
    ];
    await this.onboardingQuestionRepository.insertMany(questions);

    const interests: Interest[] = [
      { name: "SoundCloud" },
      { name: "House Parties" },
      { name: "Spa" },
      { name: "Harry Potter" },
      { name: "Self Care" },
      { name: "Heavy Metal" },
      { name: "Gym" },
      { name: "Gin Tonic" },
      { name: "Gymnastics" },
      { name: "Hot Yoga" },
      { name: "Sushi" },
      { name: "Documentaries" },
      { name: "Drama Shows" },
      { name: "Meditation" },
      { name: "Foodie" },
      { name: "Spotify" },
      { name: "Hockey" },
      { name: "Basketball" },
      { name: "Fantasy Movies" },
      { name: "Slam Poetry" },
      { name: "Social Media" },
      { name: "Home Workout" },
      { name: "Theatre" },
      { name: "Social Development" },
      { name: "Cafe Hopping" },
      { name: "Aquarium" },
      { name: "Language Exchange" },
      { name: "Sneakers" },
      { name: "Instagram" },
      { name: "Walking" },
      { name: "Running" },
      { name: "Travel" },
      { name: "Movies" },
      { name: "Action Movies" },
      { name: "Guitarists" },
      { name: "Animated Movies" },
      { name: "Crime Shows" },
      { name: "Soul Music" },
      { name: "Hip Hop" },
      { name: "J-Pop" },
      { name: "Shisha" },
      { name: "Cricket" },
      { name: "Soccer" },
      { name: "Musical Theatre" },
      { name: "Skincare" },
      { name: "Fanatic" }
    ];

    await this.interestsRepository.insertMany(interests);
  }

  async getInterests() {
    const interests = await this.interestsRepository.find({});
    return interests
  }

  async getOnboardingQuestions(payload: GetOnboardingQuestionDto) {
    let filter: FilterQuery<OnboardingQuestionDocument> = {}
    if(payload?.category) filter = { ...filter, category: payload.category }
    const onboardingQuestions = await this.onboardingQuestionRepository.find(filter);
    return onboardingQuestions;
  }

  async updateLocation(user: UserDocument, payload: UpdateLocationDto) {
    const { address, latitude, longitude  }  = payload;
    const update: Partial<User> = { address, location: { type: 'Point', coordinates: [Number(longitude), Number(latitude)] }};
    await this.usersRepository.findOneAndUpdate({ _id: user._id }, update);
  }
}

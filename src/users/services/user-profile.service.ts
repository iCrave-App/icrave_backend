import {
  BadRequestException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { User, UserDocument } from '../schemas/user.schema';
import { PhysicalAppearanceRepository, UsersRepository } from '../repositories';
import mongoose, { FilterQuery, UpdateQuery } from 'mongoose';
import { CompleteUserProfileDto, GetOnboardingQuestionDto, GetPhysicalAppearanceDto, UpdateLocationDto, UpdateUserProfileDto } from '../dto';
import { CloudinaryService, TransactionHelperService } from 'src/common/services';
import { AgoraProvider } from 'src/common/providers';
import { generateAgoraUsername } from 'src/common/helpers/helpers';
import { IOnboardingResponseModel, IUserPicture } from '../interfaces';
import { OnboardingQuestionRepository } from '../repositories/onboarding-question.repository';
import { InterestsRepository } from '../repositories/interests.repository';
import { Interest, OnboardingQuestion, OnboardingQuestionDocument, PhysicalAppearanceDocument } from '../schemas';
import { Gender, OnboardingQuestionCategory, PhysicalAppearanceCategory } from '../enums';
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
    private readonly physicalAppearanceRepository: PhysicalAppearanceRepository,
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
      const { firstName, dob, gender, objective, interests, physicalAppearance, answers, preferredDistance, email, images = [], longitude, latitude, address } = payload;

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

      const validPhysicalAppearance = await this.physicalAppearanceRepository.find({
        _id: { $in: physicalAppearance },
        isActive: true,
      });
  
      if (validPhysicalAppearance.length < 2) {
        throw new BadRequestException("At least 2 valid physical appeareance attribute are required");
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

      let result = null;

      await this.transactionHelperService.runTransaction(
        async (session: mongoose.ClientSession) => {
          await this.agoraProvider.createChatUser(agoraUsername);
     
          result = await this.usersRepository.findOneAndUpdate({ _id: user._id }, { 
            hasCompletedProfile: true, pictures, email, agoraUsername,
            firstName, dob, gender, objective, preferredDistance,
            interests: validInterests.map(i => i._id),
            physicalAppearance: validPhysicalAppearance.map(i => i._id),
            onboardingResponses: mappedAnswers, address,
            location: { type: 'Point', coordinates: [Number(longitude), Number(latitude)] }
          }, session);
        },
      );

      const eventData: IUserUpdateMatchStatEvent = {
        userId: user._id.toString(),
      };
      this.eventEmitter.emit(UPDATE_USER_MATCH_STATS_EVENT, eventData);

      return result;
    } catch (error) {
      ExceptionHelper.handleException(error);
    }
  }

  async updateUserProfile(user: UserDocument, payload: UpdateUserProfileDto): Promise<any> {
    try {
      const { objective, interests, physicalAppearance, answers, preferredDistance, images = [], existingPictures, bio, longitude, latitude, address } = payload;

      let pictures: IUserPicture[] = [];
      let uploadedPictures: string[] = [];
      if (images && images.length > 0) {
        uploadedPictures = await this.cloudinaryService.uploadMultipleFiles(images);
      }

      if (uploadedPictures.length > 0 || existingPictures !== undefined) {
        const allUrls = [
          ...(existingPictures || []),
          ...uploadedPictures,
        ];
        pictures = allUrls.map((url, index) => ({
          url,
          order: index + 1,
          current: index === 0,
        }));
      }

      const updatePayload: UpdateQuery<UserDocument> = {};

      if (pictures.length > 0) updatePayload.pictures = pictures;
      if (bio !== undefined) updatePayload.bio = bio;
      if (objective) updatePayload.objective = objective;
      if (preferredDistance !== undefined) updatePayload.preferredDistance = preferredDistance;

      if (interests && interests.length > 0) {
        const validInterests = await this.interestsRepository.find({
          _id: { $in: interests },
          isActive: true,
        });

        if (validInterests.length < 5) {
          throw new BadRequestException("At least 5 valid interests are required");
        }
        updatePayload.interests = validInterests.map(i => i._id);
      }

      if (physicalAppearance && physicalAppearance.length > 0) {
        const validPhysicalAppearance = await this.physicalAppearanceRepository.find({
          _id: { $in: physicalAppearance },
          isActive: true,
        });

        if (validPhysicalAppearance.length < 2) {
          throw new BadRequestException("At least 2 valid physical appearance attributes are required");
        }
        updatePayload.physicalAppearance = validPhysicalAppearance.map(i => i._id);
      }

      if (answers && answers.length > 0) {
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
            category: question.category || "Uncategorized",
          };
        });
        updatePayload.onboardingResponses = mappedAnswers;
      }

      if (address) updatePayload.address = address;
      if (longitude && latitude) {
        updatePayload.location = {
          type: 'Point',
          coordinates: [Number(longitude), Number(latitude)],
        };
      }

      let result = await this.usersRepository.findOneAndUpdate(
        { _id: user._id }, updatePayload,
      );

      const eventData: IUserUpdateMatchStatEvent = {
        userId: user._id.toString(),
      };
      this.eventEmitter.emit(UPDATE_USER_MATCH_STATS_EVENT, eventData);

      return result;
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
        question: "Date Type and Settings",
        options: ["Causal Coffee", "Fancy Dinner", "Outdoor Activity", "Virtual Date", "In-Person", "Weekend", "Weekday"],
        category: OnboardingQuestionCategory.DATE_TYPE,
        weightage: 6,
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

    const physicalAppearances = [
      // Female body types
      { name: "Petite", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.BODY_TYPE },
      { name: "Slim", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.BODY_TYPE },
      { name: "Athletic", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.BODY_TYPE },
      { name: "Curvy", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.BODY_TYPE },
      { name: "Plus Sized", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.BODY_TYPE },
      { name: "Hourglass", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.BODY_TYPE },
      { name: "Pear", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.BODY_TYPE },
      { name: "Apple", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.BODY_TYPE },
      { name: "Rectangle", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.BODY_TYPE },
      
      // Male body types
      { name: "Slim", gender: Gender.MALE, category: PhysicalAppearanceCategory.BODY_TYPE },
      { name: "Athletic", gender: Gender.MALE, category: PhysicalAppearanceCategory.BODY_TYPE },
      { name: "Muscular", gender: Gender.MALE, category: PhysicalAppearanceCategory.BODY_TYPE },
      { name: "Stocky", gender: Gender.MALE, category: PhysicalAppearanceCategory.BODY_TYPE },
      { name: "Soft Build", gender: Gender.MALE, category: PhysicalAppearanceCategory.BODY_TYPE },
      { name: "Balanced", gender: Gender.MALE, category: PhysicalAppearanceCategory.BODY_TYPE },
      
      // Height (shared)
      { name: "Short", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.HEIGHT },
      { name: "Average", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.HEIGHT },
      { name: "Tall", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.HEIGHT },
      { name: "Long Legs", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.HEIGHT },
      { name: "Short", gender: Gender.MALE, category: PhysicalAppearanceCategory.HEIGHT },
      { name: "Average", gender: Gender.MALE, category: PhysicalAppearanceCategory.HEIGHT },
      { name: "Tall", gender: Gender.MALE, category: PhysicalAppearanceCategory.HEIGHT },
      
      // Complexion
      { name: "Fair Complexion", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.COMPLEXION },
      { name: "Brown Skin", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.COMPLEXION },
      { name: "Smooth", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.COMPLEXION },
      { name: "Freckled", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.COMPLEXION },
      { name: "Tan", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.COMPLEXION },
      { name: "Glowing", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.COMPLEXION },
      { name: "Deep", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.COMPLEXION },
      { name: "Fair Complexion", gender: Gender.MALE, category: PhysicalAppearanceCategory.COMPLEXION },
      { name: "Dark Skin", gender: Gender.MALE, category: PhysicalAppearanceCategory.COMPLEXION },
      
      // Style
      { name: "Casual", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.STYLE },
      { name: "Elegant", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.STYLE },
      { name: "Trendy", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.STYLE },
      { name: "Sporty", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.STYLE },
      { name: "Edgy", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.STYLE },
      { name: "Minimalist", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.STYLE },
      { name: "Chic", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.STYLE },
      { name: "Glamorous", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.STYLE },
      
      { name: "Streetwear", gender: Gender.MALE, category: PhysicalAppearanceCategory.STYLE },
      { name: "Classic", gender: Gender.MALE, category: PhysicalAppearanceCategory.STYLE },
      { name: "Casual", gender: Gender.MALE, category: PhysicalAppearanceCategory.STYLE },
      { name: "Formal", gender: Gender.MALE, category: PhysicalAppearanceCategory.STYLE },
      { name: "Trendy", gender: Gender.MALE, category: PhysicalAppearanceCategory.STYLE },
      
      // Features
      { name: "Clean-Shaved", gender: Gender.MALE, category: PhysicalAppearanceCategory.FEATURES },
      { name: "Stubble", gender: Gender.MALE, category: PhysicalAppearanceCategory.FEATURES },
      { name: "Beard", gender: Gender.MALE, category: PhysicalAppearanceCategory.FEATURES },
      { name: "Moustache", gender: Gender.MALE, category: PhysicalAppearanceCategory.FEATURES },
      { name: "Abs", gender: Gender.MALE, category: PhysicalAppearanceCategory.FEATURES },
      { name: "Broad Shoulders", gender: Gender.MALE, category: PhysicalAppearanceCategory.FEATURES },
      { name: "Defined Waist", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.FEATURES },
      { name: "Tattoos", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.FEATURES },
      { name: "Piercings", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.FEATURES },
      { name: "Tattoos", gender: Gender.MALE, category: PhysicalAppearanceCategory.FEATURES },
      { name: "Piercings", gender: Gender.MALE, category: PhysicalAppearanceCategory.FEATURES },
    
      // Build/Physique
      { name: "Fit", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.BUILD },
      { name: "Toned", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.BUILD },
      { name: "Muscular", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.BUILD },
      { name: "Toned", gender: Gender.MALE, category: PhysicalAppearanceCategory.BUILD },
      { name: "Lean", gender: Gender.MALE, category: PhysicalAppearanceCategory.BUILD },
      { name: "Bulked Up", gender: Gender.MALE, category: PhysicalAppearanceCategory.BUILD },
      { name: "Strong", gender: Gender.MALE, category: PhysicalAppearanceCategory.BUILD },
    
      // Demeanor/Presence
      { name: "Confident", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.DEMEANOR },
      { name: "Relaxed", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.DEMEANOR },
      { name: "Graceful", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.DEMEANOR },
      { name: "Poised", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.DEMEANOR },
      { name: "Commanding", gender: Gender.MALE, category: PhysicalAppearanceCategory.DEMEANOR },
      { name: "Calm", gender: Gender.MALE, category: PhysicalAppearanceCategory.DEMEANOR },
      { name: "Lively", gender: Gender.MALE, category: PhysicalAppearanceCategory.DEMEANOR },
      
      // Aesthetics
      { name: "Natural Look", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.AESTHETICS },
      { name: "Bold Makeup", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.AESTHETICS },
      { name: "Minimal Makeup", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.AESTHETICS },
      { name: "Light Scent", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.AESTHETICS },
      { name: "Fragrance", gender: Gender.FEMALE, category: PhysicalAppearanceCategory.AESTHETICS },
      { name: "Light Scent", gender: Gender.MALE, category: PhysicalAppearanceCategory.AESTHETICS },
      { name: "Fragrance", gender: Gender.MALE, category: PhysicalAppearanceCategory.AESTHETICS },
      { name: "Deep Tone", gender: Gender.MALE, category: PhysicalAppearanceCategory.AESTHETICS },
      { name: "Soft Tone", gender: Gender.MALE, category: PhysicalAppearanceCategory.AESTHETICS }
    ];
    await this.physicalAppearanceRepository.insertMany(physicalAppearances);
  }

  async getInterests() {
    const interests = await this.interestsRepository.find({});
    return interests
  }

  async getPhysicalAppearances(payload: GetPhysicalAppearanceDto) {
    let filter: FilterQuery<PhysicalAppearanceDocument> = {};
    if(payload?.category) filter = { ...filter, category: payload.category }
    if(payload?.gender) filter = { ...filter, gender: payload.gender }

    const physicalAppearances = await this.physicalAppearanceRepository.find(filter);
    return physicalAppearances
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

  async uploadVerificationSelfie(user: UserDocument, image: any): Promise<any> {
    try {
      const uploadedFile = await this.cloudinaryService.uploadFile(image);
      const url = uploadedFile?.url || "";

      if (!url) {
        throw new BadRequestException("Failed to upload selfie image");
      }

      return await this.usersRepository.findOneAndUpdate(
        { _id: user._id },
        {
          verificationSelfie: url,
          verificationStatus: 'pending',
          isVerified: false
        }
      );
    } catch (error) {
      ExceptionHelper.handleException(error);
    }
  }

  async uploadVoiceBio(user: UserDocument, audioFile: any, duration?: number): Promise<any> {
    try {
      const uploadedFile = await this.cloudinaryService.uploadFile(audioFile);
      const url = (uploadedFile?.secure_url || uploadedFile?.url || "").replace(/^http:\/\//i, "https://");

      if (!url) {
        throw new BadRequestException("Failed to upload voice bio");
      }

      return await this.usersRepository.findOneAndUpdate(
        { _id: user._id },
        {
          voiceBioUrl: url,
          voiceBioDuration: duration || 0
        }
      );
    } catch (error) {
      ExceptionHelper.handleException(error);
    }
  }

  async deleteVoiceBio(user: UserDocument): Promise<any> {
    try {
      return await this.usersRepository.findOneAndUpdate(
        { _id: user._id },
        {
          voiceBioUrl: null,
          voiceBioDuration: 0,
        }
      );
    } catch (error) {
      ExceptionHelper.handleException(error);
    }
  }
}

import {
  Injectable,
  Logger,
} from '@nestjs/common';
import { UserBlockRepository, UserInteractionRepository, UserMatchRepository } from '../repositories';
import { TransactionHelperService } from 'src/common/services';
import { convertToObjectId } from 'src/common/helpers/helpers';
import { ExceptionHelper } from 'src/common/helpers/error-handler';
import { OnboardingQuestionRepository, UsersRepository } from 'src/users/repositories';
import { UserDocument } from 'src/users/schemas';
import { Cron, CronExpression } from '@nestjs/schedule';
import { FindMatchesDto, InteractWithPotentialMatchDto, UserBlockDto } from '../dto';
import { IOnboardingResponseModel } from 'src/users/interfaces';
import { Gender } from 'src/users/enums';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { UPDATE_USER_MATCH_STATS_EVENT } from 'src/common/constants';
import { IUserUpdateMatchStatEvent } from '../interfaces';
import { UsersService } from 'src/users/services';

@Injectable()
export class MatchService {
  protected readonly logger = new Logger(MatchService.name);

  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly usersService: UsersService,
    private readonly userMatchRepository: UserMatchRepository,
    private readonly userBlockRepository: UserBlockRepository,
    private readonly userInteractionRepository: UserInteractionRepository,
    private readonly onboardingQuestionRepository: OnboardingQuestionRepository,
    private readonly transactionHelperService: TransactionHelperService,
    private eventEmitter: EventEmitter2
  ) {}

  async findMatches(userDoc: UserDocument, options: FindMatchesDto) {
    try {
      const userId = userDoc._id.toString();
  
      // Get blocked users (both directions)
      const blockedUsers = await this.userBlockRepository.findWithDistinct({
        $or: [
          { blockedBy: userId },
          { blockedUser: userId }
        ]
      }, 'blockedUser');
  
      // Get users already interacted with
      // const interactedUsers = await this.userInteractionRepository.findWithDistinct({
      //   fromUserId: userId
      // }, 'toUserId');
  
      const matches = await this.userMatchRepository.findMatches(userDoc, options, blockedUsers)
      return matches;
    } catch (error) {
      ExceptionHelper.handleException(error);
    }
  }

  private async calculateMatchScore(user1: UserDocument, user2: UserDocument): Promise<{
    total: number;
    interestScore: number;
    questionScore: number;
    distanceScore: number;
    popularityBoost: number;
    activityScore: number;
  }> {
    const interestScore = this.calculateInterestScore(user1, user2);
    const distanceScore = this.calculateDistanceScore(user1, user2);

    // const questionScore = await this.calculateQuestionCompatibility(user1.onboardingResponses, user2.onboardingResponses);
    // const popularityScore = await this.calculatePopularityScore(user2._id.toString());
    // const activityScore = await this.calculateActivityScore(user2._id.toString());

    const [questionScore, popularityScore, activityScore] = await Promise.all([
      this.calculateQuestionCompatibility(user1.onboardingResponses, user2.onboardingResponses),
      this.calculatePopularityScore(user2._id.toString()),
      this.calculateActivityScore(user2._id.toString())
    ]);

    const baseScore = questionScore + distanceScore + popularityScore;
    const finalScore = baseScore * (1 + popularityScore + activityScore)

    return {
      total: finalScore,
      interestScore,
      questionScore,
      distanceScore,
      popularityBoost: popularityScore,
      activityScore
    };
  }

  private async calculateQuestionCompatibility(
    responses1: IOnboardingResponseModel[],
    responses2: IOnboardingResponseModel[]
  ): Promise<number> {
    let totalScore = 0;
    let totalWeight = 0;

    const questions = await this.onboardingQuestionRepository.find({});

    for (const response1 of responses1) {
      const response2 = responses2.find(r => 
        r._id.toString() === response1._id.toString()
      );

      if (response2) {
        const question = questions.find(x => x._id.toString() === response1._id.toString());
        const weight = question.weightage;
        totalWeight += weight;

        if (response1.answer === response2.answer) {
          totalScore += weight;
        }
      }
    }

    return totalWeight > 0 ? (totalScore / totalWeight) * 50 : 0;
  }

  private calculateDistance(location1: any, location2: any): number {
    const R = 6371; // Earth's radius in kilometers
    const lat1 = location1.coordinates[1] * Math.PI / 180;
    const lat2 = location2.coordinates[1] * Math.PI / 180;
    const dLat = (lat2 - lat1);
    const dLon = (location2.coordinates[0] - location1.coordinates[0]) * Math.PI / 180;

    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1) * Math.cos(lat2) * 
              Math.sin(dLon/2) * Math.sin(dLon/2);
    
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  }

  // Cron job to update match scores - runs every 4 hours
  @Cron(CronExpression.EVERY_4_HOURS)
  async updateAllMatchScores() {
    const batchSize = 100;
    let skip = 0;
    
    while (true) {
      const users = await this.usersRepository
        .findWithOptions({ hasCompletedProfile: true, location: { $ne: null } }, { skip, limit: batchSize});

      if (users.length === 0) break;

      await Promise.all(users.map(user => this.updateUserMatchScores(user._id)));
      skip += batchSize;
    }

    // Add cleanup of old interactions
    const oneMonthAgo = new Date();
    oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
    
    await this.userInteractionRepository.deleteMany({
      isMatch: false,
      createdAt: { $lt: oneMonthAgo }
    });
  }

  // Update match scores for a single user
  async updateUserMatchScores(userId: string) {
    const user = await this.usersRepository.findById(userId.toString());
    if (!user || !user.hasCompletedProfile) return;

    // Find potential matches within the maximum distance
    const potentialMatches = await this.usersRepository.findWithOptions({
      _id: { $ne: userId },
      hasCompletedProfile: true,
      gender: user.gender === Gender.MALE ? Gender.FEMALE : Gender.MALE,
      location: {
        $near: {
          $geometry: user.location,
          $maxDistance: 100000 // 100km max for initial matching
        }
      }
    }, { limit: 500 });

    const matchScores = await Promise.all(
      potentialMatches.map(async match => {
        const score = await this.calculateMatchScore(user, match);

        return {
          userId: convertToObjectId(user._id.toString()),
          matchUserId: convertToObjectId(match._id.toString()),
          matchScore: score.total,
          interestOverlap: score.interestScore,
          questionCompatibility: score.questionScore,
          lastCalculated: new Date()
        };
      })
    );

    // Use bulk operations for better performance
    const bulkOps = matchScores.map(score => {
     return {
      updateOne: {
        filter: { 
          userId: score.userId,
          matchUserId: score.matchUserId
        },
        update: { $set: score },
        upsert: true
      }}
    });
    
    await this.userMatchRepository.bulkWrite(bulkOps);
  }

  private calculateDistanceScore(user1: UserDocument, user2: UserDocument) {
    const distanceInKm = this.calculateDistance(user1.location, user2.location);
    const distanceScore = Math.max(0, (100 - distanceInKm) / 100) * 20;
    return distanceScore;
  }

  private calculateInterestScore(user1: UserDocument, user2: UserDocument) {
    const commonInterests = user1.interests.filter(interest => 
      user2.interests.includes(interest)
    );
    const interestScore = (commonInterests.length / Math.max(user1.interests.length, 1)) * 30;
    return interestScore;
  }

  // Calculate user activity score
  private async calculateActivityScore(userId: string): Promise<number> {
    const lastWeek = new Date();
    lastWeek.setDate(lastWeek.getDate() - 7);

    const recentActivity = await this.userInteractionRepository.countDocuments({
      fromUserId: convertToObjectId(userId),
      createdAt: { $gte: lastWeek }
    });

    return Math.min(recentActivity / 50, 1); // Cap at 1.0
  }

  private async calculatePopularityScore(userId: string): Promise<number> {
    const [likes, dislikes] = await Promise.all([
      this.userInteractionRepository.countDocuments({
        toUserId: convertToObjectId(userId),
        interactionType: { $in: ['like', 'superlike'] }
      }),
      this.userInteractionRepository.countDocuments({
        toUserId: convertToObjectId(userId),
        interactionType: 'dislike'
      })
    ]);

    const totalInteractions = likes + dislikes;
    if (totalInteractions < 10) return 0; // Not enough data

    return likes / totalInteractions;
  }

  async handleUserInteraction(user: UserDocument, payload: InteractWithPotentialMatchDto) {
    try {
      const { interactionType } = payload;
      // Check for blocks
      const targetUserId  = convertToObjectId(payload.targetUserId);

      const isBlocked = await this.userBlockRepository.findDoc({
        $or: [
          { blockedBy: user._id, blockedUser: targetUserId },
          { blockedBy: targetUserId, blockedUser:  user._id }
        ]
      });
      if (isBlocked) throw new Error('Cannot interact with blocked user');

      const existingInteraction = await this.userInteractionRepository.findDoc({
        fromUserId: user._id,
        toUserId: targetUserId
      });
      
      if (!existingInteraction) {
          // Create interaction
        const interaction = await this.userInteractionRepository.create({
          fromUserId: user._id,
          toUserId: targetUserId,
          interactionType
        });
      }     

      // Check for mutual like
      if (interactionType === 'like' || interactionType === 'superlike') {
        const mutualInteraction = await this.userInteractionRepository.findDoc({
          fromUserId: targetUserId,
          toUserId: user._id,
          interactionType: { $in: ['like', 'superlike'] }
        });

        if (mutualInteraction) {
            await this.userInteractionRepository.updateMany(
              {
                $or: [
                  { fromUserId: user._id, toUserId: targetUserId },
                  { fromUserId: targetUserId, toUserId: user._id }
                ]
              },
              {
                isMatch: true,
                matchedAt: new Date()
              }
            );

            const token = await this.usersService.generateRtmToken(user);

            return { isMatch: true, token }
        }
      }

      const eventData: IUserUpdateMatchStatEvent = {
        userId: user._id.toString(),
        targetUserId: targetUserId.toString()
      };
      this.eventEmitter.emit(UPDATE_USER_MATCH_STATS_EVENT, eventData);

      return { isMatch: false, token: null };
    } catch (error) {
      this.logger.error(error);
      ExceptionHelper.handleException(error);
    }
  }

  async toggleUserBlock(user: UserDocument, payload: UserBlockDto) {
    try {
      const { targetUserId, reason } = payload;
      // Check for blocks
      const _targetUserId  = convertToObjectId(payload.targetUserId);

      await this.usersRepository.findOne({ _id: _targetUserId });

      const existingBlock = await this.userBlockRepository.findDoc({
        $or: [
          { blockedBy: user._id, blockedUser: targetUserId },
          { blockedBy: targetUserId, blockedUser:  user._id }
        ]
      });

      if (existingBlock) {
        await this.userBlockRepository.findOneAndDelete(existingBlock._id);
        return { message: 'User unblocked successfully.' };
      }

      await this.userInteractionRepository.deleteMany({
        $or: [
          { fromUserId: user._id, toUserId: _targetUserId },
          { fromUserId: _targetUserId, toUserId: user._id }
        ]
      });
  
      // Block the user if no block exists
      await this.userBlockRepository.create({
        blockedBy: user._id, reason,
        blockedUser: _targetUserId,
      });

      return { message: 'User blocked successfully.' };
    } catch (error) {
      this.logger.error(error);
      ExceptionHelper.handleException(error);
    }
  }

  @OnEvent(UPDATE_USER_MATCH_STATS_EVENT)
  async handUserUpdateMatchStatEvent(event: IUserUpdateMatchStatEvent) {
    try {
      this.logger.log("handling UPDATE_USER_MATCH_STATS_EVENT")
      if(event.userId) {
        await this.updateUserMatchScores(event.userId);
      }
      if(event.targetUserId) {
        await this.updateUserMatchScores(event.targetUserId);
      }
    } catch(error) {
      this.logger.error(error);
    }
  }

  // Block a user
  async blockUser(blockedBy: string, blockedUser: string, reason?: string) {
    // Remove any existing matches
    await this.userInteractionRepository.deleteMany({
      $or: [
        { fromUserId: blockedBy, toUserId: blockedUser },
        { fromUserId: blockedUser, toUserId: blockedBy }
      ]
    });

    // Create block
    return this.userBlockRepository.create({
      blockedBy: convertToObjectId(blockedBy),
      blockedUser: convertToObjectId(blockedUser),
      reason
    });
  }

  /**
   * Create automatic match for blind date participants
   */
  async createBlindDateMatch(userId1: string, userId2: string, blindDateId: string) {
    try {
      const user1Id = convertToObjectId(userId1);
      const user2Id = convertToObjectId(userId2);

      // Create mutual interactions marked as blind date match
      await this.userInteractionRepository.create({
        fromUserId: user1Id,
        toUserId: user2Id,
        interactionType: 'like',
        isMatch: true,
        matchedAt: new Date(),
        isBlindDateMatch: true,
        blindDateId: convertToObjectId(blindDateId)
      });

      await this.userInteractionRepository.create({
        fromUserId: user2Id,
        toUserId: user1Id,
        interactionType: 'like',
        isMatch: true,
        matchedAt: new Date(),
        isBlindDateMatch: true,
        blindDateId: convertToObjectId(blindDateId)
      });

      this.logger.log(`Created blind date match between ${userId1} and ${userId2}`);
      return true;
    } catch (error) {
      this.logger.error(`Failed to create blind date match: ${error.message}`);
      throw error;
    }
  }

  // Admin methods
  async getTotalMatches() {
    return await this.userInteractionRepository.countDocuments({ isMatch: true });
  }

  async getActiveMatches() {
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
    
    return await this.userInteractionRepository.countDocuments({
      isMatch: true,
      matchedAt: { $gte: oneWeekAgo }
    });
  }

  async getUsersWhoLikedMe(userDoc: UserDocument, options: FindMatchesDto) {
    try {
      const userId = userDoc._id.toString();
      const { page = 1, limit = 10 } = options;
      const skip = (Number(page) - 1) * Number(limit);

      // Get users who liked me but I haven't interacted with yet
      const interactions = await this.userInteractionRepository.findWithOptions(
        {
          toUserId: convertToObjectId(userId),
          interactionType: { $in: ['like', 'superlike'] },
          isMatch: false // Only non-matched likes
        },
        {
          skip,
          limit: Number(limit),
          sort: { createdAt: -1 },
          populate: {
            path: 'fromUserId',
            select: 'firstName age pictures location interests'
          }
        }
      );

      const users = interactions.map(interaction => {
        const user = interaction.fromUserId as any;
        return {
          _id: user._id,
          profile: {
            firstName: user.firstName,
            age: user.age,
            pictures: user.pictures || [],
            interests: user.interests || []
          },
          distance: this.calculateDistance(userDoc.location, user.location),
          matchScore: Math.floor(Math.random() * 100), // Placeholder
          isLikedByMe: false,
          likedAt: interaction.createdAt,
          interactionType: interaction.interactionType
        };
      });

      return {
        data: users,
        pagination: {
          page,
          limit,
          total: await this.userInteractionRepository.countDocuments({
            toUserId: convertToObjectId(userId),
            interactionType: { $in: ['like', 'superlike'] },
            isMatch: false
          })
        }
      };
    } catch (error) {
      ExceptionHelper.handleException(error);
    }
  }

  async getUsersILiked(userDoc: UserDocument, options: FindMatchesDto) {
    try {
      const userId = userDoc._id.toString();
      const { page = 1, limit = 10 } = options;
      const skip = (Number(page) - 1) * Number(limit);

      // Get users I liked
      const interactions = await this.userInteractionRepository.findWithOptions(
        {
          fromUserId: convertToObjectId(userId),
          interactionType: { $in: ['like', 'superlike'] }
        },
        {
          skip,
          limit: Number(limit),
          sort: { createdAt: -1 },
          populate: {
            path: 'toUserId',
            select: 'firstName age pictures location interests'
          }
        }
      );

      const users = interactions.map(interaction => {
        const user = interaction.toUserId as any;
        return {
          _id: user._id,
          profile: {
            firstName: user.firstName,
            age: user.age,
            pictures: user.pictures || [],
            interests: user.interests || []
          },
          distance: this.calculateDistance(userDoc.location, user.location),
          matchScore: Math.floor(Math.random() * 100), // Placeholder
          isLikedByMe: true,
          likedAt: interaction.createdAt,
          interactionType: interaction.interactionType,
          isMatch: interaction.isMatch
        };
      });

      return {
        data: users,
        pagination: {
          page,
          limit,
          total: await this.userInteractionRepository.countDocuments({
            fromUserId: convertToObjectId(userId),
            interactionType: { $in: ['like', 'superlike'] }
          })
        }
      };
    } catch (error) {
      ExceptionHelper.handleException(error);
    }
  }
}

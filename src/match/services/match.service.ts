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
import { FindMatchesDto, InteractWithPotentialMatchDto } from '../dto';
import { IOnboardingResponses } from 'src/users/interfaces';

@Injectable()
export class MatchService {
  protected readonly logger = new Logger(MatchService.name);

  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly userMatchRepository: UserMatchRepository,
    private readonly userBlockRepository: UserBlockRepository,
    private readonly userInteractionRepository: UserInteractionRepository,
    private readonly onboardingQuestionRepository: OnboardingQuestionRepository,
    private readonly transactionHelperService: TransactionHelperService,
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
      const interactedUsers = await this.userInteractionRepository.findWithDistinct({
        fromUserId: userId
      }, 'toUserId');
  
      const matches = await this.userMatchRepository.findMatches(userDoc, options, blockedUsers, interactedUsers)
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
    responses1: IOnboardingResponses[],
    responses2: IOnboardingResponses[]
  ): Promise<number> {
    let totalScore = 0;
    let totalWeight = 0;

    for (const response1 of responses1) {
      const response2 = responses2.find(r => 
        r.questionId.toString() === response1.questionId.toString()
      );

      if (response2) {
        const question = await this.onboardingQuestionRepository.findById(response1.questionId.toString());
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
        .findWithOptions({ hasCompletedProfile: true }, { skip, limit: batchSize});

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
      // gender: user.preferredGender,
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
          userId: user._id,
          matchUserId: match._id,
          matchScore: score.total,
          interestOverlap: score.interestScore,
          questionCompatibility: score.questionScore,
          lastCalculated: new Date()
        };
      })
    );

    // Use bulk operations for better performance
    const bulkOps = matchScores.map(score => ({
      updateOne: {
        filter: { 
          userId: score.userId,
          matchUserId: score.matchUserId
        },
        update: { $set: score },
        upsert: true
      }
    }));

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
    const { interactionType } = payload;
    // Check for blocks
    const targetUserId  = convertToObjectId(payload.targetUserId);

    const isBlocked = await this.userBlockRepository.findOne({
      $or: [
        { blockedBy: user._id, blockedUser: targetUserId },
        { blockedBy: targetUserId, blockedUser:  user._id }
      ]
    });
    if (isBlocked) throw new Error('Cannot interact with blocked user');

    // Create interaction
    const interaction = await this.userInteractionRepository.create({
      fromUserId: user._id,
      toUserId: targetUserId,
      interactionType
    });

    // Check for mutual like
    if (interactionType === 'like' || interactionType === 'superlike') {
      const mutualInteraction = await this.userInteractionRepository.findOne({
        fromUserId: targetUserId,
        toUserId: user._id,
        interactionType: { $in: ['like', 'superlike'] }
      });

      if (mutualInteraction) {
        // Create match
        await Promise.all([
          this.userInteractionRepository.updateMany(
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
          ),
          // Update user stats
          this.updateUserMatchScores(user._id.toString()),
          this.updateUserMatchScores(targetUserId.toString())
        ]);
      }
    }

    return interaction;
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
}

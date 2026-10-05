import {
  BadRequestException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { UserBlockRepository, UserInteractionRepository, UserMatchRepository, UserReportRepository } from '../repositories';
import { TransactionHelperService } from 'src/common/services';
import { convertToObjectId } from 'src/common/helpers/helpers';
import { ExceptionHelper } from 'src/common/helpers/error-handler';
import { OnboardingQuestionRepository, UsersRepository } from 'src/users/repositories';
import { UserDocument } from 'src/users/schemas';
import { Cron, CronExpression } from '@nestjs/schedule';
import { FindMatchesDto, InteractWithPotentialMatchDto, UserBlockDto, UserReportDto } from '../dto';
import { IOnboardingResponseModel } from 'src/users/interfaces';
import { Gender } from 'src/users/enums';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { UPDATE_USER_MATCH_STATS_EVENT } from 'src/common/constants';
import { IUserUpdateMatchStatEvent } from '../interfaces';
import { UsersService } from 'src/users/services';
import { SubscriptionService } from 'src/subscription/services/subscription.service';

@Injectable()
export class MatchService {
  protected readonly logger = new Logger(MatchService.name);

  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly usersService: UsersService,
    private readonly userMatchRepository: UserMatchRepository,
    private readonly userBlockRepository: UserBlockRepository,
    private readonly userReportRepository: UserReportRepository,
    private readonly userInteractionRepository: UserInteractionRepository,
    private readonly onboardingQuestionRepository: OnboardingQuestionRepository,
    private readonly transactionHelperService: TransactionHelperService,
    private readonly subscriptionService: SubscriptionService,
    private eventEmitter: EventEmitter2
  ) { }

  async findMatches(userDoc: UserDocument, options: FindMatchesDto) {
    try {
      const userId = userDoc._id.toString();
      this.logger.log(`findMatches called for user: ${userId}, matchType: ${options.matchType}`);

      // Get blocked users (both directions)
      const blockedUsers = await this.userBlockRepository.findWithDistinct({
        $or: [
          { blockedBy: userId },
          { blockedUser: userId }
        ]
      }, 'blockedUser');

      this.logger.log(`Blocked users: ${blockedUsers.length}`);

      // Check if user has any pre-calculated matches
      const hasExistingMatches = await this.userMatchRepository.hasMatchesForUser(userId);

      if (!hasExistingMatches) {
        this.logger.log(`No existing UserMatch records for user ${userId}. Calculating matches on-demand...`);
        await this.updateUserMatchScores(userId);
        this.logger.log(`On-demand match calculation completed for user ${userId}`);
      }

      const matches = await this.userMatchRepository.findMatches(userDoc, options, blockedUsers)
      this.logger.log(`findMatches result: ${JSON.stringify(matches.metadata)}`);
      return matches;
    } catch (error) {
      this.logger.error(`Error in findMatches: ${error.message}`);
      ExceptionHelper.handleException(error);
    }
  }

  private async calculateMatchScore(user1: UserDocument, user2: UserDocument, cachedQuestions: any[] = []): Promise<{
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
      this.calculateQuestionCompatibility(user1.onboardingResponses, user2.onboardingResponses, cachedQuestions),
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
    responses2: IOnboardingResponseModel[],
    questions: any[] // pre-fetched to avoid N+1
  ): Promise<number> {
    let totalScore = 0;
    let totalWeight = 0;

    for (const response1 of responses1) {
      const response2 = responses2.find(r =>
        r._id.toString() === response1._id.toString()
      );

      if (response2) {
        const question = questions.find(x => x._id.toString() === response1._id.toString());
        const weight = question?.weightage ?? 1;
        totalWeight += weight;

        if (response1.answer === response2.answer) {
          totalScore += weight;
        }
      }
    }

    return totalWeight > 0 ? (totalScore / totalWeight) * 50 : 0;
  }

  private calculateDistance(location1: any, location2: any): number {
    if (!location1?.coordinates?.length || !location2?.coordinates?.length ||
        location1.coordinates.length < 2 || location2.coordinates.length < 2) {
      return 0;
    }
    const R = 6371; // Earth's radius in kilometers
    const lat1 = location1.coordinates[1] * Math.PI / 180;
    const lat2 = location2.coordinates[1] * Math.PI / 180;
    const dLat = (lat2 - lat1);
    const dLon = (location2.coordinates[0] - location1.coordinates[0]) * Math.PI / 180;

    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1) * Math.cos(lat2) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  // Cron job to update match scores - runs every 4 hours
  @Cron(CronExpression.EVERY_4_HOURS)
  async updateAllMatchScores() {
    const batchSize = 100;
    let skip = 0;

    while (true) {
      const users = await this.usersRepository
        .findWithOptions({ hasCompletedProfile: true, location: { $ne: null } }, { skip, limit: batchSize });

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
    this.logger.log(`updateUserMatchScores called for user: ${userId}`);

    const user = await this.usersRepository.findById(userId.toString());
    if (!user || !user.hasCompletedProfile) {
      this.logger.log(`User ${userId} not found or profile incomplete. Skipping.`);
      return;
    }

    this.logger.log(`User gender: ${user.gender}, looking for: ${user.gender === Gender.MALE ? Gender.FEMALE : Gender.MALE}`);
    this.logger.log(`User location: ${JSON.stringify(user.location)}`);

    // Find potential matches for initial matching (relaxed location constraint to allow searching anywhere)
    const potentialMatches = await this.usersRepository.findWithOptions({
      _id: { $ne: userId },
      hasCompletedProfile: true,
      gender: user.gender === Gender.MALE ? Gender.FEMALE : Gender.MALE,
    }, { limit: 500 });

    this.logger.log(`Found ${potentialMatches.length} potential matches for user ${userId}`);

    if (potentialMatches.length === 0) {
      this.logger.log(`No potential matches found. Checking if there are any users with opposite gender...`);
      const oppositeGenderCount = await this.usersRepository.countDocuments({
        _id: { $ne: userId },
        hasCompletedProfile: true,
        gender: user.gender === Gender.MALE ? Gender.FEMALE : Gender.MALE
      });
      this.logger.log(`Users with opposite gender and completed profile: ${oppositeGenderCount}`);
      return;
    }

    // Fetch questions ONCE before loop — eliminates N+1 (was 500 DB calls per user)
    const allQuestions = await this.onboardingQuestionRepository.find({});

    const matchScores = await Promise.all(
      potentialMatches.map(async match => {
        const score = await this.calculateMatchScore(user, match, allQuestions);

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

    this.logger.log(`Calculated ${matchScores.length} match scores`);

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
        }
      }
    });

    const bulkResult = await this.userMatchRepository.bulkWrite(bulkOps);
    this.logger.log(`Bulk write result: ${JSON.stringify({ upserted: bulkResult.upsertedCount, modified: bulkResult.modifiedCount })}`);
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
      const targetUserId = convertToObjectId(payload.targetUserId);

      const isBlocked = await this.userBlockRepository.findDoc({
        $or: [
          { blockedBy: user._id, blockedUser: targetUserId },
          { blockedBy: targetUserId, blockedUser: user._id }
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
          interactionType,
          comment: payload.comment || null,
        });
      } else if (payload.comment) {
        await this.userInteractionRepository.updateOne(
          { _id: existingInteraction._id },
          { comment: payload.comment, interactionType }
        );
      }

      // Check for mutual like
      if (interactionType === 'like' || interactionType === 'superlike') {
        const mutualInteraction = await this.userInteractionRepository.findDoc({
          fromUserId: targetUserId,
          toUserId: user._id,
          interactionType: { $in: ['like', 'superlike'] }
        });

        const targetUser = await this.usersService.findById(targetUserId.toString());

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

          if (targetUser) {
            this.eventEmitter.emit('match.new', { userId: user._id.toString(), matchUserName: targetUser.firstName });
            this.eventEmitter.emit('match.new', { userId: targetUserId.toString(), matchUserName: user.firstName });
          }

          return { isMatch: true, token }
        } else {
          if (targetUser) {
            this.eventEmitter.emit('profile.liked', {
              userId: targetUserId.toString(),
              likerName: user.firstName,
              comment: payload.comment || null,
            });
          }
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
      const _targetUserId = convertToObjectId(payload.targetUserId);

      await this.usersRepository.findOne({ _id: _targetUserId });

      const existingBlock = await this.userBlockRepository.findDoc({
        $or: [
          { blockedBy: user._id, blockedUser: targetUserId },
          { blockedBy: targetUserId, blockedUser: user._id }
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

  async reportMatch(user: UserDocument, payload: UserReportDto): Promise<{ message: string; report: unknown }> {
    try {
      const targetUserId = convertToObjectId(payload.targetUserId);

      if (user._id.toString() === targetUserId.toString()) {
        throw new BadRequestException('You cannot report yourself');
      }

      await this.usersRepository.findOne({ _id: targetUserId });

      const matchedInteraction = await this.userInteractionRepository.findDoc({
        $or: [
          { fromUserId: user._id, toUserId: targetUserId, isMatch: true },
          { fromUserId: targetUserId, toUserId: user._id, isMatch: true }
        ]
      });

      if (!matchedInteraction) {
        throw new BadRequestException('You can only report an active match');
      }

      const existingReport = await this.userReportRepository.findDoc({
        reportedBy: user._id,
        reportedUser: targetUserId
      });

      if (existingReport) {
        const report = await this.userReportRepository.findOneAndUpdate(
          { _id: existingReport._id },
          {
            reason: payload.reason,
            description: payload.description ?? '',
            status: 'pending'
          }
        );

        return { message: 'Report updated successfully.', report };
      }

      const report = await this.userReportRepository.create({
        reportedBy: user._id,
        reportedUser: targetUserId,
        reason: payload.reason,
        description: payload.description ?? '',
        status: 'pending'
      });

      return { message: 'Report submitted successfully.', report };
    } catch (error) {
      this.logger.error(error);
      ExceptionHelper.handleException(error);
    }
  }

  @OnEvent(UPDATE_USER_MATCH_STATS_EVENT)
  async handUserUpdateMatchStatEvent(event: IUserUpdateMatchStatEvent) {
    try {
      this.logger.log("handling UPDATE_USER_MATCH_STATS_EVENT")
      if (event.userId) {
        await this.updateUserMatchScores(event.userId);
      }
      if (event.targetUserId) {
        await this.updateUserMatchScores(event.targetUserId);
      }
    } catch (error) {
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

  async adminMatchUsers(userId1: string, userId2: string) {
    this.logger.log(`Admin matching users: ${userId1} and ${userId2}`);
    return this.transactionHelperService.runTransaction(async (session) => {
      const [user1, user2] = await Promise.all([
        this.usersRepository.findById(userId1),
        this.usersRepository.findById(userId2)
      ]);

      if (!user1 || !user2) throw new Error('One or both users not found');

      this.logger.log(`Users found: ${user1.firstName} and ${user2.firstName}`);

      const interaction1 = await this.userInteractionRepository.findDoc({
        fromUserId: convertToObjectId(userId1),
        toUserId: convertToObjectId(userId2)
      });

      const interaction2 = await this.userInteractionRepository.findDoc({
        fromUserId: convertToObjectId(userId2),
        toUserId: convertToObjectId(userId1)
      });

      this.logger.log(`Existing interactions - user1->user2: ${!!interaction1}, user2->user1: ${!!interaction2}`);

      if (interaction1) {
        await this.userInteractionRepository.updateOne(
          { fromUserId: convertToObjectId(userId1), toUserId: convertToObjectId(userId2) },
          { $set: { interactionType: 'like', isMatch: true, matchedAt: new Date() } },
          session
        );
        this.logger.log('Updated interaction1');
      } else {
        await this.userInteractionRepository.create(
          { fromUserId: convertToObjectId(userId1), toUserId: convertToObjectId(userId2), interactionType: 'like', isMatch: true, matchedAt: new Date() },
          session
        );
        this.logger.log('Created interaction1');
      }

      if (interaction2) {
        await this.userInteractionRepository.updateOne(
          { fromUserId: convertToObjectId(userId2), toUserId: convertToObjectId(userId1) },
          { $set: { interactionType: 'like', isMatch: true, matchedAt: new Date() } },
          session
        );
        this.logger.log('Updated interaction2');
      } else {
        await this.userInteractionRepository.create(
          { fromUserId: convertToObjectId(userId2), toUserId: convertToObjectId(userId1), interactionType: 'like', isMatch: true, matchedAt: new Date() },
          session
        );
        this.logger.log('Created interaction2');
      }

      // Create/update UserMatch entries for both directions
      this.logger.log('Calculating match score...');
      const matchScore = await this.calculateMatchScore(user1, user2);
      this.logger.log(`Match score calculated: ${matchScore.total}`);

      // Ensure match score is at least 1 for admin matches
      const finalMatchScore = matchScore.total > 0 ? matchScore.total : 1;

      // Check if UserMatch entries exist
      const existingMatch1 = await this.userMatchRepository.findDoc({
        userId: convertToObjectId(userId1),
        matchUserId: convertToObjectId(userId2)
      });

      const existingMatch2 = await this.userMatchRepository.findDoc({
        userId: convertToObjectId(userId2),
        matchUserId: convertToObjectId(userId1)
      });

      this.logger.log(`Existing UserMatch - user1->user2: ${!!existingMatch1}, user2->user1: ${!!existingMatch2}`);

      if (existingMatch1) {
        await this.userMatchRepository.updateOne(
          { userId: convertToObjectId(userId1), matchUserId: convertToObjectId(userId2) },
          {
            $set: {
              matchScore: finalMatchScore,
              interestOverlap: matchScore.interestScore,
              questionCompatibility: matchScore.questionScore,
              lastCalculated: new Date()
            }
          },
          session
        );
        this.logger.log('Updated UserMatch1');
      } else {
        await this.userMatchRepository.create(
          {
            userId: convertToObjectId(userId1),
            matchUserId: convertToObjectId(userId2),
            matchScore: finalMatchScore,
            interestOverlap: matchScore.interestScore,
            questionCompatibility: matchScore.questionScore,
            lastCalculated: new Date()
          },
          session
        );
        this.logger.log('Created UserMatch1');
      }

      if (existingMatch2) {
        await this.userMatchRepository.updateOne(
          { userId: convertToObjectId(userId2), matchUserId: convertToObjectId(userId1) },
          {
            $set: {
              matchScore: finalMatchScore,
              interestOverlap: matchScore.interestScore,
              questionCompatibility: matchScore.questionScore,
              lastCalculated: new Date()
            }
          },
          session
        );
        this.logger.log('Updated UserMatch2');
      } else {
        await this.userMatchRepository.create(
          {
            userId: convertToObjectId(userId2),
            matchUserId: convertToObjectId(userId1),
            matchScore: finalMatchScore,
            interestOverlap: matchScore.interestScore,
            questionCompatibility: matchScore.questionScore,
            lastCalculated: new Date()
          },
          session
        );
        this.logger.log('Created UserMatch2');
      }

      this.logger.log('Emitting match event');
      this.eventEmitter.emit(UPDATE_USER_MATCH_STATS_EVENT, {
        userId: userId1,
        targetUserId: userId2,
        isMatch: true
      } as IUserUpdateMatchStatEvent);

      this.logger.log('Admin match completed successfully');
      return { message: 'Users matched successfully' };
    });
  }

  async unmatchUser(user: UserDocument, targetUserId: string) {
    try {
      const _targetUserId = convertToObjectId(targetUserId);

      this.logger.log(`Unmatching user ${user._id} and ${targetUserId}`);

      // Delete mutual interactions
      await this.userInteractionRepository.deleteMany({
        $or: [
          { fromUserId: user._id, toUserId: _targetUserId },
          { fromUserId: _targetUserId, toUserId: user._id }
        ]
      });

      // Update match stats/events
      const eventData: IUserUpdateMatchStatEvent = {
        userId: user._id.toString(),
        targetUserId: targetUserId
      };
      this.eventEmitter.emit(UPDATE_USER_MATCH_STATS_EVENT, eventData);

      return { message: 'User unmatched successfully.' };
    } catch (error) {
      this.logger.error(error);
      ExceptionHelper.handleException(error);
    }
  }

  async getInboundLikes(userDoc: UserDocument, page = 1, limit = 20) {
    try {
      const userId = userDoc._id.toString();

      // Exclude blocked users (both directions)
      const blockedUsers = await this.userBlockRepository.findWithDistinct(
        {
          $or: [{ blockedBy: userId }, { blockedUser: userId }],
        },
        'blockedUser'
      );

      // Check VIP / subscription status
      let isVip = false;
      try {
        const subStatus = await this.subscriptionService.getUserSubscriptionStatus(userId);
        isVip = !!subStatus?.isActive;
      } catch (err) {
        this.logger.warn(`Could not fetch subscription status for user ${userId}: ${err.message}`);
      }

      const totalCount = await this.userInteractionRepository.countInboundLikes(userId, blockedUsers);
      const interactions = await this.userInteractionRepository.findInboundLikes(userId, page, limit, blockedUsers);

      const likes = interactions
        .map((interaction: any) => {
          const liker = interaction.fromUserId;
          if (!liker) return null;

          let age: number | null = null;
          if (liker.dob) {
            const birthDate = new Date(liker.dob);
            const ageDifMs = Date.now() - birthDate.getTime();
            const ageDate = new Date(ageDifMs);
            age = Math.abs(ageDate.getUTCFullYear() - 1970);
          }

          const primaryPhoto =
            liker.pictures && liker.pictures.length > 0 ? liker.pictures[0].url : null;
          const allPhotos = liker.pictures ? liker.pictures.map((p: any) => p.url) : [];

          if (!isVip) {
            // Free user: Mask name and details for teaser/paywall experience
            const maskedName = liker.firstName ? `${liker.firstName.charAt(0)}***` : 'Someone';
            return {
              id: interaction._id,
              userId: liker._id,
              name: maskedName,
              age: null,
              isVerified: liker.isVerified ?? false,
              photo: primaryPhoto,
              isBlurred: true,
              interactionType: interaction.interactionType,
              hasNote: !!interaction.comment,
              comment: null, // Hidden until VIP
              likedAt: interaction.createdAt,
            };
          }

          // VIP user: Full rich profile access
          return {
            id: interaction._id,
            userId: liker._id,
            name: liker.firstName,
            lastName: liker.lastName,
            age,
            isVerified: liker.isVerified ?? false,
            photo: primaryPhoto,
            photos: allPhotos,
            bio: liker.bio,
            address: liker.address,
            gender: liker.gender,
            isBlurred: false,
            interactionType: interaction.interactionType,
            hasNote: !!interaction.comment,
            comment: interaction.comment || null,
            voiceBioUrl: liker.voiceBioUrl || null,
            voiceBioDuration: liker.voiceBioDuration || 0,
            likedAt: interaction.createdAt,
          };
        })
        .filter(Boolean);

      return {
        isVip,
        totalCount,
        page,
        limit,
        likes,
      };
    } catch (error) {
      this.logger.error(`Error in getInboundLikes: ${error.message}`);
      ExceptionHelper.handleException(error);
    }
  }
}

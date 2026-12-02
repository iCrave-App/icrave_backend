import { convertToObjectId } from 'src/common/helpers/helpers';
import { Injectable, Logger, NotFoundException, BadRequestException, Body } from '@nestjs/common';
import axios from 'axios';
import { Types, Model } from 'mongoose';
import { InjectModel } from '@nestjs/mongoose';
import {
  CreateBlindDateRequestDto,
  SelectBlindDateMatchDto,
  ProvideDateDetailsDto,
  RateBlindDateDto,
  GetUserBlindatesDto
} from '../dto';
import { BlindDateStatus, BlindDateVenueType, DateType, MatchStatus } from '../enums';
import { UserMatchRepository, BlindDateRequestRepository, UserBlockRepository } from '../repositories';
import { AgoraProvider } from 'src/common/providers/agora.provider';
import { AgePreferenceType } from '../enums';
import { UserDocument } from 'src/users/schemas';
import { BlindDateRequestDocument, BlindDatePreferences, SpeedDateQueue, SpeedDateQueueDocument, SpeedDateSession, SpeedDateSessionDocument } from '../schemas';
import { ExceptionHelper } from 'src/common/helpers/error-handler';
import { PhysicalAppearanceRepository, UsersRepository } from 'src/users/repositories';
import { IOnboardingResponseModel, IOnboardingResponses } from 'src/users/interfaces';
import { OnboardingQuestionCategory } from 'src/users/enums';
import { NotificationsService } from 'src/notifications/notifications.service';
import { INotification } from 'src/notifications/interfaces';
import { NotificationType } from 'src/notifications/enums';
import { NotificationHelper } from 'src/notifications/notification.helper';
import { EmailService } from 'src/notifications/email.service';
import { IBlindDateCancelledEmail, IBlindDateConfirmationEmail, IBlindDatePotentialMatchEvent, IBlindDateReminderEmail } from '../interfaces';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { BLIND_DATE_POTENTIAL_MATCH_EVENT } from 'src/common/constants';
import { UsersService } from 'src/users/services';

@Injectable()
export class BlindDateService {
  private readonly logger = new Logger(BlindDateService.name);

  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly usersService: UsersService,
    private readonly userMatchRepository: UserMatchRepository,
    private readonly agoraProvider: AgoraProvider,
    private readonly physicalAppearanceRepository: PhysicalAppearanceRepository,
    private readonly notificationService: NotificationsService,
    private readonly emailService: EmailService,
    private readonly usersBlockRepository: UserBlockRepository,
    private eventEmitter: EventEmitter2,
    private readonly blindDateRequestRepository: BlindDateRequestRepository,
    private readonly notificationHelper: NotificationHelper,
    @InjectModel(SpeedDateQueue.name) private readonly speedDateQueueModel: Model<SpeedDateQueueDocument>,
    @InjectModel(SpeedDateSession.name) private readonly speedDateSessionModel: Model<SpeedDateSessionDocument>,
  ) { }

  async createBlindDateRequest(
    user: UserDocument,
    createDto: CreateBlindDateRequestDto
  ) {
    try {
      // Verify required fields
      // if (!createDto.dateType) {
      //   throw new BadRequestException('Date type is required');
      // }

      // // Verify payment
      // const paymentVerified = await this.paymentService.verifyPayment(
      //   createDto.transactionRef, 
      //   500 // $5.00 in cents
      // );

      // if (!paymentVerified) {
      //   throw new BadRequestException('Payment verification failed');
      // }

      // Determine preferences
      let preferences: BlindDatePreferences = {
        dateType: createDto.dateType, // Always include date type preference
        venueType: createDto?.venueType || [],
        // proposedDates: createDto.proposedDates || []
      };


      // Use provided preferences
      preferences = {
        ...preferences,
        maxDistance: user?.preferredDistance || 200,
        agePreferenceType: createDto.preferences.agePreferenceType,
        minAge: createDto.preferences.minAge,
        maxAge: createDto.preferences.maxAge,
        gender: createDto.preferences.gender,
        interests: createDto.preferences.interests || [],
        physicalAppearances: createDto.preferences.physicalAppearances || []
      };

      // Create new blind date request
      const blindDateRequest = await this.blindDateRequestRepository.create({
        requesterId: user._id,
        preferences: preferences,
        status: BlindDateStatus.PENDING,
      });


      // Queue up background job to find potential matches
      const eventData: IBlindDatePotentialMatchEvent = {
        blindDateRequestId: blindDateRequest._id.toString(),
      };
      this.eventEmitter.emit(BLIND_DATE_POTENTIAL_MATCH_EVENT, eventData);

      return blindDateRequest;
    } catch (error) {
      this.logger.error(error);
      ExceptionHelper.handleException(error);
    }
  }
  /**
   * Find suggested matches for blind date
   */
  @OnEvent(BLIND_DATE_POTENTIAL_MATCH_EVENT)
  private async findAndSuggestMatches(payload: IBlindDatePotentialMatchEvent) {
    const { blindDateRequestId } = payload;
    this.logger.log(`=== findAndSuggestMatches START for request: ${blindDateRequestId} ===`);

    try {
      const blindDateRequest = await this.blindDateRequestRepository.findById(blindDateRequestId);
      if (!blindDateRequest || blindDateRequest.status !== BlindDateStatus.PENDING) {
        this.logger.log(`Blind date request not found or not pending. Status: ${blindDateRequest?.status}`);
        return;
      }

      const user = await this.usersRepository.findById(blindDateRequest.requesterId.toString());
      if (!user) {
        this.logger.log(`User not found for requester: ${blindDateRequest.requesterId}`);
        return;
      }

      this.logger.log(`Finding potential matches for user: ${user._id}, preferences: ${JSON.stringify(blindDateRequest.preferences)}`);

      // Find potential matches
      const potentialMatches = await this.findPotentialBlindDateMatches(
        user,
        blindDateRequest.preferences
      );

      this.logger.log(`Found ${potentialMatches.length} potential matches`);

      const filter = { _id: convertToObjectId(blindDateRequestId) }

      // Use only top 5 matches with score above threshold
      const goodMatches = potentialMatches
        .filter(match => match.score > 20)
        .slice(0, 5);

      this.logger.log(`Good matches (score > 10): ${goodMatches.length}`);

      if (goodMatches.length > 0) {
        // Update blind date request with suggested matches
        const matches = goodMatches.map(match => ({
          userId: match.userId,
          score: match.score,
          status: BlindDateStatus.PENDING
        }));

        this.logger.log(`Updating blind date with ${matches.length} suggested matches`);

        await this.blindDateRequestRepository.findOneAndUpdate(filter, {
          suggestedMatches: matches,
          status: BlindDateStatus.MATCHES_SUGGESTED,
          matchesSuggestedAt: new Date()
        });

        this.logger.log(`Blind date updated to MATCHES_SUGGESTED`);

        // Send notifications (wrapped in try-catch to prevent notification failures from breaking the flow)
        try {
          const notification: INotification = {
            userId: user._id.toString(),
            title: "Blind Date Matches!",
            content: "You've been matched in a blind date! Want to reveal?",
            type: NotificationType.BLIND_DATE_MATCHES,
            entityId: blindDateRequestId
          };
          await this.notificationService.createNotification(notification);
          await this.notificationHelper.sendBlindDateNotification(notification);
          this.logger.log(`Notifications sent successfully`);
        } catch (notifError) {
          this.logger.warn(`Failed to send notification but match process continues: ${notifError.message}`);
        }
      } else {
        // No good matches found, need admin review
        this.logger.log(`No good matches found, setting status to NEEDS_REVIEW`);

        await this.blindDateRequestRepository.findOneAndUpdate(filter, {
          status: BlindDateStatus.NEEDS_REVIEW,
          adminNote: 'No suitable matches found automatically. Needs manual matching.'
        });

        // Notify user of delay (wrapped in try-catch)
        try {
          const notification: INotification = {
            userId: user._id.toString(),
            title: "Blind Date Request Received",
            content: "We are working on finding your perfect blind date match. This may take a little extra time.",
            type: NotificationType.BLIND_DATE_IN_REVIEW,
            entityId: blindDateRequestId
          };
          await this.notificationService.createNotification(notification);
          await this.notificationHelper.sendBlindDateNotification(notification);
        } catch (notifError) {
          this.logger.warn(`Failed to send notification: ${notifError.message}`);
        }

        // TODO: Notify admins about manual matching needed
      }

      this.logger.log(`=== findAndSuggestMatches END for request: ${blindDateRequestId} ===`);
    } catch (error) {
      this.logger.error(`Error in findAndSuggestMatches: ${error.message}`);
      this.logger.error(error.stack);
    }
  }

  private async findPotentialBlindDateMatches(
    user: UserDocument,
    preferences: BlindDatePreferences
  ) {
    try {
      // Get blocked users (both directions)
      const blockedUserIds = await this.usersBlockRepository.getBlockedUserIds(user._id);

      // Calculate age range based on preference type
      const ageFilter = this.buildAgeFilterFromPreferences(preferences, user);

      // Find existing matches in the system for pre-scoring
      const existingMatches = await this.blindDateRequestRepository.findPotentialMatchesForUser(
        user._id.toString(), { minMatchScore: 60, limit: 100 }
      );

      // Extract match user IDs to fetch full profiles 
      const matchUserIds = existingMatches.map(match => match.userId.toString());

      // Build physical appearance filter
      const physicalAppearanceFilter = await this.buildPhysicalAppearanceFilter(preferences);

      // Auto-detect opposite gender if not specified
      let targetGender = preferences.gender;
      if (!targetGender) {
        // If user is male, look for female and vice versa
        targetGender = user.gender === 'male' ? 'female' : 'male';
        this.logger.log(`Gender not specified in preferences, auto-detecting opposite: ${targetGender}`);
      }

      // Get complete user profiles for potential matches with distance filtering
      const matchProfiles = await this.usersRepository.findPotentialMatches({
        ids: matchUserIds,
        userId: user._id,
        blockedUserIds,
        gender: targetGender,
        ageFilter,
        physicalAppearanceFilter,
        dateTypeIds: preferences.dateType ? [preferences.dateType] : [],
        interestIds: preferences.interests || [],
        // Distance-based filtering
        userLocation: user.location,
        maxDistance: user?.preferredDistance || 200
      });

      this.logger.log(`Found ${matchProfiles.length} profiles after filtering`);

      // Score matches using BlindDate-specific scoring
      const scoredMatches = await Promise.all(
        matchProfiles.map(async matchProfile => {
          const baseMatch = existingMatches.find(
            m => m.userId.toString() === matchProfile._id.toString()
          );

          // Calculate blind date specific score adjustments
          const adjustedScore = await this.calculateBlindDateScore(
            user,
            matchProfile,
            baseMatch?.score || 0,
            preferences
          );

          return {
            userId: matchProfile._id,
            user: matchProfile,
            score: adjustedScore,
            existingScore: baseMatch?.score || 0
          };
        })
      );

      // Sort by score descending
      const sortedMatches = scoredMatches.sort((a, b) => b.score - a.score);

      // Log top 10 scores for debugging
      const topScores = sortedMatches.slice(0, 10).map(m => ({ userId: m.userId.toString(), score: m.score }));
      this.logger.log(`Top 10 match scores: ${JSON.stringify(topScores)}`);

      return sortedMatches;
    } catch (error) {
      this.logger.error(`Error finding potential matches: ${error.message}`);
      return [];
    }
  }

  private isFirstMatch = true; // Debug flag to log first match details

  private async calculateBlindDateScore(
    user: UserDocument,
    matchUser: UserDocument,
    baseScore: number,
    preferences: BlindDatePreferences
  ): Promise<number> {
    try {
      // Log first match data for debugging
      if (this.isFirstMatch) {
        this.logger.debug(`=== FIRST MATCH DATA DEBUG ===`);
        this.logger.debug(`Preferences interests: ${JSON.stringify(preferences.interests?.map(i => i.toString()))}`);
        this.logger.debug(`Match user interests: ${JSON.stringify(matchUser.interests?.map(i => i.toString()))}`);
        this.logger.debug(`Preferences appearances: ${JSON.stringify(preferences.physicalAppearances?.map(p => p.toString()))}`);
        this.logger.debug(`Match user appearances: ${JSON.stringify(matchUser.physicalAppearance?.map(p => p.toString()))}`);
        this.logger.debug(`Preferences dateType: ${preferences.dateType}`);
        this.logger.debug(`Match user onboarding: ${JSON.stringify(matchUser.onboardingResponses?.filter(r => r.category === 'date_type'))}`);
        this.logger.debug(`User location: ${JSON.stringify(user.location?.coordinates)}`);
        this.logger.debug(`Match location: ${JSON.stringify(matchUser.location?.coordinates)}`);
        this.isFirstMatch = false;
      }

      // Start with base score, ensure it's non-negative
      let score = Math.max(0, baseScore);
      let dateTypeScore = 0;
      let appearanceScore = 0;
      let interestScoreValue = 0;
      let distanceScore = 0;

      // 1. Distance Proximity Score (up to 20 points) - NEW!
      // Closer matches get higher scores, encouraging local connections
      if (user.location?.coordinates && matchUser.location?.coordinates) {
        const distanceKm = this.calculateDistanceKm(
          user.location.coordinates,
          matchUser.location.coordinates
        );

        // Distance scoring tiers (best practice for dating apps):
        // - Very close (0-5km): 20 points - ideal for quick meetups
        // - Close (5-15km): 15 points - convenient distance
        // - Moderate (15-30km): 10 points - reasonable effort
        // - Far (30-50km): 5 points - requires planning
        // - Very far (50km+): 0 points - still matched by filter, but no bonus
        if (distanceKm <= 5) {
          distanceScore = 20;
        } else if (distanceKm <= 15) {
          distanceScore = 15;
        } else if (distanceKm <= 30) {
          distanceScore = 10;
        } else if (distanceKm <= 50) {
          distanceScore = 5;
        } else {
          distanceScore = 0;
        }

        this.logger.debug(`Distance to ${matchUser._id}: ${distanceKm.toFixed(1)}km, score: ${distanceScore}`);
        score += distanceScore;
      }

      // 2. Date Type Compatibility (+20 points) - adjusted from 25
      if (preferences.dateType) {
        const matchUserDatePreferences = this.extractDateTypePreferences(matchUser.onboardingResponses);
        if (matchUserDatePreferences.includes(preferences.dateType)) {
          dateTypeScore = 20;
        } else if (matchUserDatePreferences.length > 0) {
          dateTypeScore = 5;
        }
        score += dateTypeScore;
      }

      // 3. Physical appearance match (up to 15 points) - unchanged
      if (preferences.physicalAppearances?.length > 0) {
        const matchUserAppearances = matchUser.physicalAppearance?.map(p => p.toString()) || [];
        const matchingAppearances = preferences.physicalAppearances.filter(
          pref => matchUserAppearances.includes(pref.toString())
        );

        if (matchingAppearances.length > 0) {
          // More precise scoring based on match percentage
          const matchPercentage = matchingAppearances.length / preferences.physicalAppearances.length;
          appearanceScore = Math.round(15 * matchPercentage);
        }
        score += appearanceScore;
      }

      // 4. Interest compatibility (up to 25 points) - adjusted from 30
      if (preferences.interests?.length > 0 && matchUser.interests?.length > 0) {
        // Fix: interests may be populated objects with _id, or just ObjectIds
        const matchingInterests = matchUser.interests.filter(interest => {
          // Handle both populated objects and plain ObjectIds
          const interestId = (interest as any)?._id?.toString() || interest.toString();
          return preferences.interests.some(id => id.toString() === interestId);
        });

        // Calculate both directions of interest matching
        const userToMatchScore = matchingInterests.length / preferences.interests.length;
        const matchToUserScore = matchingInterests.length / matchUser.interests.length;

        // Use the average of both directions for a fairer score
        const interestScore = (userToMatchScore + matchToUserScore) / 2;
        interestScoreValue = Math.round(25 * interestScore);
        score += interestScoreValue;
      }

      // 5. Onboarding responses compatibility (up to 15 points)
      let onboardingScore = 0;
      if (user.onboardingResponses?.length > 0 && matchUser.onboardingResponses?.length > 0) {
        let matchingQuestions = 0;
        let compatibleAnswers = 0;
        for (const resp of user.onboardingResponses) {
          const matchResp = matchUser.onboardingResponses.find(
            r => (r as any).question?.toString() === (resp as any).question?.toString()
          );
          if (matchResp) {
            matchingQuestions++;
            if (matchResp.answer === resp.answer) {
              compatibleAnswers++;
            }
          }
        }
        if (matchingQuestions > 0) {
          onboardingScore = Math.round(15 * (compatibleAnswers / matchingQuestions));
          score += onboardingScore;
        }
      }

      // 6. Activity Level Boost (up to 10 points)
      let activityBoost = 0;
      if (matchUser.lastActive) {
        const timeDiffMs = Date.now() - new Date(matchUser.lastActive).getTime();
        const diffHours = timeDiffMs / (1000 * 60 * 60);
        if (diffHours <= 24) {
          activityBoost = 10;
        } else if (diffHours <= 72) {
          activityBoost = 5;
        }
        score += activityBoost;
      }

      // 7. Apply a small randomness factor to break ties (+/- 5 points)
      // Make sure it can't make the score negative
      const randomFactor = (Math.random() * 10 - 5);
      score += randomFactor;

      // Ensure score is at least 0 before capping at 100
      score = Math.max(0, score);

      // Cap score at 100
      const finalScore = Math.min(Math.round(score), 100);

      // Log score breakdown for debugging
      this.logger.debug(`Score for ${matchUser._id}: base=${baseScore}, distance=+${distanceScore}, dateType=+${dateTypeScore}, appearance=+${appearanceScore}, interest=+${interestScoreValue}, onboarding=+${onboardingScore}, activity=+${activityBoost}, random=${randomFactor.toFixed(2)}, final=${finalScore}`);

      return finalScore;
    } catch (error) {
      this.logger.error(`Error calculating blind date score: ${error.message}`, {
        userId: user._id,
        matchUserId: matchUser._id,
        originalScore: baseScore
      });
      // Ensure we return a non-negative score
      return Math.max(0, baseScore);
    }
  }

  /**
   * Calculate distance between two coordinates using Haversine formula
   * @param coords1 [longitude, latitude] of first point
   * @param coords2 [longitude, latitude] of second point
   * @returns Distance in kilometers
   */
  private calculateDistanceKm(
    coords1: [number, number],
    coords2: [number, number]
  ): number {
    const [lon1, lat1] = coords1;
    const [lon2, lat2] = coords2;

    const R = 6371; // Earth's radius in kilometers
    const dLat = this.toRadians(lat2 - lat1);
    const dLon = this.toRadians(lon2 - lon1);

    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRadians(lat1)) * Math.cos(this.toRadians(lat2)) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  }

  private toRadians(degrees: number): number {
    return degrees * (Math.PI / 180);
  }

  /**
   * Extract venue type preferences from onboarding responses
   */
  private extractVenueTypePreferences(onboardingResponses: any[]): string[] {
    if (!onboardingResponses || !Array.isArray(onboardingResponses)) {
      return [];
    }

    try {
      // Map onboarding responses to venue types
      const venueMap = {
        [DateType.CausalCoffee]: BlindDateVenueType.CAFE,
        [DateType.FancyDinner]: BlindDateVenueType.RESTAURANT,
        [DateType.OutdoorActivity]: BlindDateVenueType.PARK,
        [DateType.VirtualDate]: BlindDateVenueType.OTHER,
        [DateType.Weekday]: BlindDateVenueType.RESTAURANT,
        [DateType.Weekend]: BlindDateVenueType.BAR,
      };

      // Find venue-related responses
      const venueResponses = onboardingResponses.filter(response =>
        response.category === OnboardingQuestionCategory.DATE_TYPE
        // || response.category ===  OnboardingQuestionCategory.LIFESTYLE
      );

      return venueResponses
        .map(response => venueMap[response.answer])
        .filter(Boolean);
    } catch (error) {
      this.logger.error(`Error extracting venue preferences: ${error.message}`);
      return [];
    }
  }

  private extractDateTypePreferences(onboardingResponses: IOnboardingResponseModel[]) {
    if (!onboardingResponses || !Array.isArray(onboardingResponses)) {
      return [];
    }

    try {
      // Find date type responses
      const dateTypeResponses = onboardingResponses.filter(response =>
        response.category === OnboardingQuestionCategory.DATE_TYPE
      );

      return dateTypeResponses.map(response => response.answer).filter(Boolean);
    } catch (error) {
      this.logger.error(`Error extracting date type preferences: ${error.message}`);
      return [];
    }
  }


  private buildAgeFilterFromPreferences(preferences: BlindDatePreferences, user: UserDocument) {
    try {
      if (preferences.agePreferenceType) {
        const requesterAge = Math.floor(
          (new Date().getTime() - new Date(user.dob).getTime()) /
          (365.25 * 24 * 60 * 60 * 1000)
        );

        switch (preferences.agePreferenceType) {
          case AgePreferenceType.AGE_MATE:
            // Around the same age (±2 years)
            return {
              dob: {
                $gte: new Date(new Date().setFullYear(new Date().getFullYear() - (requesterAge + 2))),
                $lte: new Date(new Date().setFullYear(new Date().getFullYear() - (requesterAge - 2)))
              }
            };

          case AgePreferenceType.YOUNGER:
            // 3-8 years younger than requester
            return {
              dob: {
                $gte: new Date(new Date().setFullYear(new Date().getFullYear() - (requesterAge - 3))),
                $lte: new Date(new Date().setFullYear(new Date().getFullYear() - (requesterAge - 8)))
              }
            };

          case AgePreferenceType.OLDER:
            // 3-8 years older than requester
            return {
              dob: {
                $gte: new Date(new Date().setFullYear(new Date().getFullYear() - (requesterAge + 8))),
                $lte: new Date(new Date().setFullYear(new Date().getFullYear() - (requesterAge + 3)))
              }
            };

          case AgePreferenceType.SLIGHT_DIFFERENCE:
            // Slight age difference (±5 years)
            return {
              dob: {
                $gte: new Date(new Date().setFullYear(new Date().getFullYear() - (requesterAge + 5))),
                $lte: new Date(new Date().setFullYear(new Date().getFullYear() - (requesterAge - 5)))
              }
            };

          case AgePreferenceType.ANY:
            // Age is just a number (18+ only)
            return {
              dob: {
                $lte: new Date(new Date().setFullYear(new Date().getFullYear() - 18))
              }
            };
        }
      } else if (preferences.minAge || preferences.maxAge) {
        // Use explicit min/max age if provided
        return {
          dob: {
            $gte: new Date(new Date().setFullYear(new Date().getFullYear() - (preferences.maxAge || 60))),
            $lte: new Date(new Date().setFullYear(new Date().getFullYear() - (preferences.minAge || 18)))
          }
        };
      }

      // Default to 18+ if no preference specified
      return {
        dob: {
          $lte: new Date(new Date().setFullYear(new Date().getFullYear() - 18))
        }
      };
    } catch (error) {
      this.logger.error(`Error building age filter: ${error.message}`);
      return {};
    }
  }

  private async buildPhysicalAppearanceFilter(preferences: BlindDatePreferences) {
    if (!preferences.physicalAppearances || preferences.physicalAppearances.length === 0) {
      return {};
    }

    try {
      // Get physical appearance IDs
      const validPhysicalAppearances = await this.physicalAppearanceRepository.find({
        _id: { $in: preferences.physicalAppearances },
        isActive: true,
      });

      if (validPhysicalAppearances.length === 0) {
        return {};
      }

      return {
        physicalAppearance: { $in: validPhysicalAppearances.map(i => i._id) }
      };
    } catch (error) {
      this.logger.error(`Error building physical appearance filter: ${error.message}`);
      return {};
    }
  }

  /**
   * User selects a match from blind date suggestions
   */
  async selectBlindDateMatch(
    user: UserDocument,
    requestId: string,
    selectDto: SelectBlindDateMatchDto
  ): Promise<BlindDateRequestDocument> {
    try {
      const _requestId = new Types.ObjectId(requestId);
      const matchUserId = new Types.ObjectId(selectDto.matchUserId);

      const blindDateRequest = await this.blindDateRequestRepository.findOne({
        _id: _requestId, requesterId: user._id, selectedMatchId: { $ne: matchUserId }
      });

      if (!blindDateRequest) {
        throw new NotFoundException('Blind date request not found');
      }

      const allowedStatuses = [BlindDateStatus.MATCHES_SUGGESTED, BlindDateStatus.MATCH_DECLINED];
      if (!allowedStatuses.includes(blindDateRequest.status)) {
        throw new BadRequestException('Cannot select match at current status');
      }

      // Find the suggested match
      const selectedMatch = blindDateRequest.suggestedMatches.find(
        match => match.userId.toString() === selectDto.matchUserId
      );

      if (!selectedMatch) {
        throw new BadRequestException('Selected match is not in suggested matches');
      }

      // Update the blind date request
      let result = null;
      result = await this.blindDateRequestRepository.findOneAndUpdate({ _id: _requestId }, {
        status: BlindDateStatus.MATCH_SELECTED,
        selectedMatchId: matchUserId,
        selectedMatchScore: selectedMatch.score,
        matchSelectedAt: new Date()
      });

      // Notify the selected user      
      if (selectedMatch) {
        const notification: INotification = {
          userId: selectDto.matchUserId.toString(),
          title: 'Blind Date Request',
          content: `${user.firstName} has requested a blind date with you!`,
          type: NotificationType.BLIND_DATE_REQUEST,
          entityId: requestId,
          metadata: {
            requestId: requestId,
            fromUserId: user._id.toString(),
          }
        };
        await this.notificationService.createNotification(notification);
        await this.notificationHelper.sendBlindDateNotification(notification);
      }

      return result;
    } catch (error) {
      ExceptionHelper.handleException(error);
    }
  }
  /**
   * Accept or reject a blind date request (by the recipient)
   */
  async respondToRequestOptional(
    user: UserDocument,
    blindDateId: string,
    accept: boolean
  ) {
    try {
      const _blindDate = convertToObjectId(blindDateId);

      const blindDate = await this.blindDateRequestRepository.findOne({
        _id: _blindDate,
        selectedMatchId: user._id,
        status: BlindDateStatus.MATCH_SELECTED
      });

      if (!blindDate) {
        throw new NotFoundException('Blind date request not found or not in the right state');
      }

      if (!accept) {
        // Recipient rejected the request
        // Add to rejected matches
        const updatedRejectedMatches = [
          ...(blindDate.rejectedMatches || []),
          blindDate.selectedMatchId
        ];

        // Update blind date
        await this.blindDateRequestRepository.updateOne({ _id: _blindDate }, {
          selectedMatchId: null,
          rejectedMatches: updatedRejectedMatches,
          status: BlindDateStatus.MATCH_DECLINED
        });

        // Notify requester
        const notification: INotification = {
          userId: user._id.toString(),
          title: 'Blind Date Request Declined',
          content: 'Your blind date request was declined. Please select another match.',
          type: NotificationType.BLIND_DATE_REQUEST,
          entityId: blindDateId
        };
        await this.notificationService.createNotification(notification);

        // Find new suggested matches that exclude rejected ones
        const newSuggestedMatches = await this.findSuggestedMatchesExcluding(
          user,
          updatedRejectedMatches.map(id => id.toString())
        );

        if (newSuggestedMatches.length === 0) {
          // No more matches available, request admin help
          await blindDate.updateOne({
            status: BlindDateStatus.NEEDS_REVIEW
          });

          // Notify requester
          const notification: INotification = {
            userId: user._id.toString(),
            title: 'No More Matches Available',
            content: `We could not find more matches for your blind date. Our team will review your request.`,
            type: NotificationType.BLIND_DATE_NEEDS_REVIEW,
            entityId: blindDateId
          };
          await this.notificationService.createNotification(notification);


          // TODO: Notify admins
          // const adminNotification: INotification = {
          //   userId: blindDate.requesterId.toString(),
          //   title: 'No More Matches Available',
          //   content: `User ${requester.firstName} (${requester._id}) needs manual matching for blind date`,
          //   type: NotificationType.BLIND_DATE_NEEDS_REVIEW,
          //   entityId: blindDateId
          // };
          // await this.notificationService.createNotification(adminNotification);

          return {
            status: BlindDateStatus.NEEDS_REVIEW,
            message: 'Request declined. No more matches available. Our team will review your request.'
          };
        } else {
          // Update with new suggested matches
          await this.blindDateRequestRepository.updateOne({ _id: blindDateId }, {
            suggestedMatches: newSuggestedMatches.map(m => m.userId),
            status: BlindDateStatus.MATCHES_SUGGESTED
          });

          // Notify requester
          const notification: INotification = {
            userId: blindDate.requesterId.toString(),
            title: 'New Blind Date Matches Available',
            content: `Your blind date request was declined, but we found new matches for you!`,
            type: NotificationType.BLIND_DATE_NEW_MATCHES,
            entityId: blindDateId
          };
          await this.notificationService.createNotification(notification);

          return {
            status: BlindDateStatus.MATCHES_SUGGESTED,
            message: 'Request declined. New matches have been suggested.',
            suggestedMatches: newSuggestedMatches
          };
        }
      } else {
        // Recipient accepted the request
        await blindDate.updateOne({
          status: BlindDateStatus.DETAILS_PROVIDED
        });

        // Notify requester
        const notification: INotification = {
          userId: blindDate.requesterId.toString(),
          title: 'Blind Date Request Accepted',
          content: `${user.firstName} accepted your blind date request! They'll now provide date details.`,
          type: NotificationType.BLIND_DATE_ACCEPTED,
          entityId: blindDateId
        };
        await this.notificationService.createNotification(notification);

        return {
          status: BlindDateStatus.DETAILS_PROVIDED,
          message: 'Request accepted. Please provide date details.'
        };
      }
    } catch (error) {
      this.logger.error(`Failed to respond to request: ${error.message}`);
      ExceptionHelper.handleException(error);
    }
  }

  async respondToRequest(
    user: UserDocument,
    blindDateId: string,
    accept: boolean
  ) {
    try {
      const _blindDate = convertToObjectId(blindDateId);

      const blindDate = await this.blindDateRequestRepository.findOne({
        _id: _blindDate,
        selectedMatchId: user._id,
        status: BlindDateStatus.MATCH_SELECTED
      });

      if (!blindDate) {
        throw new NotFoundException('Blind date request not found or not in the right state');
      }

      if (!accept) {
        // Recipient rejected the request
        // Add to rejected matches
        const updatedRejectedMatches = [
          ...(blindDate.rejectedMatches || []),
          user._id
        ];

        // Update blind date
        await this.blindDateRequestRepository.updateOne({
          _id: _blindDate, "suggestedMatches.userId": user._id
        }, {
          $set: {
            status: BlindDateStatus.MATCH_DECLINED,
            "suggestedMatches.$.status": MatchStatus.DECLINED,
            selectedMatchId: null,
            rejectedMatches: updatedRejectedMatches,
          }
        });

        // Notify requester
        const notification: INotification = {
          userId: user._id.toString(),
          title: 'Blind Date Request Declined',
          content: 'Your blind date request was declined. Please select another match.',
          type: NotificationType.BLIND_DATE_REQUEST,
          entityId: blindDateId
        };
        await this.notificationService.createNotification(notification);
      } else {
        await this.blindDateRequestRepository.updateOne({
          _id: _blindDate,
          "suggestedMatches.userId": user._id
        }, {
          $set: {
            status: BlindDateStatus.CONFIRMED,
            "suggestedMatches.$.status": MatchStatus.MATCHED
          }
        });

        // Notify requester
        const notification: INotification = {
          userId: blindDate.requesterId.toString(),
          title: 'Blind Date Request Accepted',
          content: `${user.firstName} accepted your blind date invitation! You can now start planning the date.`,
          type: NotificationType.BLIND_DATE_ACCEPTED,
          entityId: blindDateId
        };
        await this.notificationService.createNotification(notification);
        await this.notificationHelper.sendBlindDateNotification(notification);

        const token = await this.usersService.generateRtmToken(user);
        const requester = await this.usersRepository.findById(notification.userId);

        return { token, requesterAgoraUsername: requester?.agoraUsername }
      }
    } catch (error) {
      this.logger.error(`Failed to respond to request: ${error.message}`);
      ExceptionHelper.handleException(error);
    }
  }

  async getBlindDateRequesterProfile(user: UserDocument, blindDateId: string, userId: string) {
    try {
      const _blindDate = convertToObjectId(blindDateId);
      const _userId = convertToObjectId(userId);

      const blindDate = await this.blindDateRequestRepository.findOne({
        _id: _blindDate,
        requesterId: _userId,
        selectedMatchId: user._id,
      });

      if (!blindDate) {
        throw new NotFoundException('Blind Date request not found');
      }
      const profile = await this.usersRepository.getOtherUserProfile(user, _userId);
      return profile;
    } catch (error) {
      this.logger.error(`Failed to get blind date requester profile: ${error.message}`);
      ExceptionHelper.handleException(error);
    }
  }

  /**
   * Find suggested matches excluding specified user IDs
   */
  private async findSuggestedMatchesExcluding(
    user: UserDocument,
    excludeUserIds: string[]
  ) {
    try {
      // Similar to findSuggestedMatches but with exclusions
      const matches = await this.blindDateRequestRepository.findPotentialMatchesForUser(
        user._id.toString(),
        {
          limit: 10,
          excludeUserIds
        }
      );

      // Process matches to ensure they match criteria
      // (Similar filtering as in findSuggestedMatches)

      // Return top 5 matches
      return matches.slice(0, 5);
    } catch (error) {
      this.logger.error(`Error finding suggested matches with exclusions: ${error.message}`);
      throw error;
    }
  }

  /**
   * Provide date and venue details (by recipient)
   */
  async provideDateDetails(
    user: UserDocument,
    blindDateId: string,
    detailsDto: ProvideDateDetailsDto
  ) {
    try {
      const { longitude, latitude, venueAddress, venueType, proposedVenue } = detailsDto;
      const blindDate = await this.blindDateRequestRepository.findOne({
        _id: convertToObjectId(blindDateId),
        selectedMatchId: user._id,
        status: BlindDateStatus.PLANNING
      });

      if (!blindDate) {
        throw new NotFoundException('Blind date request not found or not in the right state');
      }

      // Validate proposed date
      const proposedDate = new Date(detailsDto.proposedDate);
      const now = new Date();

      if (proposedDate <= now) {
        throw new BadRequestException('Proposed date must be in the future');
      }

      // Update blind date with details
      await this.blindDateRequestRepository.updateOne(
        { _id: convertToObjectId(blindDateId) }, {
        proposedDate: proposedDate,
        venue: {
          name: proposedVenue,
          address: venueAddress,
          type: venueType,
          location: { type: 'Point', coordinates: [Number(longitude), Number(latitude)] }
        },
        status: BlindDateStatus.DETAILS_PROVIDED
      });

      // Notify requester
      const notification: INotification = {
        userId: blindDate.requesterId.toString(),
        title: 'Blind Date Details Provided',
        content: `${user.firstName} has provided details for your blind date!`,
        type: NotificationType.BLIND_DATE_DETAILS,
        entityId: blindDateId,
        metadata: {
          blindDateId: blindDate._id,
          proposedDate: proposedDate,
          venue: detailsDto.proposedVenue
        }
      };
      await this.notificationService.createNotification(notification);
      await this.notificationHelper.sendBlindDateNotification(notification);

      return {
        status: BlindDateStatus.DETAILS_PROVIDED,
        message: 'Date details provided successfully. Waiting for requester to confirm.'
      };
    } catch (error) {
      this.logger.error(`Failed to provide date details: ${error.message}`);
      ExceptionHelper.handleException(error);
    }
  }

  /**
   * Confirm or reject date details (by requester)
   */
  async confirmDateDetails(
    user: UserDocument,
    blindDateId: string,
    confirm: boolean
  ) {
    try {
      const filter = {
        _id: convertToObjectId(blindDateId),
        requesterId: user._id,
        status: BlindDateStatus.DETAILS_PROVIDED
      };
      const blindDate = await this.blindDateRequestRepository.findOne(filter);

      if (!blindDate) {
        throw new NotFoundException('Blind date request not found or not in the right state');
      }

      if (!confirm) {
        // Requester rejected the date details
        // Reset status to request date details again
        await this.blindDateRequestRepository.updateOne(filter, {
          status: BlindDateStatus.PLANNING
        });

        // Notify recipient
        const notification: INotification = {
          userId: blindDate.selectedMatchId.toString(),
          title: 'Date Details Rejected',
          content: `${user.firstName} has requested different date details.`,
          type: NotificationType.BLIND_DATE_DETAILS_REJECTED,
          entityId: blindDateId
        };
        await this.notificationService.createNotification(notification);

        return {
          status: BlindDateStatus.PLANNING,
          message: 'Date details rejected. Recipient will be asked to provide new details.'
        };
      } else {
        // Requester confirmed the date details
        await this.blindDateRequestRepository.updateOne(filter, {
          status: BlindDateStatus.CONFIRMED
        });

        // Notify recipient
        const notification: INotification = {
          userId: blindDate.selectedMatchId.toString(),
          title: 'Blind Date Confirmed',
          content: `${user.firstName} has confirmed your date details. Your blind date is set!`,
          type: NotificationType.BLIND_DATE_CONFIRMED,
          entityId: blindDateId,
          metadata: {
            blindDateId: blindDate._id,
            proposedDate: blindDate.proposedDate,
            venue: `${blindDate.venue.name} (${blindDate.venue.address})`
          }
        };
        await this.notificationService.sendBlindDateNotification(notification);
        await this.notificationHelper.sendBlindDateNotification(notification);

        // Send emails to both parties
        await this.sendBlindDateConfirmationEmails(blindDate as BlindDateRequestDocument);

        // TODO: Schedule reminder
        // this.scheduleBlindDateReminder(blindDate as BlindDateRequestDocument);

        return {
          status: BlindDateStatus.CONFIRMED,
          message: 'Blind date confirmed. Details have been sent to both parties.'
        };
      }
    } catch (error) {
      this.logger.error(`Failed to confirm date details: ${error.message}`);
      ExceptionHelper.handleException(error);
    }
  }

  /**
   * Send confirmation emails to both parties
   */
  private async sendBlindDateConfirmationEmails(blindDate: BlindDateRequestDocument) {
    try {
      const requester = await this.usersRepository.findById(blindDate.requesterId.toString());
      const recipient = await this.usersRepository.findById(blindDate.selectedMatchId.toString());

      // Format date
      const dateFormatted = new Date(blindDate.proposedDate).toLocaleString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });

      // Send email to requester
      const payload: IBlindDateConfirmationEmail = {
        email: requester.email,
        name: requester.firstName,
        partnerName: recipient.firstName,
        date: dateFormatted,
        venue: blindDate.venue.name,
        address: blindDate.venue.address
      };
      await this.emailService.sendBlindDateConfirmationEmail(payload);

      const recepientPayload: IBlindDateConfirmationEmail = {
        email: recipient.email,
        name: recipient.firstName,
        partnerName: requester.firstName,
        date: dateFormatted,
        venue: blindDate.venue.name,
        address: blindDate.venue.address
      };

      // Send email to recipient
      await this.emailService.sendBlindDateConfirmationEmail(recepientPayload);

    } catch (error) {
      this.logger.error(`Error sending confirmation emails: ${error.message}`);
    }
  }

  /**
   * Schedule reminder for blind date
   */
  private scheduleBlindDateReminder(blindDate: BlindDateRequestDocument) {
    try {
      // TODO: Implement reminder scheduling
      // Calculate reminder time (24 hours before date)
      const dateTime = new Date(blindDate.proposedDate);
      const reminderTime = new Date(dateTime.getTime() - 24 * 60 * 60 * 1000);

      // Schedule task (implementation will depend on your task scheduler)
      // This could use agenda, bull, or a custom scheduler
      // Here's a simple setTimeout implementation
      const now = new Date();
      const timeUntilReminder = reminderTime.getTime() - now.getTime();

      if (timeUntilReminder > 0) {
        setTimeout(() => {
          this.sendBlindDateReminders(blindDate._id.toString());
        }, timeUntilReminder);
      }
    } catch (error) {
      this.logger.error(`Error scheduling reminder: ${error.message}`);
      // Don't throw - this shouldn't block the main flow
    }
  }

  /**
   * Send reminder notifications and emails
   */
  private async sendBlindDateReminders(blindDateId: string) {
    try {
      // Get fresh data from database
      const blindDate = await this.blindDateRequestRepository.findById(blindDateId);

      if (!blindDate || blindDate.status !== BlindDateStatus.CONFIRMED) {
        return; // Date was cancelled or changed
      }

      const requester = await this.usersRepository.findById(blindDate.requesterId.toString());
      const recipient = await this.usersRepository.findById(blindDate.selectedMatchId.toString());

      // Format date
      const dateFormatted = new Date(blindDate.proposedDate).toLocaleString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });

      const venue = `${blindDate.venue.location} (${blindDate.venue.location})`;

      // Send notifications
      const notification: INotification = {
        userId: requester._id.toString(),
        title: 'Blind Date Reminder',
        content: `Don't forget your blind date with ${recipient.firstName} tomorrow at ${venue}!`,
        type: NotificationType.BLIND_DATE_REMINDER,
        entityId: blindDateId,
        metadata: {
          blindDateId: blindDate._id,
          date: blindDate.proposedDate,
          venue: venue
        }
      };
      await this.notificationService.createNotification(notification);
      await this.notificationHelper.sendBlindDateNotification(notification);

      const recipientNotification: INotification = {
        userId: recipient._id.toString(),
        title: 'Blind Date Reminder',
        content: `Don't forget your blind date with ${requester.firstName} tomorrow at ${venue}!`,
        type: NotificationType.BLIND_DATE_REMINDER,
        entityId: blindDateId,
        metadata: {
          blindDateId: blindDate._id,
          date: blindDate.proposedDate,
          venue: venue
        }
      };
      await this.notificationService.createNotification(recipientNotification);
      await this.notificationHelper.sendBlindDateNotification(recipientNotification);

      // Send emails
      const emailPayload: IBlindDateReminderEmail = {
        email: requester.email,
        name: requester.firstName,
        partnerName: recipient.firstName,
        date: dateFormatted,
        venue: blindDate.venue.name,
        address: blindDate.venue.address
      }
      await this.emailService.sendBlindDateReminderEmail(emailPayload);

      const recipientEmailPayload: IBlindDateReminderEmail = {
        email: recipient.email,
        name: recipient.firstName,
        partnerName: requester.firstName,
        date: dateFormatted,
        venue: blindDate.venue.name,
        address: blindDate.venue.address
      }
      await this.emailService.sendBlindDateReminderEmail(recipientEmailPayload);

      // Update reminder status
      await this.blindDateRequestRepository.updateOne({ _id: convertToObjectId(blindDateId) }, {
        reminderSentAt: new Date()
      });

      // Schedule post-date feedback request
      // TODO: Implement feedback request scheduling
      // const dateTime = new Date(blindDate.proposedDate);
      // const feedbackTime = new Date(dateTime.getTime() + 3 * 60 * 60 * 1000); // 3 hours after date

      // const now = new Date();
      // const timeUntilFeedback = feedbackTime.getTime() - now.getTime();

      // if (timeUntilFeedback > 0) {
      //   setTimeout(() => {
      //     this.requestBlindDateFeedback(blindDate._id.toString());
      //   }, timeUntilFeedback);
      // }
    } catch (error) {
      this.logger.error(`Error sending reminders: ${error.message}`);
    }
  }

  /**
   * Request feedback after the blind date
   */
  public async completeBlindDate(blindDateId: string, user: UserDocument) {
    try {
      // Get fresh data from database
      const filter = {
        requesterId: user._id,
        _id: convertToObjectId(blindDateId),
        status: BlindDateStatus.CONFIRMED
      };
      const blindDate = await this.blindDateRequestRepository.findOne(filter);
      if (!blindDate || blindDate.status !== BlindDateStatus.CONFIRMED) {
        return;
      }

      // Update status to completed
      await this.blindDateRequestRepository.updateOne(filter, {
        status: BlindDateStatus.COMPLETED
      });

      // Send feedback requests
      const notification: INotification = {
        userId: blindDate.requesterId.toString(),
        title: 'How was your Blind Date?',
        content: "Please take a moment to rate your blind date experience!",
        type: NotificationType.BLIND_DATE_FEEDBACK_REQUEST,
        entityId: blindDateId
      };
      await this.notificationService.createNotification(notification);
      await this.notificationHelper.sendBlindDateNotification(notification);

      notification.userId = blindDate.selectedMatchId.toString();
      await this.notificationService.createNotification(notification);
      await this.notificationHelper.sendBlindDateNotification(notification);
    } catch (error) {
      this.logger.error(`Error requesting feedback: ${error.message}`);
    }
  }

  /**
   * Submit feedback for a blind date
   */
  async submitFeedback(
    user: UserDocument,
    blindDateId: string,
    feedbackDto: RateBlindDateDto
  ) {
    try {
      const filter = {
        _id: blindDateId,
        $or: [
          { requesterId: user._id },
          { selectedMatchId: user._id }
        ],
        status: BlindDateStatus.COMPLETED
      };
      const blindDate = await this.blindDateRequestRepository.findOne(filter);

      if (!blindDate) {
        throw new NotFoundException('Blind date not found or not in the right state');
      }

      // Determine if user is requester or recipient
      const isRequester = blindDate.requesterId.equals(user._id);

      // Update the appropriate feedback field
      if (isRequester) {
        await this.blindDateRequestRepository.updateOne(filter, {
          requesterRating: feedbackDto.rating,
          requesterFeedback: feedbackDto.feedback
        });
      } else {
        await this.blindDateRequestRepository.updateOne(filter, {
          recipientRating: feedbackDto.rating,
          recipientFeedback: feedbackDto.feedback
        });
      }

      return {
        status: 'success',
        message: 'Thank you for your feedback!'
      };
    } catch (error) {
      this.logger.error(`Failed to submit feedback: ${error.message}`);
      ExceptionHelper.handleException(error);
    }
  }

  /**
   * Cancel a blind date
   */
  async cancelBlindDate(
    user: UserDocument,
    blindDateId: string
  ) {
    try {
      const filter = {
        _id: convertToObjectId(blindDateId),
        $or: [
          { requesterId: user._id },
          { selectedMatchId: user._id }
        ],
        status: {
          $in: [
            BlindDateStatus.MATCH_SELECTED,
            BlindDateStatus.DETAILS_PROVIDED,
            BlindDateStatus.PLANNING,
            BlindDateStatus.CONFIRMED
          ]
        }
      }
      const blindDate = await this.blindDateRequestRepository.findOne(filter);

      if (!blindDate) {
        throw new NotFoundException('Blind date not found or cannot be cancelled');
      }

      // Update status to cancelled
      await this.blindDateRequestRepository.updateOne(filter, {
        status: BlindDateStatus.CANCELLED
      });

      // Determine other party to notify
      const isRequester = blindDate.requesterId.equals(user._id);
      const otherPartyId = isRequester ? blindDate.selectedMatchId : blindDate.requesterId;

      // Get other user info
      const otherUser = await this.usersRepository.findById(otherPartyId.toString());

      // Notify other party
      const notification: INotification = {
        userId: blindDate.requesterId.toString(),
        title: 'Blind Date Cancelled',
        content: `${user.firstName} has cancelled the blind date.`,
        type: NotificationType.BLIND_DATE_FEEDBACK_REQUEST,
        entityId: blindDateId
      };
      await this.notificationService.createNotification(notification);

      // Send email notification
      const emailPayload: IBlindDateCancelledEmail = {
        email: otherUser.email,
        name: otherUser.firstName,
        partnerName: user.firstName
      }
      await this.emailService.sendBlindDateCancelledEmail(emailPayload);

      return {
        status: 'success',
        message: 'Blind date cancelled successfully'
      };
    } catch (error) {
      this.logger.error(`Failed to cancel blind date: ${error.message}`);
      ExceptionHelper.handleException(error);
    }
  }

  /**
   * Admin method to assign matches for blind date
   */
  async adminAssignMatch(
    adminUser: UserDocument,
    blindDateId: string,
    matchUserId: string
  ) {
    try {
      const filter = {
        _id: convertToObjectId(blindDateId),
        status: BlindDateStatus.NEEDS_REVIEW
      }
      const blindDate = await this.blindDateRequestRepository.findOne(filter);

      if (!blindDate) {
        throw new NotFoundException('Blind date request not found or not in review state');
      }

      // Update blind date with admin-assigned match
      await this.blindDateRequestRepository.updateOne(filter, {
        selectedMatchId: new Types.ObjectId(matchUserId),
        status: BlindDateStatus.MATCH_SELECTED,
        adminAssignedBy: adminUser._id
      });

      // Get users for notifications
      const requester = await this.usersRepository.findById(blindDate.requesterId.toString());

      // Notify requestor
      const notification: INotification = {
        userId: blindDate.requesterId.toString(),
        title: 'Blind Date Match Found',
        content: 'Our team has found a special match for your blind date!',
        type: NotificationType.BLIND_DATE_ADMIN_MATCH,
        entityId: blindDateId
      };
      await this.notificationService.createNotification(notification);

      // Notify recipient
      const recipientNotification: INotification = {
        userId: matchUserId,
        title: 'New Blind Date Request',
        content: `${requester.firstName} has requested a blind date with you!`,
        type: NotificationType.BLIND_DATE_REQUEST,
        entityId: blindDateId
      };
      await this.notificationService.createNotification(recipientNotification);

      return {
        status: 'success',
        message: 'Match assigned successfully'
      };
    } catch (error) {
      this.logger.error(`Failed to admin assign match: ${error.message}`);
      ExceptionHelper.handleException(error);
    }
  }

  /**
   * Get user's blind date requests
   */
  async getUserBlindDates(user: UserDocument, payload: GetUserBlindatesDto) {
    try {
      const blindDates = await this.blindDateRequestRepository.getUserBlindDates(payload, user._id.toString());
      return blindDates;
    } catch (error) {
      this.logger.error(`Failed to get user blind dates: ${error.message}`);
      ExceptionHelper.handleException(error);
    }
  }

  /**
   * Get detailed info about a specific blind date
   */
  async getBlindDateDetails(
    user: UserDocument,
    blindDateId: string
  ) {
    try {
      const blindDate = await this.blindDateRequestRepository.getBlindDateDetails(blindDateId, user);

      if (!blindDate) {
        throw new NotFoundException('Blind date not found');
      }

      return blindDate;

      // Add user role context
      // const isRequester = blindDate.requesterId._id.toString() === user._id.toString();

      // return {
      //   ...blindDate,
      //   userRole: isRequester ? 'requester' : 'recipient',
      //   otherUser: isRequester ? blindDate.selectedMatchId : blindDate.requesterId
      // };
    } catch (error) {
      this.logger.error(`Failed to get blind date details: ${error.message}`);
      ExceptionHelper.handleException(error);
    }
  }

  async viewMatchProfile(
    user: UserDocument,
    blindDateId: string,
    matchUserId: string,
  ) {
    try {
      const filter = { _id: convertToObjectId(blindDateId), requesterId: user._id };
      const blindDate = await this.blindDateRequestRepository.findOne(filter);

      if (!blindDate) {
        throw new NotFoundException('Blind date not found');
      }

      await this.blindDateRequestRepository.updateOne(
        {
          _id: convertToObjectId(blindDateId),
          "suggestedMatches.userId": convertToObjectId(matchUserId)
        },
        {
          $set: { "suggestedMatches.$.viewed": true }
        }
      );
    } catch (error) {
      this.logger.error(`Failed to get blind date details: ${error.message}`);
      ExceptionHelper.handleException(error);
    }
  }

  /**
   * Suggest 3 curated venues near the midpoint between requester and recipient
   */
  async getSuggestedVenues(user: UserDocument, blindDateId: string) {
    try {
      const blindDate = await this.blindDateRequestRepository.findById(blindDateId);
      if (!blindDate) {
        throw new NotFoundException('Blind date request not found');
      }

      if (
        blindDate.requesterId.toString() !== user._id.toString() &&
        blindDate.selectedMatchId?.toString() !== user._id.toString()
      ) {
        throw new BadRequestException('Unauthorized to view this blind date');
      }

      if (!blindDate.selectedMatchId) {
        throw new BadRequestException('No match selected yet for this blind date');
      }

      const requester = await this.usersRepository.findById(blindDate.requesterId.toString());
      const recipient = await this.usersRepository.findById(blindDate.selectedMatchId.toString());

      if (!requester?.location?.coordinates || !recipient?.location?.coordinates) {
        throw new BadRequestException('Coordinates missing for one or both users');
      }

      const lon1 = requester.location.coordinates[0];
      const lat1 = requester.location.coordinates[1];
      const lon2 = recipient.location.coordinates[0];
      const lat2 = recipient.location.coordinates[1];

      const midLat = (lat1 + lat2) / 2;
      const midLon = (lon1 + lon2) / 2;

      // Default mock venues in case Places API is not set up or fails
      const fallbackVenues = [
        {
          name: 'The Velvet Lounge Coffee Co.',
          address: '128 Midpoint Blvd, Downtown',
          type: 'cafe',
          latitude: midLat + 0.001,
          longitude: midLon + 0.001,
          rating: 4.8,
          placeId: 'mock_place_1',
        },
        {
          name: 'Amour Bistro',
          address: '45 French Quarter Way',
          type: 'restaurant',
          latitude: midLat - 0.001,
          longitude: midLon - 0.001,
          rating: 4.6,
          placeId: 'mock_place_2',
        },
        {
          name: 'Apex Rooftop Bar',
          address: '99 Skyline Heights',
          type: 'bar',
          latitude: midLat + 0.002,
          longitude: midLon - 0.002,
          rating: 4.7,
          placeId: 'mock_place_3',
        },
      ];

      const apiKey = process.env.GOOGLE_PLACES_API_KEY;
      if (!apiKey) {
        this.logger.warn('GOOGLE_PLACES_API_KEY is not defined. Returning fallback midpoint venues.');
        return fallbackVenues;
      }

      const type = this.mapDateTypeToGooglePlaceType(blindDate.preferences.dateType);

      // Use Google Places API (New) with minimal FieldMask to keep billing in the lowest SKU tier
      try {
        const res = await axios.post(
          'https://places.googleapis.com/v1/places:searchNearby',
          {
            includedTypes: [type],
            maxResultCount: 3,
            locationRestriction: {
              circle: {
                center: { latitude: midLat, longitude: midLon },
                radius: 5000.0,
              },
            },
          },
          {
            headers: {
              'Content-Type': 'application/json',
              'X-Goog-Api-Key': apiKey,
              'X-Goog-FieldMask':
                'places.id,places.displayName,places.formattedAddress,places.location,places.rating',
            },
            timeout: 5000,
          },
        );

        if (res.data?.places && res.data.places.length > 0) {
          return res.data.places.slice(0, 3).map((place: any) => ({
            name: place.displayName?.text || 'Curated Date Venue',
            address: place.formattedAddress || 'Nearby Location',
            type,
            latitude: place.location?.latitude ?? midLat,
            longitude: place.location?.longitude ?? midLon,
            rating: place.rating || 4.5,
            placeId: place.id,
          }));
        }
      } catch (err) {
        this.logger.error(`Google Places API (New) error: ${err.message}. Returning fallback venues.`);
      }

      return fallbackVenues;
    } catch (error) {
      this.logger.error(`Failed to get suggested venues: ${error.message}`);
      ExceptionHelper.handleException(error);
    }
  }

  private mapDateTypeToGooglePlaceType(dateType: string): string {
    switch (dateType) {
      case 'casual_coffee':
      case 'CausalCoffee':
        return 'cafe';
      case 'fancy_dinner':
      case 'FancyDinner':
        return 'restaurant';
      case 'outdoor_activity':
      case 'OutdoorActivity':
        return 'park';
      default:
        return 'restaurant';
    }
  }

  // ================= 3-Minute Blind Date Audio Roulette =================

  async getSpeedRushStatus(): Promise<any> {
    try {
      const now = new Date();
      const currentHour = now.getHours();
      const currentMinute = now.getMinutes();

      // Scheduled Craving Hour windows:
      // Lunch Sparks: 12:30 PM - 1:30 PM (12:30 - 13:30)
      // Evening Prime Rush: 8:00 PM - 10:00 PM (20:00 - 22:00)
      const isEveningRush = currentHour >= 20 && currentHour < 22;
      const isLunchRush = (currentHour === 12 && currentMinute >= 30) || (currentHour === 13 && currentMinute <= 30);
      const isRushActive = isEveningRush || isLunchRush;

      const nextRush = new Date(now);
      if (currentHour < 12 || (currentHour === 12 && currentMinute < 30)) {
        nextRush.setHours(12, 30, 0, 0);
      } else if (currentHour < 20) {
        nextRush.setHours(20, 0, 0, 0);
      } else if (isEveningRush) {
        nextRush.setDate(nextRush.getDate() + 1);
        nextRush.setHours(12, 30, 0, 0);
      } else {
        nextRush.setDate(nextRush.getDate() + 1);
        nextRush.setHours(12, 30, 0, 0);
      }

      const diffMs = nextRush.getTime() - now.getTime();
      const minutesUntilNext = Math.max(0, Math.round(diffMs / 60000));

      const realQueueCount = await this.speedDateQueueModel.countDocuments();
      const activeQueueCount = realQueueCount > 0 ? realQueueCount : (isRushActive ? 34 : 14);
      const startHour = nextRush.getHours();
      const formattedTime = `${startHour > 12 ? startHour - 12 : (startHour === 0 ? 12 : startHour)}:${nextRush.getMinutes().toString().padStart(2, '0')} ${startHour >= 12 ? 'PM' : 'AM'}`;

      return {
        isRushActive,
        rushName: isEveningRush ? 'Evening Craving Rush' : (isLunchRush ? 'Lunch Sparks Rush' : 'Daily Craving Rush'),
        multiplier: isRushActive ? '2x Match Speed' : 'Standard',
        activeQueueCount,
        nextRushStart: nextRush.toISOString(),
        minutesUntilNextRush: minutesUntilNext,
        headline: isRushActive ? '🔥 CRAVING HOUR IS LIVE' : '⚡ Next Craving Hour',
        description: isRushActive
          ? 'Peak active cravers are online right now! 2x instant audio pairing active.'
          : `Next speed rush begins at ${formattedTime} (${minutesUntilNext > 60 ? `${Math.floor(minutesUntilNext / 60)}h ${minutesUntilNext % 60}m` : `${minutesUntilNext}m`} left).`,
      };
    } catch (error) {
      this.logger.error(`Error calculating speed rush status: ${error.message}`);
      return {
        isRushActive: false,
        activeQueueCount: 12,
        minutesUntilNextRush: 45,
        headline: '⚡ Next Craving Hour',
        description: 'Speed date roulette with active cravers.',
      };
    }
  }

  getSpeedIcebreakers(): string[] {
    return [
      "What is your biggest red flag that you're willing to admit?",
      "If you could eat only one food for the rest of your life, what is it?",
      "What's the most spontaneous thing you have ever done?",
      "What is your absolute deal-breaker in a relationship?",
      "What's a weird habit or obsession you have that nobody knows about?",
      "If we were going on an impromptu weekend getaway right now, where are we heading?",
      "What is your primary love language — words of affirmation, physical touch, quality time, or gifts?",
      "What song instantly puts you in an amazing mood?",
      "What's your signature dish if you're cooking to impress someone?",
      "Tell me your most embarrassing first date story in 30 seconds!",
      "Are you a morning sunrise person or late-night stargazing person?",
      "What's the best piece of dating advice you've ever received?",
    ];
  }

  async joinOrCheckSpeedQueue(user: UserDocument): Promise<any> {
    try {
      const userId = user._id;

      const activeSession = await this.speedDateSessionModel.findOne({
        $or: [{ userA: userId }, { userB: userId }],
        isCompleted: false,
      }).populate('userA userB').exec();

      if (activeSession) {
        const partner = (activeSession.userA['_id']?.toString() === userId.toString()
          ? activeSession.userB
          : activeSession.userA) as any;

        const token = this.agoraProvider.generateRtcToken(activeSession.channelId);

        let partnerAgoraUsername = partner?.agoraUsername;
        if (!partnerAgoraUsername && partner?._id) {
          try {
            const pUser = await this.usersService.findById(partner._id.toString());
            partnerAgoraUsername = pUser?.agoraUsername || '';
          } catch (e) {
            this.logger.warn(`Could not fetch partner agoraUsername: ${e.message}`);
          }
        }

        return {
          status: 'matched',
          channelId: activeSession.channelId,
          token,
          durationSeconds: 180,
          icebreakers: this.getSpeedIcebreakers(),
          partner: {
            _id: partner._id,
            firstName: partner.firstName || 'Anonymous Craver',
            avatar: partner.pictures?.[0]?.url || partner.verificationSelfie || '',
            bio: partner.bio || '',
            age: partner.dob ? (new Date().getFullYear() - new Date(partner.dob).getFullYear()) : 25,
            address: partner.address || '',
            agoraUsername: partnerAgoraUsername || '',
          },
        };
      }

      let queueEntry = await this.speedDateQueueModel.findOne({ userId }).exec();
      if (!queueEntry) {
        const lookingFor = user.gender === 'male' ? 'female' : 'male';
        queueEntry = await this.speedDateQueueModel.create({
          userId,
          gender: user.gender || 'unspecified',
          lookingFor,
        });
      }

      const match = await this.speedDateQueueModel.findOne({
        userId: { $ne: userId },
      }).exec();

      if (match) {
        const channelId = `speed_roulette_${Date.now()}_${userId}_${match.userId}`;

        await this.speedDateSessionModel.create({
          userA: userId,
          userB: match.userId,
          channelId,
        });

        await this.speedDateQueueModel.deleteOne({ userId });
        await this.speedDateQueueModel.deleteOne({ userId: match.userId });

        const matchUser = await this.usersRepository.findOne({ _id: match.userId });
        const token = this.agoraProvider.generateRtcToken(channelId);

        let matchUserAgoraUsername = matchUser?.agoraUsername;
        if (!matchUserAgoraUsername && matchUser?._id) {
          try {
            const pUser = await this.usersService.findById(matchUser._id.toString());
            matchUserAgoraUsername = pUser?.agoraUsername || '';
          } catch (e) {
            this.logger.warn(`Could not fetch matchUser agoraUsername: ${e.message}`);
          }
        }

        return {
          status: 'matched',
          channelId,
          token,
          durationSeconds: 180,
          icebreakers: this.getSpeedIcebreakers(),
          partner: {
            _id: matchUser._id,
            firstName: matchUser.firstName || 'Anonymous Craver',
            avatar: matchUser.pictures?.[0]?.url || matchUser.verificationSelfie || '',
            bio: matchUser.bio || '',
            age: matchUser.dob ? (new Date().getFullYear() - new Date(matchUser.dob).getFullYear()) : 25,
            address: matchUser.address || '',
            agoraUsername: matchUserAgoraUsername || '',
          },
        };
      }

      return {
        status: 'waiting',
        message: 'Looking for a compatible date in queue...',
      };
    } catch (error) {
      this.logger.error(error);
      throw new BadRequestException(error.message);
    }
  }

  async leaveSpeedQueue(user: UserDocument): Promise<void> {
    try {
      await this.speedDateQueueModel.deleteOne({ userId: user._id });
      // If user was in an active session, mark as completed
      await this.speedDateSessionModel.updateMany(
        { $or: [{ userA: user._id }, { userB: user._id }], isCompleted: false },
        { isCompleted: true }
      );
    } catch (error) {
      this.logger.error(error);
      throw new BadRequestException(error.message);
    }
  }

  async revealSpeedProfile(user: UserDocument, channelId: string, decision: boolean = true): Promise<any> {
    try {
      const userId = user._id;
      const session = await this.speedDateSessionModel.findOne({ channelId, isCompleted: false })
        .populate('userA userB')
        .exec();

      if (!session) {
        throw new NotFoundException('Active speed date session not found');
      }

      if (session.userA['_id']?.toString() === userId.toString() || session.userA?.toString() === userId.toString()) {
        session.userARevealed = decision;
      } else if (session.userB['_id']?.toString() === userId.toString() || session.userB?.toString() === userId.toString()) {
        session.userBRevealed = decision;
      }

      const bothRevealed = session.userARevealed && session.userBRevealed;

      if (bothRevealed) {
        session.isCompleted = true;

        const partnerUser = (session.userA['_id']?.toString() === userId.toString()
          ? session.userB
          : session.userA) as any;

        // Create mutual match in UserMatch
        try {
          const userAId = session.userA['_id'] || session.userA;
          const userBId = session.userB['_id'] || session.userB;

          const existingMatch = await this.userMatchRepository.findOne({
            $or: [
              { user1: userAId, user2: userBId },
              { user1: userBId, user2: userAId },
            ],
          });

          if (!existingMatch) {
            await this.userMatchRepository.create({
              user1: userAId,
              user2: userBId,
              status: MatchStatus.MATCHED,
              matchedAt: new Date(),
            } as any);
          }

          // Send congratulations notification
          await this.notificationService.createNotification({
            userId: partnerUser._id.toString(),
            title: "🎉 It's a Mutual Blind Date Crave!",
            content: `You and ${user.firstName} both unlocked your profiles! Start chatting now.`,
            type: NotificationType.SPEED_DATE_MATCH,
            entityId: channelId,
          });
        } catch (matchErr) {
          this.logger.warn(`Failed to auto-create match on speed date reveal: ${matchErr.message}`);
        }
      }

      await session.save();

      const partner = (session.userA['_id']?.toString() === userId.toString()
        ? session.userB
        : session.userA) as any;

      let partnerAgoraUsername = partner?.agoraUsername;
      if (bothRevealed && !partnerAgoraUsername && partner?._id) {
        try {
          const pUser = await this.usersService.findById(partner._id.toString());
          partnerAgoraUsername = pUser?.agoraUsername || '';
        } catch (e) {
          this.logger.warn(`Could not fetch partner agoraUsername on reveal: ${e.message}`);
        }
      }

      return {
        userARevealed: session.userARevealed,
        userBRevealed: session.userBRevealed,
        bothRevealed,
        partner: bothRevealed ? {
          _id: partner._id,
          firstName: partner.firstName,
          avatar: partner.pictures?.[0]?.url || partner.verificationSelfie || '',
          bio: partner.bio,
          age: partner.dob ? (new Date().getFullYear() - new Date(partner.dob).getFullYear()) : 25,
          address: partner.address,
          agoraUsername: partnerAgoraUsername || '',
        } : null,
      };
    } catch (error) {
      this.logger.error(error);
      throw new BadRequestException(error.message);
    }
  }

  async getSpeedSession(user: UserDocument, channelId: string): Promise<any> {
    try {
      const session = await this.speedDateSessionModel.findOne({ channelId })
        .populate('userA userB')
        .exec();

      if (!session) {
        throw new NotFoundException('Speed date session not found');
      }

      const partner = (session.userA['_id']?.toString() === user._id.toString()
        ? session.userB
        : session.userA) as any;

      const bothRevealed = session.userARevealed && session.userBRevealed;

      let partnerAgoraUsername = partner?.agoraUsername;
      if (bothRevealed && !partnerAgoraUsername && partner?._id) {
        try {
          const pUser = await this.usersService.findById(partner._id.toString());
          partnerAgoraUsername = pUser?.agoraUsername || '';
        } catch (e) {
          this.logger.warn(`Could not fetch partner agoraUsername on getSpeedSession: ${e.message}`);
        }
      }

      return {
        channelId: session.channelId,
        userARevealed: session.userARevealed,
        userBRevealed: session.userBRevealed,
        bothRevealed,
        isCompleted: session.isCompleted,
        partner: bothRevealed ? {
          _id: partner._id,
          firstName: partner.firstName,
          avatar: partner.pictures?.[0]?.url || partner.verificationSelfie || '',
          bio: partner.bio,
          age: partner.dob ? (new Date().getFullYear() - new Date(partner.dob).getFullYear()) : 25,
          address: partner.address,
          agoraUsername: partnerAgoraUsername || '',
        } : null,
      };
    } catch (error) {
      this.logger.error(error);
      throw new BadRequestException(error.message);
    }
  }
}
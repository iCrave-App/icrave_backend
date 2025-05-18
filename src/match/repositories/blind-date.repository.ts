import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model } from 'mongoose';
import { AbstractRepository } from 'src/common/database';
import { paginate } from 'nestjs-paginate-mongo';
import { BlindDateMatch, BlindDateRequest, BlindDateRequestDocument } from '../schemas';
import { BlindDateStatus, MatchStatus } from '../enums';
import { convertToObjectId, getDataPaginationData } from 'src/common/helpers/helpers';
import { GetUserBlindatesDto } from '../dto';
import { UserDocument } from 'src/users/schemas';

@Injectable()
export class BlindDateRequestRepository extends AbstractRepository<BlindDateRequestDocument> {
  protected readonly logger = new Logger(BlindDateRequestRepository.name);

  constructor(@InjectModel(BlindDateRequest.name) blindDateRequestModel: Model<BlindDateRequestDocument>) {
    super(blindDateRequestModel);
  }

  async getUserBlindDates(payload: GetUserBlindatesDto, userId: string) {
    try {
      const pagination = getDataPaginationData(payload);

      let filter: FilterQuery<BlindDateRequestDocument> = { 
         $or: [
          { requesterId: convertToObjectId(userId) },
          { selectedMatchId: convertToObjectId(userId) }
        ]
      };
      if(payload?.status) filter = { ...filter, status: payload.status };

      const query = this.model.find(filter)
        .sort({ createdAt: -1 })
        .populate('requesterId', 'firstName lastName username pictures')
        .populate('recipientId', 'firstName lastName username pictures');

      return await paginate(query, pagination);
    } catch (error) {
      this.logger.error(error);
      throw new BadRequestException(error);
    }
  }

  async getBlindDateDetailss(blindDateId: string, userId: string) {
    try {
      const filter: FilterQuery<BlindDateRequestDocument> = { 
         _id: convertToObjectId(blindDateId),
         $or: [
          { requesterId: convertToObjectId(userId) },
          { selectedMatchId: convertToObjectId(userId) }
        ]
      };

      const result = await this.model.findOne(filter)
        .populate('requesterId', 'firstName pictures')
        .populate('selectedMatchId', 'firstName pictures')
        .populate('suggestedMatches', 'firstName pictures')
        
      return result;
    } catch (error) {
      this.logger.error(error);
      throw new BadRequestException(error);
    }
  }

  async getBlindDateDetails(blindDateId: string, user: UserDocument, matchUserId?: string) {
    try {
      const blindDateObjectId = convertToObjectId(blindDateId);

      // User coordinates for distance calculation
      const userLongitude = user.location.coordinates[0];
      const userLatitude = user.location.coordinates[1];

      const pipeline = [
        // Stage 1: Match the blind date request
        {
          $match: {
            _id: blindDateObjectId,
            $or: [
              { requesterId: user._id },
              { selectedMatchId: user._id }
            ]
          }
        },
        
        // Stage 2: Basic blind date info
        {
          $project: {
            _id: 1,
            status: 1,
            preferences: 1,
            createdAt: 1,
            suggestedMatches: 1,
            selectedMatchId: 1,
            // Include other relevant blind date fields
          }
        },
        
        // Stage 3: Get suggested matches with filtering if match ID is provided
        {
          $addFields: {
            filteredMatches: {
              $cond: {
                if: { $ne: [matchUserId, null] },
                then: {
                  $filter: {
                    input: "$suggestedMatches",
                    as: "match",
                    cond: { $eq: ["$$match.userId", convertToObjectId(matchUserId)] }
                  }
                },
                else: "$suggestedMatches"
              }
            }
          }
        },
        
        // Stage 4: Lookup match user profile
        {
          $lookup: {
            from: "users",
            let: { matchIds: "$filteredMatches.userId" },
            pipeline: [
              { $match: { $expr: { $in: ["$_id", "$$matchIds"] } } },
              {
                $project: {
                  _id: 1,
                  firstName: 1,
                  pictures: 1,
                  dob: 1,
                  bio: 1,
                  interests: 1,
                  location: 1,
                  agoraUsername: 1,
                  // Add other profile fields that should be visible
                }
              }
            ],
            as: "matchProfiles"
          }
        },
        
        // Stage 5: Calculate distance and age for each match profile
        {
          $addFields: {
            matchesWithDetails: {
              $map: {
                input: "$matchProfiles",
                as: "profile",
                in: {
                  _id: "$$profile._id",
                  firstName: "$$profile.firstName",
                  pictures: "$$profile.pictures",
                  bio: "$$profile.bio",
                  interests: "$$profile.interests",
                  agoraUsername: "$$profile.agoraUsername",
                  // Calculate age
                  age: {
                    $floor: {
                      $divide: [
                        { $subtract: [new Date(), "$$profile.dob"] },
                        365.25 * 24 * 60 * 60 * 1000,
                      ],
                    },
                  },
                  // Calculate distance if location exists
                  distance: {
                    $cond: {
                      if: "$$profile.location.coordinates",
                      then: {
                        $ceil: {
                          $multiply: [
                            6371, // Earth's radius in km
                            {
                              $acos: {
                                $min: [
                                  1,
                                  {
                                    $sum: [
                                      {
                                        $multiply: [
                                          { $sin: { $degreesToRadians: userLatitude } },
                                          { $sin: { $degreesToRadians: { $arrayElemAt: ["$$profile.location.coordinates", 1] } } }
                                        ]
                                      },
                                      {
                                        $multiply: [
                                          { $cos: { $degreesToRadians: userLatitude } },
                                          { $cos: { $degreesToRadians: { $arrayElemAt: ["$$profile.location.coordinates", 1] } } },
                                          { $cos: { $subtract: [
                                            { $degreesToRadians: { $arrayElemAt: ["$$profile.location.coordinates", 0] } },
                                            { $degreesToRadians: userLongitude }
                                          ] } }
                                        ]
                                      }
                                    ]
                                  }
                                ]
                              }
                            }
                          ]
                        }
                      },
                      else: null
                    }
                  },
                  // Get match compatibility data from suggestedMatches
                  matchData: {
                    $arrayElemAt: [
                      {
                        $filter: {
                          input: "$filteredMatches",
                          as: "match",
                          cond: { $eq: ["$$match.userId", "$$profile._id"] }
                        }
                      },
                      0
                    ]
                  }
                }
              }
            }
          }
        },
        
        // Stage 6: Final projection with combined data
        {
          $project: {
            blindDateInfo: {
              _id: "$_id",
              status: "$status",
              preferences: "$preferences",
              createdAt: "$createdAt"
            },
            // If requesting a specific match, return just that one
            matches: {
              $cond: {
                if: { $eq: [{ $strLenCP: { $ifNull: [matchUserId, ""] } }, 0] },
                then: {
                  $map: {
                    input: "$matchesWithDetails",
                    as: "match",
                    in: {
                      _id: "$$match._id",
                      profile: {
                        _id: "$$match._id",
                        firstName: "$$match.firstName",
                        bio: "$$match.bio",
                        pictures: "$$match.pictures",
                        agoraUsername: "$$match.agoraUsername",
                        age: "$$match.age",
                        distance: "$$match.distance",
                        compatibilityScore: "$$match.matchData.score",
                        viewed: { $ifNull: ["$$match.matchData.viewed", false] },
                      }
                    }
                  }
                },
                else: {
                  $map: {
                    input: "$matchesWithDetails",
                    as: "match",
                    in: {
                      _id: "$$match._id",
                      firstName: "$$match.firstName",
                      pictures: "$$match.pictures",
                      bio: "$$match.bio",
                      interests: "$$match.interests",
                      age: "$$match.age",
                      agoraUsername: "$$match.agoraUsername",
                      distance: "$$match.distance",
                      viewed: { $ifNull: ["$$match.matchData.viewed", false] },
                    }
                  }
                }
              }
            },
            // Return a single match if requested
            matchCount: { $size: "$matchesWithDetails" }
          }
        },
        
        // Stage 7: Handle case of specific match ID
        {
          $addFields: {
            singleMatch: {
              $cond: {
                if: { $ne: [matchUserId, null] },
                then: { $arrayElemAt: ["$matches", 0] },
                else: null
              }
            }
          }
        },
        
        // Stage 8: Return appropriate results based on request type
        {
          $project: {
            blindDateInfo: 1,
            result: {
              $cond: {
                if: { $ne: [matchUserId, null] },
                then: "$singleMatch",
                else: {
                  matches: "$matches",
                  matchCount: "$matchCount"
                }
              }
            }
          }
        }
      ];

      const result = await this.model.aggregate(pipeline).exec();
      
      if (!result || result.length === 0) {
        throw new NotFoundException(`Blind date request with ID ${blindDateId} not found`);
      }
      
      return result[0];
    } catch (error) {
      this.logger.error(error);
      throw new BadRequestException(error);
    }
  }

  async findPotentialMatchesForUser(userId: string, options: {
    excludeUserIds?: string[],
    limit?: number,
    minMatchScore?: number
  }) {
    const {
      excludeUserIds = [],
      limit = 20,
      minMatchScore = 50 // Default minimum match score of 50%
    } = options;
    
    // Get all blind date requests where this user is the requester
    const blindDateRequests = await this.model.find({
      requesterId: convertToObjectId(userId)
    });
    // Extract all suggested matches from all blind date requests
    let allMatches: BlindDateMatch[] = [];
    for (const request of blindDateRequests) {
      if (request.suggestedMatches && request.suggestedMatches.length > 0) {
        // Filter matches to only include those that meet the minimum score
        const qualifyingMatches = request.suggestedMatches
          .filter(match => match.score >= minMatchScore)
          .filter(match => match.status !== MatchStatus.UNLIKED && match.status !== MatchStatus.DECLINED)
          .map(match => ({
            userId: match.userId,
            score: match.score,
            status: match.status,
            requestId: request._id
          }));
        
        allMatches = [...allMatches, ...qualifyingMatches];
      }
    }
    
    // Remove duplicates (same user matched across multiple requests)
    const uniqueMatches: BlindDateMatch[] = [];
    const seenUserIds = new Set();
    
    for (const match of allMatches) {
      if (!seenUserIds.has(match.userId)) {
        seenUserIds.add(match.userId);
        uniqueMatches.push(match);
      }
    }
    
    // Filter out excluded users
    const filteredMatches = uniqueMatches.filter(
      match => !excludeUserIds.includes(match.userId.toString())
    );
    
    // Sort by score (highest first)
    filteredMatches.sort((a, b) => b.score - a.score);
    
    // Return the potential match data (limited)
    return filteredMatches.slice(0, limit);
  }

  async findPendingRequests(limit = 10) {
    return this.find(
      {
        status: BlindDateStatus.PENDING,
        processingStarted: { $ne: true }
      },
      { limit, sort: { createdAt: 1 } }
    );
  }
  
  /**
   * Get blind date statistics for a user
   */
  async getUserBlindDateStats(userId: string) {
    const stats = await this.model.aggregate([
      {
        $match: {
          $or: [
            { userId: convertToObjectId(userId) }, 
            { selectedMatchId: convertToObjectId(userId) }
          ]
        }
      },
      {
        $group: {
          _id: null,
          requested: {
            $sum: { $cond: [{ $eq: ["$userId", convertToObjectId(userId)] }, 1, 0] }
          },
          received: {
            $sum: { $cond: [{ $eq: ["$selectedMatchId", convertToObjectId(userId)] }, 1, 0] }
          },
          completed: {
            $sum: { 
              $cond: [
                { $and: [
                  { $eq: ["$status", BlindDateStatus.COMPLETED] },
                  { $or: [
                    { $eq: ["$userId", convertToObjectId(userId)] },
                    { $eq: ["$selectedMatchId", convertToObjectId(userId)] }
                  ]}
                ]},
                1, 
                0
              ]
            }
          }
        }
      }
    ]);
    
    return stats[0] || { requested: 0, received: 0, completed: 0 };
  }
  
  /**
   * Find requests that need admin review
   */
  async findRequestsNeedingReview(limit = 20) {
    return this.find(
      { status: BlindDateStatus.NEEDS_REVIEW },
      { limit, sort: { createdAt: 1 } }
    );
  }
}
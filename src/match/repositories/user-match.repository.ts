import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AbstractRepository } from 'src/common/database';
import {
  convertToObjectId,
  getPaginationData,
} from 'src/common/helpers/helpers';
import { UserDocument } from 'src/users/schemas';
import { FindMatchesDto } from '../dto';
import { InteractionType, MatchType } from '../enums';
import { UserMatch, UserMatchDocument } from '../schemas';
import { UserBlockRepository } from './user-block.repository';
import { UserInteractionRepository } from './user-interaction.repository';
import { UsersRepository } from 'src/users/repositories';

@Injectable()
export class UserMatchRepository extends AbstractRepository<UserMatchDocument> {
  protected readonly logger = new Logger(UserMatchRepository.name);

  constructor(
    @InjectModel(UserMatch.name) userMatchModel: Model<UserMatchDocument>,
    private readonly userInteractionRepository: UserInteractionRepository,
    private readonly userBlockRepository: UserBlockRepository,
    private readonly usersRepository: UsersRepository,
  ) {
    super(userMatchModel);
  }

  /**
   * Check if a user has any pre-calculated UserMatch records
   */
  async hasMatchesForUser(userId: string): Promise<boolean> {
    const count = await this.model.countDocuments({
      userId: convertToObjectId(userId),
      matchScore: { $gt: 0 },
    });
    return count > 0;
  }

  async findMatchess(
    userDoc: UserDocument,
    options: FindMatchesDto,
    blockedUsers: string[] = [],
    interactedUsers: string[] = [],
  ) {
    try {
      const pagination = getPaginationData(options);
      const {
        maxDistance = 50, // in kilometers
        minAge = 18,
        maxAge = 100,
      } = options;

      const maxDateOfBirth = new Date();
      maxDateOfBirth.setFullYear(maxDateOfBirth.getFullYear() - minAge);

      const minDateOfBirth = new Date();
      minDateOfBirth.setFullYear(minDateOfBirth.getFullYear() - maxAge);

      const query = await this.model.aggregate([
        {
          $match: {
            userId: userDoc._id,
            matchScore: { $gt: 0 },
            matchUserId: {
              $nin: [...blockedUsers, ...interactedUsers].map((id) =>
                convertToObjectId(id.toString()),
              ),
            },
          },
        },
        {
          $lookup: {
            from: 'users',
            localField: 'matchUserId',
            foreignField: '_id',
            as: 'matchProfile',
          },
        },
        { $unwind: '$matchProfile' },
        {
          $match: {
            'matchProfile.hasCompletedProfile': true,
            'matchProfile.dob': {
              $gt: minDateOfBirth,
              $lt: maxDateOfBirth,
            },
            'matchProfile.location': {
              $near: {
                $geometry: userDoc?.location,
                $maxDistance: maxDistance * 1000, // Convert km to meters
              },
            },
          },
        },
        {
          $addFields: {
            distance: {
              $divide: [
                {
                  $distance: {
                    from: userDoc?.location,
                    to: '$matchProfile.location',
                  },
                },
                1000, // Convert meters to kilometers
              ],
            },
          },
        },
        {
          $addFields: {
            finalScore: {
              $multiply: [
                '$matchScore',
                {
                  $add: [
                    1,
                    { $multiply: ['$popularityBoost', 0.2] }, // Popularity boost
                    { $multiply: ['$activityScore', 0.1] }, // Activity score
                  ],
                },
              ],
            },
          },
        },
        {
          $project: {
            matchUserId: 1,
            matchScore: 1,
            interestOverlap: 1,
            questionCompatibility: 1,
            distance: 1,
            profile: {
              _id: '$matchProfile._id',
              firstName: '$matchProfile.firstName',
              pictures: '$matchProfile.pictures',
              age: {
                $floor: {
                  $divide: [
                    { $subtract: [new Date(), '$matchProfile.dob'] },
                    365.25 * 24 * 60 * 60 * 1000,
                  ],
                },
              },
            },
          },
        },
        { $sort: { finalScore: -1 } },
      ]);

      return await this.aggregateWithPagination(query as any, pagination);
    } catch (error) {
      throw new BadRequestException(error);
    }
  }

  async findMatchez(
    userDoc: UserDocument,
    options: FindMatchesDto,
    blockedUsers: string[] = [],
    interactedUsers: string[] = [],
  ) {
    try {
      const pagination = getPaginationData(options);
      const {
        maxDistance = 1000, // in kilometers
        minAge = 18,
        maxAge = 100,
      } = options;

      const maxDateOfBirth = new Date();
      maxDateOfBirth.setFullYear(maxDateOfBirth.getFullYear() - minAge);

      const minDateOfBirth = new Date();
      minDateOfBirth.setFullYear(minDateOfBirth.getFullYear() - maxAge);

      const blockedAndInteractedIds = [
        ...blockedUsers,
        ...interactedUsers,
        userDoc._id.toString(),
      ].map((id) => convertToObjectId(id.toString()));

      const userLongitude = userDoc.location.coordinates[0];
      const userLatitude = userDoc.location.coordinates[1];

      const query = [
        {
          $match: {
            userId: userDoc._id,
            matchScore: { $gt: 0 },
            matchUserId: { $nin: blockedAndInteractedIds },
          },
        },
        {
          $lookup: {
            from: 'users',
            localField: 'matchUserId',
            foreignField: '_id',
            as: 'matchProfile',
          },
        },
        { $unwind: '$matchProfile' },
        {
          $match: {
            'matchProfile.hasCompletedProfile': true,
            'matchProfile.dob': {
              $gt: minDateOfBirth,
              $lt: maxDateOfBirth,
            },
          },
        },
        {
          $addFields: {
            distance: {
              $ceil: {
                $multiply: [
                  6371, // Earth's radius in km
                  2,
                  {
                    $asin: {
                      $sqrt: {
                        $add: [
                          {
                            $multiply: [
                              {
                                $sin: {
                                  $divide: [
                                    {
                                      $subtract: [
                                        {
                                          $arrayElemAt: [
                                            '$matchProfile.location.coordinates',
                                            1,
                                          ],
                                        },
                                        userLatitude,
                                      ],
                                    },
                                    2,
                                  ],
                                },
                              },
                              {
                                $sin: {
                                  $divide: [
                                    {
                                      $subtract: [
                                        {
                                          $arrayElemAt: [
                                            '$matchProfile.location.coordinates',
                                            1,
                                          ],
                                        },
                                        userLatitude,
                                      ],
                                    },
                                    2,
                                  ],
                                },
                              },
                            ],
                          },
                          {
                            $multiply: [
                              { $cos: { $degreesToRadians: userLatitude } },
                              {
                                $cos: {
                                  $degreesToRadians: {
                                    $arrayElemAt: [
                                      '$matchProfile.location.coordinates',
                                      1,
                                    ],
                                  },
                                },
                              },
                              {
                                $sin: {
                                  $divide: [
                                    {
                                      $subtract: [
                                        {
                                          $arrayElemAt: [
                                            '$matchProfile.location.coordinates',
                                            0,
                                          ],
                                        },
                                        userLongitude,
                                      ],
                                    },
                                    2,
                                  ],
                                },
                              },
                              {
                                $sin: {
                                  $divide: [
                                    {
                                      $subtract: [
                                        {
                                          $arrayElemAt: [
                                            '$matchProfile.location.coordinates',
                                            0,
                                          ],
                                        },
                                        userLongitude,
                                      ],
                                    },
                                    2,
                                  ],
                                },
                              },
                            ],
                          },
                        ],
                      },
                    },
                  },
                ],
              },
            },
            finalScore: {
              $multiply: [
                '$matchScore',
                {
                  $add: [
                    1,
                    { $multiply: ['$popularityBoost', 0.2] },
                    { $multiply: ['$activityScore', 0.1] },
                  ],
                },
              ],
            },
          },
        },
        {
          $match: {
            distance: { $lte: maxDistance },
          },
        },
        {
          $project: {
            matchUserId: 1,
            matchScore: 1,
            interestOverlap: 1,
            questionCompatibility: 1,
            distance: 1,
            profile: {
              _id: '$matchProfile._id',
              firstName: '$matchProfile.firstName',
              bio: '$matchProfile.bio',
              address: '$matchProfile.address',
              pictures: '$matchProfile.pictures',
              age: {
                $floor: {
                  $divide: [
                    { $subtract: [new Date(), '$matchProfile.dob'] },
                    365.25 * 24 * 60 * 60 * 1000,
                  ],
                },
              },
            },
          },
        },
        { $sort: { finalScore: -1 } },
      ];

      return await this.aggregateWithPagination(query as any, pagination);
    } catch (error) {
      this.logger.error('Error in findMatches', error);
      throw new BadRequestException(error.message);
    }
  }

  async findMatches(
    userDoc: UserDocument,
    options: FindMatchesDto,
    blockedUsers: string[] = [],
  ) {
    try {
      console.log(
        `${JSON.stringify(
          userDoc.preferredDistance,
        )} userDoc.preferredDistance`,
      );
      if (options?.maxDistance) {
        options.maxDistance = options.maxDistance;
      } else if (userDoc.preferredDistance) {
        options.maxDistance = userDoc.preferredDistance;
      } else {
        options.maxDistance = 200;
      }

      this.logger.log(`=== findMatches DEBUG START ===`);
      this.logger.log(`User ID: ${userDoc._id}`);
      this.logger.log(`User location: ${JSON.stringify(userDoc.location)}`);
      this.logger.log(`Options: ${JSON.stringify(options)}`);
      this.logger.log(`Blocked users count: ${blockedUsers.length}`);

      // DEBUG: Check if any UserMatch records exist for this user
      const totalUserMatches = await this.model.countDocuments({
        userId: userDoc._id,
      });
      this.logger.log(
        `Total UserMatch records for this user: ${totalUserMatches}`,
      );

      const userMatchesWithScore = await this.model.countDocuments({
        userId: userDoc._id,
        matchScore: { $gt: 0 },
      });
      this.logger.log(
        `UserMatch records with matchScore > 0: ${userMatchesWithScore}`,
      );

      // DEBUG: Get a sample of UserMatch records for this user
      const sampleMatches = await this.model
        .find({ userId: userDoc._id })
        .limit(5)
        .lean();
      this.logger.log(
        `Sample UserMatch records: ${JSON.stringify(sampleMatches)}`,
      );

      const pagination = getPaginationData(options);
      const {
        maxDistance = 200, // in kilometers
        minAge = 18,
        maxAge = 100,
        matchType = MatchType.POTENTIAL, // Default to potential matches
      } = options;

      this.logger.log(
        `Parsed options - maxDistance: ${maxDistance}, minAge: ${minAge}, maxAge: ${maxAge}, matchType: ${matchType}`,
      );

      const maxDateOfBirth = new Date();
      maxDateOfBirth.setFullYear(maxDateOfBirth.getFullYear() - minAge);

      const minDateOfBirth = new Date();
      minDateOfBirth.setFullYear(minDateOfBirth.getFullYear() - maxAge);

      this.logger.log(
        `Date range - minDob: ${minDateOfBirth.toISOString()}, maxDob: ${maxDateOfBirth.toISOString()}`,
      );

      // Users to exclude (always include self)
      const blockedIds = [...blockedUsers, userDoc._id.toString()].map((id) =>
        convertToObjectId(id.toString()),
      );
      this.logger.log(`Blocked IDs count: ${blockedIds.length}`);

      // Determine user location coordinates if available (relaxed matching allows users without location to still find matches)
      const hasUserLocation = !!(
        userDoc.location &&
        Array.isArray(userDoc.location.coordinates) &&
        userDoc.location.coordinates.length >= 2
      );
      const userLongitude = hasUserLocation
        ? userDoc.location.coordinates[0]
        : 0;
      const userLatitude = hasUserLocation
        ? userDoc.location.coordinates[1]
        : 0;
      this.logger.log(
        `User coordinates - lat: ${userLatitude}, lng: ${userLongitude}, hasUserLocation: ${hasUserLocation}`,
      );

      // Determine which IDs to include based on matchType
      let includeIds = [];
      let excludeIds = blockedIds;

      if (matchType === MatchType.MATCH) {
        // Get matched users (users who have mutually matched with current user)
        this.logger.log(
          `Fetching matched interactions for user: ${userDoc._id}`,
        );

        const matchedInteractions = await this.userInteractionRepository.find({
          isMatch: true,
          $or: [{ fromUserId: userDoc._id }, { toUserId: userDoc._id }],
        });

        this.logger.log(
          `Found ${matchedInteractions.length} matched interactions`,
        );

        const matchedUserIds = matchedInteractions.map((interaction) =>
          interaction.fromUserId.toString() === userDoc._id.toString()
            ? interaction.toUserId.toString()
            : interaction.fromUserId.toString(),
        );

        this.logger.log(`Matched user IDs: ${JSON.stringify(matchedUserIds)}`);

        // Only show matches
        includeIds = [...new Set(matchedUserIds.map((id) => id.toString()))];
        includeIds = includeIds.map((id) => convertToObjectId(id.toString()));

        this.logger.log(`Final includeIds count: ${includeIds.length}`);

        if (includeIds.length === 0) {
          return {
            data: [],
            metadata: {
              total: 0,
              perPage: pagination.limit || 10,
              page: pagination.page || 1,
              lastPage: 0,
            },
          };
        }

        const matchPipeline: any[] = [
          {
            $match: {
              _id: { $in: includeIds, $nin: blockedIds },
            },
          },
          {
            $project: {
              matchUserId: '$_id',
              matchScore: { $literal: 100 },
              interestOverlap: { $literal: 0 },
              questionCompatibility: { $literal: 0 },
              distance: { $literal: 0 },
              matchType: { $literal: MatchType.MATCH },
              profile: {
                _id: '$_id',
                firstName: '$firstName',
                bio: '$bio',
                agoraUsername: '$agoraUsername',
                address: '$address',
                pictures: '$pictures',
                voiceBioUrl: '$voiceBioUrl',
                voiceBioDuration: '$voiceBioDuration',
                gender: '$gender',
                objective: '$objective',
                isVerified: '$isVerified',
                age: {
                  $floor: {
                    $divide: [
                      { $subtract: [new Date(), '$dob'] },
                      365.25 * 24 * 60 * 60 * 1000,
                    ],
                  },
                },
              },
            },
          },
        ];

        return await this.usersRepository.aggregateWithPagination(
          matchPipeline as any,
          pagination,
        );
      } else if (matchType === MatchType.LIKE) {
        // Get users who have liked the current user but haven't matched
        const likesReceived =
          await this.userInteractionRepository.findWithDistinct(
            {
              isMatch: false,
              toUserId: userDoc._id,
              interactionType: {
                $in: [InteractionType.LIKE, InteractionType.SUPER_LIKE],
              },
            },
            'fromUserId',
          );

        // Only show users who liked you but you haven't interacted with yet
        includeIds = likesReceived.map((id) =>
          convertToObjectId(id.toString()),
        );
      } else if (matchType === MatchType.FOR_YOU) {
        // Get users the current user has interacted with and has not matched with (for excluding from potential matches)
        const interactionsFromUser =
          await this.userInteractionRepository.findWithDistinct(
            { fromUserId: userDoc._id, isMatch: false },
            'toUserId',
          );

        includeIds = interactionsFromUser.map((id) =>
          convertToObjectId(id.toString()),
        );
      } else {
        // For potential matches, exclude users you've already interacted with
        this.logger.log(
          `Processing POTENTIAL matches - fetching interactions from user`,
        );
        const interactionsFromUser =
          await this.userInteractionRepository.findWithDistinct(
            { fromUserId: userDoc._id },
            'toUserId',
          );
        this.logger.log(
          `User has ${interactionsFromUser.length} previous interactions to exclude`,
        );

        excludeIds = [
          ...blockedIds,
          ...interactionsFromUser.map((id) => convertToObjectId(id.toString())),
        ];
        this.logger.log(`Total excludeIds count: ${excludeIds.length}`);
      }

      // Build the match condition
      let matchUserIdCondition = {};

      if (matchType === MatchType.POTENTIAL) {
        // For potential matches, just exclude the list
        matchUserIdCondition = { matchUserId: { $nin: excludeIds } };
      } else if (matchType === MatchType.MATCH) {
        // For matches, check both directions
        if (includeIds.length === 0) {
          // No matches found, return condition that matches nothing
          matchUserIdCondition = { _id: { $exists: false } };
        } else {
          matchUserIdCondition = {
            $or: [
              { matchUserId: { $in: includeIds } },
              {
                userId: { $in: includeIds },
                matchUserId: userDoc._id,
              },
            ],
          };
        }
      } else {
        // For matches and likes, include only specific users
        matchUserIdCondition = { matchUserId: { $in: includeIds } };
      }

      this.logger.log(
        `Query match condition: ${JSON.stringify({
          userId: userDoc._id,
          matchScore: { $gt: 0 },
          ...matchUserIdCondition,
        })}`,
      );

      const pipeline: any[] = [
        {
          $match: {
            userId: userDoc._id,
            matchScore: { $gt: 0 },
            ...matchUserIdCondition,
          },
        },
        {
          $lookup: {
            from: 'users',
            localField: 'matchUserId',
            foreignField: '_id',
            as: 'matchProfile',
          },
        },
        { $unwind: '$matchProfile' },
      ];

      // Only apply profile and distance filters for potential matches
      if (matchType === MatchType.POTENTIAL) {
        pipeline.push({
          $match: {
            'matchProfile.hasCompletedProfile': true,
            'matchProfile.dob': {
              $gt: minDateOfBirth,
              $lt: maxDateOfBirth,
            },
          },
        });
      }

      pipeline.push({
        $addFields: {
          // Haversine distance formula with proper radian conversion
          distance: {
            $cond: {
              if: {
                $and: [
                  { $eq: [hasUserLocation, true] },
                  { $isArray: '$matchProfile.location.coordinates' },
                  {
                    $gte: [{ $size: '$matchProfile.location.coordinates' }, 2],
                  },
                ],
              },
              then: {
                $ceil: {
                  $multiply: [
                    6371, // Earth's radius in km
                    2,
                    {
                      $asin: {
                        $min: [
                          1, // Clamp to 1 to avoid floating point errors
                          {
                            $sqrt: {
                              $add: [
                                {
                                  // sin²((lat2-lat1)/2)
                                  $pow: [
                                    {
                                      $sin: {
                                        $divide: [
                                          {
                                            $degreesToRadians: {
                                              $subtract: [
                                                {
                                                  $arrayElemAt: [
                                                    '$matchProfile.location.coordinates',
                                                    1,
                                                  ],
                                                },
                                                userLatitude,
                                              ],
                                            },
                                          },
                                          2,
                                        ],
                                      },
                                    },
                                    2,
                                  ],
                                },
                                {
                                  // cos(lat1) * cos(lat2) * sin²((lon2-lon1)/2)
                                  $multiply: [
                                    {
                                      $cos: { $degreesToRadians: userLatitude },
                                    },
                                    {
                                      $cos: {
                                        $degreesToRadians: {
                                          $arrayElemAt: [
                                            '$matchProfile.location.coordinates',
                                            1,
                                          ],
                                        },
                                      },
                                    },
                                    {
                                      $pow: [
                                        {
                                          $sin: {
                                            $divide: [
                                              {
                                                $degreesToRadians: {
                                                  $subtract: [
                                                    {
                                                      $arrayElemAt: [
                                                        '$matchProfile.location.coordinates',
                                                        0,
                                                      ],
                                                    },
                                                    userLongitude,
                                                  ],
                                                },
                                              },
                                              2,
                                            ],
                                          },
                                        },
                                        2,
                                      ],
                                    },
                                  ],
                                },
                              ],
                            },
                          },
                        ],
                      },
                    },
                  ],
                },
              },
              else: 0,
            },
          },
          finalScore: {
            $multiply: [
              '$matchScore',
              {
                $add: [
                  1,
                  { $multiply: ['$popularityBoost', 0.2] },
                  { $multiply: ['$activityScore', 0.1] },
                ],
              },
            ],
          },
          matchType: { $literal: matchType },
        },
      });
      pipeline.push({
        $project: {
          matchUserId: 1,
          matchScore: 1,
          interestOverlap: 1,
          questionCompatibility: 1,
          distance: 1,
          matchType: 1,
          profile: {
            _id: '$matchProfile._id',
            firstName: '$matchProfile.firstName',
            bio: '$matchProfile.bio',
            agoraUsername: '$matchProfile.agoraUsername',
            address: '$matchProfile.address',
            pictures: '$matchProfile.pictures',
            voiceBioUrl: '$matchProfile.voiceBioUrl',
            voiceBioDuration: '$matchProfile.voiceBioDuration',
            gender: '$matchProfile.gender',
            objective: '$matchProfile.objective',
            isVerified: '$matchProfile.isVerified',
            age: {
              $floor: {
                $divide: [
                  { $subtract: [new Date(), '$matchProfile.dob'] },
                  365.25 * 24 * 60 * 60 * 1000,
                ],
              },
            },
          },
        },
      });

      pipeline.push({ $sort: { finalScore: -1 } });

      const result = await this.aggregateWithPagination(
        pipeline as any,
        pagination,
      );
      return result;
    } catch (error) {
      this.logger.error('Error in findMatches', error);
      throw new BadRequestException(error.message);
    }
  }

  async bulkWrite(operations: any[]) {
    try {
      return this.model.bulkWrite(operations, { ordered: false }) as any;
    } catch (error) {
      throw new BadRequestException(error);
    }
  }

  async findPotentialMatchesForUser(
    userId: string,
    minMatchScore: number = 40,
    limit: number = 100,
  ): Promise<Array<{ matchUserId: string; matchScore: number }>> {
    try {
      // Convert string ID to ObjectId
      const userObjectId = convertToObjectId(userId);

      // Query for matches where the specified user is the primary user
      const query = [
        {
          $match: {
            userId: userObjectId,
            matchScore: { $gte: minMatchScore },
          },
        },
        {
          $project: {
            matchUserId: 1,
            matchScore: 1,
            _id: 0,
          },
        },
        {
          $sort: { matchScore: -1 },
        },
        {
          $limit: limit,
        },
      ];

      return this.aggregate(query as any);
    } catch (error) {
      this.logger.error(
        `Error in findPotentialMatchesForUser: ${error.message}`,
      );
      throw new BadRequestException(error.message);
    }
  }
}

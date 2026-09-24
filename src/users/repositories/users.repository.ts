import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, Types } from 'mongoose';
import { AbstractRepository } from 'src/common/database';
import { User, UserDocument } from '../schemas/user.schema';
import { AccountStatus } from '../enums';

@Injectable()
export class UsersRepository extends AbstractRepository<UserDocument> {
  protected readonly logger = new Logger(UsersRepository.name);

  constructor(@InjectModel(User.name) userModel: Model<UserDocument>) {
    super(userModel);
  }

  async findByEmail(email: string): Promise<UserDocument> {
    const user = await this.model
      .findOne({ email, deleted: false })
      .select('_id firstName lastName email password isEmailVerified googleId accountType');
    return user;
  }

  async findByUserId(id: string): Promise<UserDocument> {
    const user = await this.model
      .findOne({ _id: id, deleted: false })
      .select('_id firstName lastName email password googleId isEmailVerified refreshToken');
    return user;
  }

  async findById(id: string): Promise<any> {
    const document = await this.model
      .findById(id)
      .populate('interests')
      .populate('physicalAppearance')
      .populate({
        path: 'onboardingResponses.question',
        model: 'OnboardingQuestion',
      });
    if (!document) {
      this.logger.warn('User not found with id', id);
      throw new NotFoundException('Document not found.');
    }
    return document;
  }

  async getUserProfile(userId: Types.ObjectId): Promise<UserDocument> {
    console.log('Fetching user profile for ID:', userId);
    const user = await this.model
      .findOne({ _id: userId, deleted: false })
      .populate('interests')
      .populate('physicalAppearance')
      .populate({
        path: 'onboardingResponses.question',
        model: 'OnboardingQuestion',
      });

    return user;
  }

  async getOtherUserProfile(userDoc: UserDocument, userId: Types.ObjectId) {
    console.log('Fetching user profile for ID:', userId);

    const userLongitude = userDoc.location.coordinates[0];
    const userLatitude = userDoc.location.coordinates[1];


    const query = [
      {
        $match: {
          _id: userId, deleted: false
        }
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
                                  { $subtract: [{ $arrayElemAt: ["$matchProfile.location.coordinates", 1] }, userLatitude] },
                                  2
                                ]
                              }
                            },
                            {
                              $sin: {
                                $divide: [
                                  { $subtract: [{ $arrayElemAt: ["$matchProfile.location.coordinates", 1] }, userLatitude] },
                                  2
                                ]
                              }
                            }
                          ]
                        },
                        {
                          $multiply: [
                            { $cos: { $degreesToRadians: userLatitude } },
                            { $cos: { $degreesToRadians: { $arrayElemAt: ["$matchProfile.location.coordinates", 1] } } },
                            {
                              $sin: {
                                $divide: [
                                  { $subtract: [{ $arrayElemAt: ["$matchProfile.location.coordinates", 0] }, userLongitude] },
                                  2
                                ]
                              }
                            },
                            {
                              $sin: {
                                $divide: [
                                  { $subtract: [{ $arrayElemAt: ["$matchProfile.location.coordinates", 0] }, userLongitude] },
                                  2
                                ]
                              }
                            }
                          ]
                        }
                      ]
                    }
                  }
                }
              ]
            }
          },
        }
      },
      {
        $project: {
          _id: "_id",
          firstName: "$firstName",
          objective: "$objective",
          gender: "$gender",
          bio: "$bio",
          agoraUsername: "$agoraUsername",
          age: {
            $floor: {
              $divide: [
                { $subtract: [new Date(), "$dob"] },
                365.25 * 24 * 60 * 60 * 1000,
              ],
            },
          },
          address: "$address",
          pictures: "$pictures",
          isVerified: "$isVerified",
          voiceBioUrl: "$voiceBioUrl",
          voiceBioDuration: "$voiceBioDuration",
        }
      }
    ];

    const result = await this.aggregate(query as any);
    return result[0] ?? null;
  }

  async findPotentialMatches(options: {
    ids?: string[],
    blockedUserIds?: string[],
    gender?: string,
    ageFilter?: any,
    physicalAppearanceFilter?: any,
    dateTypeIds?: string[],
    interestIds?: Types.ObjectId[],
    userId: Types.ObjectId,
    userLocation?: { type: string; coordinates: [number, number] },
    maxDistance?: number, // in kilometers
    limit?: number
  }): Promise<UserDocument[]> {
    console.log('Finding potential matches with options:', options);
    const {
      ids,
      blockedUserIds = [],
      gender,
      userId,
      userLocation,
      maxDistance = 200, // default 100km if location provided but no distance
      ageFilter = { dob: null },
      physicalAppearanceFilter = {},
      dateTypeIds = [],
      interestIds = [],
      limit = 20
    } = options;

    const query: FilterQuery<UserDocument> = {
      hasCompletedProfile: true,
      accountStatus: AccountStatus.ACTIVE,
      _id: { $ne: userId, $nin: blockedUserIds.map(id => new Types.ObjectId(id)) }
    };

    // Apply ID filter if provided
    if (ids && ids.length > 0) {
      query._id = {
        ...query._id,
        $in: ids.map(id => new Types.ObjectId(id))
      };
    }

    // Apply geospatial filter if user location is provided
    if (userLocation && userLocation.coordinates) {
      // Convert km to meters for MongoDB $near query
      const maxDistanceMeters = maxDistance * 1000;
      query.location = {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: userLocation.coordinates
          },
          $maxDistance: maxDistanceMeters
        }
      };
      this.logger.log(`Filtering by distance: ${maxDistance}km from [${userLocation.coordinates}]`);
    }

    // Apply gender filter if provided
    if (gender) {
      query.gender = gender;
    }

    // Apply age filter if provided
    if (ageFilter.dob) {
      query.dob = ageFilter.dob;
    }

    // Apply physical appearance filter if provided
    // if (physicalAppearanceFilter.physicalAppearance) {
    //   query.physicalAppearance = physicalAppearanceFilter.physicalAppearance;
    // }

    // Apply date type filter
    // if (dateTypeIds.length > 0) {
    //   // This needs to match against onboarding responses
    //   query['onboardingResponses.answer'] = { $in: dateTypeIds };
    // }

    // Apply interest filter
    // if (interestIds.length > 0) {
    //   query.interests = { 
    //     $elemMatch: { $in: interestIds }
    //   };
    // }

    console.log('Query for potential matches:', query);

    const result = await this.model.find(query)
      .populate({
        path: 'interests',
        model: 'Interest' // Ensure this matches your Interest model name
      })
      // .populate({
      //   path: 'physicalAppearance',
      //   model: 'PhysicalAppearance' // Ensure this matches your PhysicalAppearance model name
      // })
      .limit(limit)

    return result;
  }
}

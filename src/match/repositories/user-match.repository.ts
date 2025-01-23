import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AbstractRepository } from 'src/common/database';
import { convertToObjectId, getPaginationData } from 'src/common/helpers/helpers';
import { UserDocument } from 'src/users/schemas';
import { FindMatchesDto } from '../dto';
import { UserMatch, UserMatchDocument } from '../schemas';

@Injectable()
export class UserMatchRepository extends AbstractRepository<UserMatchDocument> {
  protected readonly logger = new Logger(UserMatchRepository.name);

  constructor(@InjectModel(UserMatch.name) userMatchModel: Model<UserMatchDocument>) {
    super(userMatchModel);
  }

  async findMatches(userDoc: UserDocument, options: FindMatchesDto, 
    blockedUsers: string[] = [], interactedUsers: string[] = []) {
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
              $nin: [...blockedUsers, ...interactedUsers].map(id => convertToObjectId(id.toString()))
            }
          }
        },
        {
          $lookup: {
            from: "users",
            localField: 'matchUserId',
            foreignField: '_id',
            as: 'matchProfile'
          }
        },
        { $unwind: '$matchProfile' },
        {
          $match: {
            'matchProfile.hasCompletedProfile': true,
            'matchProfile.dob': { 
              $gt: minDateOfBirth,
              $lt: maxDateOfBirth
            },
            'matchProfile.location': {
              $near: {
                $geometry: userDoc?.location,
                $maxDistance: maxDistance * 1000 // Convert km to meters
              }
            }
          }
        },
        {
          $addFields: {
            distance: {
              $divide: [
                {
                  $distance: {
                    from: userDoc?.location,
                    to: '$matchProfile.location'
                  }
                },
                1000 // Convert meters to kilometers
              ]
            }
          }
        },
        {
          $addFields: {
            finalScore: {
              $multiply: [
                '$matchScore',
                {
                  $add: [
                    1,
                    { $multiply: ['$popularityBoost', 0.2] },  // Popularity boost
                    { $multiply: ['$activityScore', 0.1] }     // Activity score
                  ]
                }
              ]
            }
          }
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
                    365.25 * 24 * 60 * 60 * 1000
                  ]
                }
              }
            }
          }
        },
        { $sort: { finalScore: -1 } }
      ]);

      return await this.aggregateWithPagination(query as any, pagination);
    } catch (error) {
      throw new BadRequestException(error);
    }
  }

  async bulkWrite(operations: any[]) {
    try {
      return this.model.bulkWrite(operations, { ordered: false }) as any;
    } catch (error) {
      throw new BadRequestException(error);
    }
  }
}
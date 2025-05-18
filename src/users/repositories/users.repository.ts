import { Injectable, Logger } from '@nestjs/common';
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

  async getUserProfile(userId: Types.ObjectId): Promise<UserDocument> {
    console.log('Fetching user profile for ID:', userId);
    const user = await this.model
      .findOne({ _id: userId, deleted: false })
      .populate('interests')
      .populate('physicalAppearance');

    return user;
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
    limit?: number
  }): Promise<UserDocument[]> {
    console.log('Finding potential matches with options:', options);
    const { 
      ids, 
      blockedUserIds = [], 
      gender, 
      userId,
      ageFilter = { dob: null }, 
      physicalAppearanceFilter = {},
      dateTypeIds = [],
      interestIds = [],
      limit = 20
    } = options;
    
    const query: FilterQuery<UserDocument> = {
      hasCompletedProfile: true,
      accountStatus: AccountStatus.ACTIVE,
      _id: {  $ne: userId, $nin: blockedUserIds.map(id => new Types.ObjectId(id))}
    };
    
    // Apply ID filter if provided
    if (ids && ids.length > 0) {
      query._id = {
        ...query._id,
        $in: ids.map(id => new Types.ObjectId(id))
      };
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
    
    const result =  await this.model.find(query)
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

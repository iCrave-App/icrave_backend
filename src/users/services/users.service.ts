import {
  BadRequestException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtPayload } from 'src/auth/interfaces/jwt-payload.interface';
import { User, UserDocument } from '../schemas/user.schema';
import { UsersRepository } from '../repositories';
import mongoose, { FilterQuery, Types } from 'mongoose';
import { AccountStatus, AccountType, Gender } from '../enums';
import { UpdatePushTokenDto } from '../dto';
import { AgoraProvider } from 'src/common/providers';
import { generateAgoraChannelName, generateAgoraUid, generateAgoraUsername } from 'src/common/helpers/helpers';
import { ExceptionHelper } from 'src/common/helpers/error-handler';

@Injectable()
export class UsersService {
  protected readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly agoraProvider: AgoraProvider,
  ) {}

  async createUser(createUserDto: Partial<UserDocument>) {
    return await this.usersRepository.create(createUserDto);
  }
  
  async getUserProfile(user: UserDocument) {
    return await this.usersRepository.getUserProfile(user._id);
  }

  async getToken(user: UserDocument) {
    try {
      let agoraUsername = user?.agoraUsername;
      if(!user?.agoraUsername) {
        agoraUsername = generateAgoraUsername();
        await this.agoraProvider.createChatUser(agoraUsername);
        await this.usersRepository.updateOne({ _id: user._id }, { agoraUsername})
      }
    
      return this.agoraProvider.generateUserToken(user.agoraUsername);
    } catch (error) {
      this.logger.error(error);
      return null;
    }
  }

  async generateRtcToken(user: UserDocument, receiverId: string) {
    try {
      if(user._id.toString() === receiverId) return null;
      const channelName = generateAgoraChannelName(user._id.toString(), receiverId);
      const token = this.agoraProvider.generateRtcToken(channelName);
      return { token, channelName };
    } catch (error) {
      this.logger.error(error);
      return null;
    }
  }

  async generateRtmToken(user: UserDocument) {
    try {
      let agoraUsername = user?.agoraUsername;
      if(!user?.agoraUsername) {
        agoraUsername = generateAgoraUsername();
        await this.agoraProvider.createChatUser(agoraUsername);
        await this.usersRepository.updateOne({ _id: user._id }, { agoraUsername })
      }
      return this.agoraProvider.generateUserToken(agoraUsername);
    } catch (error) {
      this.logger.error(error);
      return null;
    }
  }

  async generateMultipleAgoraToken(user: UserDocument) {
    try {
      const users = await this.usersRepository.find({});
      
      for (let user of users) {
        const agoraUsername = generateAgoraUsername();
        await this.agoraProvider.createChatUser(agoraUsername);
        await this.usersRepository.updateOne({ _id: user._id }, { agoraUsername }) 
      }
    } catch (error) {
      this.logger.error(error);
      return null;
    }
  }

  async findById(id: string) {
    if(!mongoose.Types.ObjectId.isValid(id)) throw new BadRequestException('Invalid ID');
    return await this.usersRepository.findById(id);
  }

  async findByUserId(id: string) {
    if(!mongoose.Types.ObjectId.isValid(id)) throw new BadRequestException('Invalid ID');
    return await this.usersRepository.findByUserId(id);
  }

  async toggleUserAccountStatus(id: string) {
    const user = await this.usersRepository.findById(id);
    if(!user) throw new BadRequestException('User not found');

    const newStatus = user.accountStatus === AccountStatus.ACTIVE ? AccountStatus.INACTIVE : AccountStatus.ACTIVE;
    await this.usersRepository.findOneAndUpdate({ _id: id }, { accountStatus: newStatus });
  }

  async update(id: string, updateUserDto: Partial<UserDocument>) {
    const user = await this.usersRepository.findOneAndUpdate({ _id: id }, updateUserDto);
    return user as UserDocument;
  }

  async findByEmail(email: string) {
    return await this.usersRepository.findByEmail(email);
  }

  async findUser(filter: FilterQuery<UserDocument>){
    const user = await this.usersRepository.findDoc(filter);
    return user as UserDocument;
  }

  async markEmailAsConfirmed(id: string) {
    await this.usersRepository.findOneAndUpdate({ _id: id }, { isEmailVerified: true });
  }

  async markPhoneAsConfirmed(id: string) {
    await this.usersRepository.findOneAndUpdate({ _id: id }, { isPhoneVerified: true });
  }

  async validateUser(payload: JwtPayload) {
    try {  
      const user = await this.usersRepository.findById(payload.sub);
      if (!user) throw new UnauthorizedException('Unathorized');
      if (user.accountStatus !== AccountStatus.ACTIVE || user.deleted)
        throw new UnauthorizedException('Unathorized');
      return user;
    } catch (error) {
      this.logger.error(error);
      ExceptionHelper.handleException(error)
    }
  }

  async deleteAccount(user: UserDocument) {
    await this.usersRepository.updateOne({ _id: user._id }, { deleted: true, accountStatus: AccountStatus.INACTIVE })
  }

  async updatePushToken(user: UserDocument, payload: UpdatePushTokenDto) {
    await this.usersRepository.findOneAndUpdate({ _id: user._id }, { pushToken: payload.pushToken });
  }

  async getUsersCount(filter?: FilterQuery<UserDocument>) {
    return await this.usersRepository.count(filter || {});
  }

  async getNewUsersToday() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    return await this.usersRepository.count({
      createdAt: {
        $gte: today,
        $lt: tomorrow
      }
    });
  }

  async getAllUsersForAdmin(query: any) {
    const { page = 1, limit = 10, search, status } = query;
    const filter: FilterQuery<UserDocument> = {};
    
    if (search) {
      filter.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }
    
    if (status) {
      filter.accountStatus = status;
    }
    
    const skip = (page - 1) * limit;
    const users = await this.usersRepository.find(filter, null, {
      skip,
      limit: parseInt(limit),
      sort: { createdAt: -1 }
    });
    
    const total = await this.usersRepository.count(filter);
    
    return {
      users,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    };
  }

  async banUser(userId: string, reason?: string) {
    const user = await this.usersRepository.findById(userId);
    if (!user) throw new BadRequestException('User not found');
    
    await this.usersRepository.findOneAndUpdate(
      { _id: userId },
      { 
        accountStatus: AccountStatus.BANNED,
        banReason: reason,
        bannedAt: new Date()
      }
    );
    
    return { message: 'User banned successfully' };
  }

  async unbanUser(userId: string) {
    const user = await this.usersRepository.findById(userId);
    if (!user) throw new BadRequestException('User not found');
    
    await this.usersRepository.findOneAndUpdate(
      { _id: userId },
      { 
        accountStatus: AccountStatus.ACTIVE,
        $unset: { banReason: 1, bannedAt: 1 }
      }
    );
    
    return { message: 'User unbanned successfully' };
  }

  async seedDummyData() {
    const sampleUserData: Partial<User>[] = [
      {
        firstName: "Chidi",
        lastName: "Okonkwo",
        email: "chidi.okonkwo@example.com",
        address: "12 Lekki Phase 1, Lagos",
        isEmailVerified: true,
        isPhoneVerified: true,
        accountType: AccountType.USER,
        accountStatus: AccountStatus.ACTIVE,
        phoneNumber: "2348012345678",
        countryCode: "234",
        partPhoneNumber: "8012345678",
        gender: Gender.MALE,
        dob: new Date("1990-05-15"),
        location: {
          type: "Point",
          coordinates: [3.4877, 6.5241]
        },
        hasCompletedProfile: true,
        preferredDistance: 50,
        objective: "Looking for a serious relationship",
        interests: [
          new Types.ObjectId("678cded3d18824246f503633"), // House Parties
          new Types.ObjectId("678cded3d18824246f503641"), // Spotify
          new Types.ObjectId("678cded3d18824246f50364a"),  // Cafe Hopping
          new Types.ObjectId("678cded3d18824246f503651"), // Travel
          new Types.ObjectId("678cded3d18824246f503638"), // Gym
          new Types.ObjectId("678cded3d18824246f50365c"), // Soccer
          new Types.ObjectId("678cded3d18824246f503644"), // Fantasy Movies
          new Types.ObjectId("678cded3d18824246f503636"), // Self Care
          new Types.ObjectId("678cded3d18824246f50364f"), // Walking
          new Types.ObjectId("678cded3d18824246f503658")  // Hip Hop
        ],
        onboardingResponses: [
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c430"),
            answer: "A few times a week",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c42f"),
            answer: "Non-Smoker",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c435"),
            answer: "Leo",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c433"),
            answer: "Quality time",
            category: "preferences"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c436"),
            answer: "Smoking",
            category: "dealbreakers"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c42e"),
            answer: "Socially on weekends",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c431"),
            answer: "Dog",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c432"),
            answer: "Direct and to the point",
            category: "preferences"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c434"),
            answer: "Bachelor's Degree",
            category: "lifestyle"
          }
        ],
        pictures: [
          { url: `https://randomuser.me/api/portraits/men/99.jpg`, current: true, order: 1 }
        ]
      },
      {
        firstName: "Adanna",
        lastName: "Nwosu",
        email: "adanna.nwosu@example.com",
        address: "45 Victoria Island, Lagos",
        isEmailVerified: true,
        isPhoneVerified: true,
        accountType: AccountType.USER,
        accountStatus: AccountStatus.ACTIVE,
        phoneNumber: "2348087654320",
        countryCode: "234",
        partPhoneNumber: "8087654320",
        gender: Gender.FEMALE,
        dob: new Date("1993-08-22"),
        location: {
          type: "Point", 
          coordinates: [3.4198, 6.4699]
        },
        hasCompletedProfile: true,
        preferredDistance: 30,
        objective: "Seeking a meaningful connection",
        interests: [
          new Types.ObjectId("678cded3d18824246f503636"), // Self Care
          new Types.ObjectId("678cded3d18824246f50365e"), // Skincare
          new Types.ObjectId("678cded3d18824246f503651"), // Travel
          new Types.ObjectId("678cded3d18824246f503644"), // Fantasy Movies
          new Types.ObjectId("678cded3d18824246f503658"), // Hip Hop
          new Types.ObjectId("678cded3d18824246f50364a"), // Cafe Hopping
          new Types.ObjectId("678cded3d18824246f503633"), // House Parties
          new Types.ObjectId("678cded3d18824246f503638"), // Gym
          new Types.ObjectId("678cded3d18824246f50364f"), // Walking
          new Types.ObjectId("678cded3d18824246f503641")  // Spotify
        ],
        onboardingResponses: [
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c430"),
            answer: "Occasionally",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c42f"),
            answer: "Social Smoker",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c435"),
            answer: "Virgo",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c433"),
            answer: "Words of affirmation",
            category: "preferences"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c436"),
            answer: "Drinking",
            category: "dealbreakers"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c42e"),
            answer: "Occasionally",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c431"),
            answer: "Cat",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c432"),
            answer: "Friendly and casual",
            category: "preferences"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c434"),
            answer: "Master's Degree",
            category: "lifestyle"
          }
        ],
        pictures: [
          { url: `https://randomuser.me/api/portraits/women/91.jpg`, current: true, order: 1 }
        ]
      },
      {
        firstName: "Oluwaseun",
        lastName: "Akinwande",
        email: "oluwaseun.akinwande@example.com",
        address: "78 Ikeja, Lagos",
        isEmailVerified: true,
        isPhoneVerified: true,
        accountType: AccountType.USER,
        accountStatus: AccountStatus.ACTIVE,
        phoneNumber: "2348055667788",
        countryCode: "234",
        partPhoneNumber: "8055667788",
        gender: Gender.MALE,
        dob: new Date("1988-11-30"),
        location: {
          type: "Point",
          coordinates: [3.3792, 6.5833]
        },
        hasCompletedProfile: true,
        preferredDistance: 40,
        objective: "Want to meet new people",
        interests: [
          new Types.ObjectId("678cded3d18824246f50365c"), // Soccer
          new Types.ObjectId("678cded3d18824246f503638"), // Gym
          new Types.ObjectId("678cded3d18824246f503658"), // Hip Hop
          new Types.ObjectId("678cded3d18824246f503633"), // House Parties
          new Types.ObjectId("678cded3d18824246f503641"), // Spotify
          new Types.ObjectId("678cded3d18824246f50364a"), // Cafe Hopping
          new Types.ObjectId("678cded3d18824246f503651"), // Travel
          new Types.ObjectId("678cded3d18824246f503644"), // Fantasy Movies
          new Types.ObjectId("678cded3d18824246f503636"), // Self Care
          new Types.ObjectId("678cded3d18824246f50364f")  // Walking
        ],
        onboardingResponses: [
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c430"),
            answer: "Everyday",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c42f"),
            answer: "Smokes when drinking",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c435"),
            answer: "Sagittarius",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c433"),
            answer: "Acts of service",
            category: "preferences"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c436"),
            answer: "Long-distance relationships",
            category: "dealbreakers"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c42e"),
            answer: "Most nights",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c431"),
            answer: "Don't have but love pets",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c432"),
            answer: "Expressive and emotional",
            category: "preferences"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c434"),
            answer: "PhD",
            category: "lifestyle"
          }
        ],
        pictures: [
          { url: `https://randomuser.me/api/portraits/men/80.jpg`, current: true, order: 1 }
        ]
      },
      {
        firstName: "Chidi",
        lastName: "Okonkwo",
        email: "chidi.okonkwo@example.com",
        address: "12 Lekki Phase 1, Lagos",
        isEmailVerified: true,
        isPhoneVerified: true,
        accountType: AccountType.USER,
        accountStatus: AccountStatus.ACTIVE,
        phoneNumber: "08012345678",
        countryCode: "+234",
        partPhoneNumber: "12345678",
        gender: Gender.MALE,
        dob: new Date("1990-05-15"),
        location: {
          type: "Point",
          coordinates: [3.4877, 6.5241]
        },
        hasCompletedProfile: true,
        preferredDistance: 50,
        objective: "Looking for a serious relationship",
        interests: [
          new Types.ObjectId("678cded3d18824246f503633"), // House Parties
          new Types.ObjectId("678cded3d18824246f503641"), // Spotify
          new Types.ObjectId("678cded3d18824246f50364a"),  // Cafe Hopping
          new Types.ObjectId("678cded3d18824246f503651"), // Travel
          new Types.ObjectId("678cded3d18824246f503638"), // Gym
          new Types.ObjectId("678cded3d18824246f50365c"), // Soccer
          new Types.ObjectId("678cded3d18824246f503644"), // Fantasy Movies
          new Types.ObjectId("678cded3d18824246f503636"), // Self Care
          new Types.ObjectId("678cded3d18824246f50364f"), // Walking
          new Types.ObjectId("678cded3d18824246f503658")  // Hip Hop
        ],
        onboardingResponses: [
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c430"),
            answer: "A few times a week",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c42f"),
            answer: "Non-Smoker",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c435"),
            answer: "Leo",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c433"),
            answer: "Quality time",
            category: "preferences"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c436"),
            answer: "Smoking",
            category: "dealbreakers"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c42e"),
            answer: "Socially on weekends",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c431"),
            answer: "Dog",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c432"),
            answer: "Direct and to the point",
            category: "preferences"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c434"),
            answer: "Bachelor's Degree",
            category: "lifestyle"
          }
        ],
        pictures: [
          { url: `https://randomuser.me/api/portraits/men/80.jpg`, current: true, order: 1 }
        ]
      },
      {
        firstName: "Adanna",
        lastName: "Nwosu",
        email: "adanna.nwosu@example.com",
        address: "45 Victoria Island, Lagos",
        isEmailVerified: true,
        isPhoneVerified: true,
        accountType: AccountType.USER,
        accountStatus: AccountStatus.ACTIVE,
        phoneNumber: "2348087694322",
        countryCode: "234",
        partPhoneNumber: "8087694322",
        gender: Gender.FEMALE,
        dob: new Date("1993-08-22"),
        location: {
          type: "Point", 
          coordinates: [3.4198, 6.4699]
        },
        hasCompletedProfile: true,
        preferredDistance: 30,
        objective: "Seeking a meaningful connection",
        interests: [
          new Types.ObjectId("678cded3d18824246f503636"), // Self Care
          new Types.ObjectId("678cded3d18824246f50365e"), // Skincare
          new Types.ObjectId("678cded3d18824246f503651"), // Travel
          new Types.ObjectId("678cded3d18824246f503644"), // Fantasy Movies
          new Types.ObjectId("678cded3d18824246f503658"), // Hip Hop
          new Types.ObjectId("678cded3d18824246f50364a"), // Cafe Hopping
          new Types.ObjectId("678cded3d18824246f503633"), // House Parties
          new Types.ObjectId("678cded3d18824246f503638"), // Gym
          new Types.ObjectId("678cded3d18824246f50364f"), // Walking
          new Types.ObjectId("678cded3d18824246f503641")  // Spotify
        ],
        onboardingResponses: [
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c430"),
            answer: "Occasionally",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c42f"),
            answer: "Social Smoker",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c435"),
            answer: "Virgo",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c433"),
            answer: "Words of affirmation",
            category: "preferences"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c436"),
            answer: "Drinking",
            category: "dealbreakers"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c42e"),
            answer: "Occasionally",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c431"),
            answer: "Cat",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c432"),
            answer: "Friendly and casual",
            category: "preferences"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c434"),
            answer: "Master's Degree",
            category: "lifestyle"
          }
        ],
        pictures: [
          { url: `https://randomuser.me/api/portraits/women/22.jpg`, current: true, order: 1 }
        ]
      },
      {
        firstName: "Oluwaseun",
        lastName: "Akinwande",
        email: "oluwaseun.akinwande@example.com",
        address: "78 Ikeja, Lagos",
        isEmailVerified: true,
        isPhoneVerified: true,
        accountType: AccountType.USER,
        accountStatus: AccountStatus.ACTIVE,
        phoneNumber: "2348055637789",
        countryCode: "234",
        partPhoneNumber: "8055637789",
        gender: Gender.MALE,
        dob: new Date("1988-11-30"),
        location: {
          type: "Point",
          coordinates: [3.3792, 6.5833]
        },
        hasCompletedProfile: true,
        preferredDistance: 40,
        objective: "Want to meet new people",
        interests: [
          new Types.ObjectId("678cded3d18824246f50365c"), // Soccer
          new Types.ObjectId("678cded3d18824246f503638"), // Gym
          new Types.ObjectId("678cded3d18824246f503658"), // Hip Hop
          new Types.ObjectId("678cded3d18824246f503633"), // House Parties
          new Types.ObjectId("678cded3d18824246f503641"), // Spotify
          new Types.ObjectId("678cded3d18824246f50364a"), // Cafe Hopping
          new Types.ObjectId("678cded3d18824246f503651"), // Travel
          new Types.ObjectId("678cded3d18824246f503644"), // Fantasy Movies
          new Types.ObjectId("678cded3d18824246f503636"), // Self Care
          new Types.ObjectId("678cded3d18824246f50364f")  // Walking
        ],
        onboardingResponses: [
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c430"),
            answer: "Everyday",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c42f"),
            answer: "Smokes when drinking",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c435"),
            answer: "Sagittarius",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c433"),
            answer: "Acts of service",
            category: "preferences"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c436"),
            answer: "Long-distance relationships",
            category: "dealbreakers"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c42e"),
            answer: "Most nights",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c431"),
            answer: "Don't have but love pets",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c432"),
            answer: "Expressive and emotional",
            category: "preferences"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c434"),
            answer: "PhD",
            category: "lifestyle"
          }
        ],
        pictures: [
          { url: `https://randomuser.me/api/portraits/men/45.jpg`, current: true, order: 1 }
        ]
      },
      {
        firstName: "Chiamaka",
        lastName: "Eze",
        email: "chiamaka.eze@example.com",
        address: "22 Surulere, Lagos",
        isEmailVerified: true,
        isPhoneVerified: true,
        accountType: AccountType.USER,
        accountStatus: AccountStatus.ACTIVE,
        phoneNumber: "2348099887760",
        countryCode: "234",
        partPhoneNumber: "8099887760",
        gender: Gender.FEMALE,
        dob: new Date("1995-03-10"),
        location: {
          type: "Point",
          coordinates: [3.3673, 6.5067]
        },
        hasCompletedProfile: true,
        preferredDistance: 35,
        objective: "Exploring new connections",
        interests: [
          new Types.ObjectId("678cded3d18824246f503644"), // Fantasy Movies
          new Types.ObjectId("678cded3d18824246f503636"), // Self Care
          new Types.ObjectId("678cded3d18824246f50365e"), // Skincare
          new Types.ObjectId("678cded3d18824246f503651"), // Travel
          new Types.ObjectId("678cded3d18824246f50364a"), // Cafe Hopping
          new Types.ObjectId("678cded3d18824246f503633"), // House Parties
          new Types.ObjectId("678cded3d18824246f503658"), // Hip Hop
          new Types.ObjectId("678cded3d18824246f503641"), // Spotify
          new Types.ObjectId("678cded3d18824246f50364f"), // Walking
          new Types.ObjectId("678cded3d18824246f503638")  // Gym
        ],
        onboardingResponses: [
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c430"),
            answer: "A few times a week",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c42f"),
            answer: "Non-Smoker",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c435"),
            answer: "Pisces",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c433"),
            answer: "Receiving gifts",
            category: "preferences"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c436"),
            answer: "Different religions",
            category: "dealbreakers"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c42e"),
            answer: "Sober Curious",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c431"),
            answer: "Bird",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c432"),
            answer: "Formal and professional",
            category: "preferences"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c434"),
            answer: "Bachelor's Degree",
            category: "lifestyle"
          }
        ],
        pictures: [
          { url: `https://randomuser.me/api/portraits/women/20.jpg`, current: true, order: 1 }
        ]
      },
      {
        firstName: "Emeka",
        lastName: "Obi",
        email: "emeka.obi@example.com",
        address: "56 Yaba, Lagos",
        isEmailVerified: true,
        isPhoneVerified: true,
        accountType: AccountType.USER,
        accountStatus: AccountStatus.ACTIVE,
        phoneNumber: "2348033545566",
        countryCode: "234",
        partPhoneNumber: "8033545566",
        gender: Gender.MALE,
        dob: new Date("1991-07-18"),
        location: {
          type: "Point",
          coordinates: [3.3958, 6.5226]
        },
        hasCompletedProfile: true,
        preferredDistance: 45,
        objective: "Building meaningful relationships",
        interests: [
          new Types.ObjectId("678cded3d18824246f503644"), // Fantasy Movies
          new Types.ObjectId("678cded3d18824246f503636"), // Self Care
          new Types.ObjectId("678cded3d18824246f50365e"), // Skincare
          new Types.ObjectId("678cded3d18824246f503651"), // Travel
          new Types.ObjectId("678cded3d18824246f50364a"), // Cafe Hopping
          new Types.ObjectId("678cded3d18824246f503633"), // House Parties
          new Types.ObjectId("678cded3d18824246f503658"), // Hip Hop
          new Types.ObjectId("678cded3d18824246f503641"), // Spotify
          new Types.ObjectId("678cded3d18824246f50364f"), // Walking
          new Types.ObjectId("678cded3d18824246f503638")  // Gym
        ],
        onboardingResponses: [
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c430"),
            answer: "A few times a week",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c42f"),
            answer: "Non-Smoker",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c435"),
            answer: "Pisces",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c433"),
            answer: "Receiving gifts",
            category: "preferences"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c436"),
            answer: "Different religions",
            category: "dealbreakers"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c42e"),
            answer: "Sober Curious",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c431"),
            answer: "Bird",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c432"),
            answer: "Formal and professional",
            category: "preferences"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c434"),
            answer: "Bachelor's Degree",
            category: "lifestyle"
          }
        ],
        pictures: [
          { url: "https://example.com/chiamaka.jpg", current: true, order: 1 }
        ]
      },
      {
        firstName: "Folake",
        lastName: "Adenuga",
        email: "folake.adenuga@example.com",
        address: "15 Ikeja GRA, Lagos",
        isEmailVerified: true,
        isPhoneVerified: true,
        accountType: AccountType.USER,
        accountStatus: AccountStatus.ACTIVE,
        phoneNumber: "2348056778899",
        countryCode: "234",
        partPhoneNumber: "8056778899",
        gender: Gender.FEMALE,
        dob: new Date("1994-04-25"),
        location: {
          type: "Point",
          coordinates: [3.3457, 6.5764]
        },
        hasCompletedProfile: true,
        preferredDistance: 40,
        objective: "Finding a compatible partner",
        interests: [
          new Types.ObjectId("678cded3d18824246f503644"), // Fantasy Movies
          new Types.ObjectId("678cded3d18824246f50365e"), // Skincare
          new Types.ObjectId("678cded3d18824246f503636"), // Self Care
          new Types.ObjectId("678cded3d18824246f503651"), // Travel
          new Types.ObjectId("678cded3d18824246f50364a"), // Cafe Hopping
          new Types.ObjectId("678cded3d18824246f503633"), // House Parties
          new Types.ObjectId("678cded3d18824246f503658"), // Hip Hop
          new Types.ObjectId("678cded3d18824246f503641"), // Spotify
          new Types.ObjectId("678cded3d18824246f50364f"), // Walking
          new Types.ObjectId("678cded3d18824246f503638")  // Gym
        ],
        onboardingResponses: [
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c430"),
            answer: "A few times a week",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c42f"),
            answer: "Social Smoker",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c435"),
            answer: "Aries",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c433"),
            answer: "Quality time",
            category: "preferences"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c436"),
            answer: "Drinking",
            category: "dealbreakers"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c42e"),
            answer: "Occasionally",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c431"),
            answer: "Cat",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c432"),
            answer: "Friendly and casual",
            category: "preferences"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c434"),
            answer: "Bachelor's Degree",
            category: "lifestyle"
          }
        ],
        pictures: [
          { url: `https://randomuser.me/api/portraits/women/56.jpg`, current: true, order: 1 }
        ]
      },
      {
        firstName: "Babatunde",
        lastName: "Adebayo",
        email: "babatunde.adebayo@example.com",
        address: "34 Gbagada, Lagos",
        isEmailVerified: true,
        isPhoneVerified: true,
        accountType: AccountType.USER,
        accountStatus: AccountStatus.ACTIVE,
        phoneNumber: "2348055112273",
        countryCode: "234",
        partPhoneNumber: "8055112273",
        gender: Gender.MALE,
        dob: new Date("1989-09-12"),
        location: {
          type: "Point",
          coordinates: [3.4419, 6.5653]
        },
        hasCompletedProfile: true,
        preferredDistance: 50,
        objective: "Seeking a long-term relationship",
        interests: [
          new Types.ObjectId("678cded3d18824246f50365c"), // Soccer
          new Types.ObjectId("678cded3d18824246f503638"), // Gym
          new Types.ObjectId("678cded3d18824246f503651"), // Travel
          new Types.ObjectId("678cded3d18824246f503644"), // Fantasy Movies
          new Types.ObjectId("678cded3d18824246f503633"), // House Parties
          new Types.ObjectId("678cded3d18824246f503641"), // Spotify
          new Types.ObjectId("678cded3d18824246f50364a"), // Cafe Hopping
          new Types.ObjectId("678cded3d18824246f503658"), // Hip Hop
          new Types.ObjectId("678cded3d18824246f503636"), // Self Care
          new Types.ObjectId("678cded3d18824246f50364f")  // Walking
        ],
        onboardingResponses: [
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c430"),
            answer: "Everyday",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c42f"),
            answer: "Non-Smoker",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c435"),
            answer: "Gemini",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c433"),
            answer: "Acts of service",
            category: "preferences"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c436"),
            answer: "Long-distance relationships",
            category: "dealbreakers"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c42e"),
            answer: "Socially on weekends",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c431"),
            answer: "Dog",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c432"),
            answer: "Direct and to the point",
            category: "preferences"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c434"),
            answer: "Master's Degree",
            category: "lifestyle"
          }
        ],
        pictures: [
          { url: `https://randomuser.me/api/portraits/men/82.jpg`, current: true, order: 1 }
        ]
      },
      {
        firstName: "Amina",
        lastName: "Mohammed",
        email: "amina.mohammed@example.com",
        address: "67 Victoria Island, Lagos",
        isEmailVerified: true,
        isPhoneVerified: true,
        accountType: AccountType.USER,
        accountStatus: AccountStatus.ACTIVE,
        phoneNumber: "2348077889901",
        countryCode: "234",
        partPhoneNumber: "8077889901",
        gender: Gender.FEMALE,
        dob: new Date("1992-11-05"),
        location: {
          type: "Point",
          coordinates: [3.4279, 6.4638]
        },
        hasCompletedProfile: true,
        preferredDistance: 35,
        objective: "Exploring new connections",
        interests: [
          new Types.ObjectId("678cded3d18824246f503644"), // Fantasy Movies
          new Types.ObjectId("678cded3d18824246f50365e"), // Skincare
          new Types.ObjectId("678cded3d18824246f503636"), // Self Care
          new Types.ObjectId("678cded3d18824246f503651"), // Travel
          new Types.ObjectId("678cded3d18824246f50364a"), // Cafe Hopping
          new Types.ObjectId("678cded3d18824246f503633"), // House Parties
          new Types.ObjectId("678cded3d18824246f503658"), // Hip Hop
          new Types.ObjectId("678cded3d18824246f503641"), // Spotify
          new Types.ObjectId("678cded3d18824246f50364f"), // Walking
          new Types.ObjectId("678cded3d18824246f503638")  // Gym
        ],
        onboardingResponses: [
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c430"),
            answer: "A few times a week",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c42f"),
            answer: "Social Smoker",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c435"),
            answer: "Scorpio",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c433"),
            answer: "Words of affirmation",
            category: "preferences"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c436"),
            answer: "Different religions",
            category: "dealbreakers"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c42e"),
            answer: "Occasionally",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c431"),
            answer: "Cat",
            category: "lifestyle"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c432"),
            answer: "Friendly and casual",
            category: "preferences"
          },
          {
            _id: new Types.ObjectId("678cddfab4f73b72b340c434"),
            answer: "Bachelor's Degree",
            category: "lifestyle"
          }
        ],
        pictures: [
          { url: `https://randomuser.me/api/portraits/women/35.jpg`, current: true, order: 1 }
        ]
      }      
    ];
  
    await this.usersRepository.insertMany(sampleUserData);
  }
}

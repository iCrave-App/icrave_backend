import {
  BadRequestException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtPayload } from 'src/auth/interfaces/jwt-payload.interface';
import { UserDocument } from './schemas/user.schema';
import { UsersRepository } from './repositories';
import mongoose, { FilterQuery } from 'mongoose';
import { AccountStatus } from './enums';
import { CompleteUserProfileDto, UpdatePushTokenDto } from './dto';
import { TransactionHelperService } from 'src/common/services';
import { AgoraProvider } from 'src/common/providers';
import { generateAgoraChannelName, generateAgoraUid, generateAgoraUsername } from 'src/common/helpers/helpers';

@Injectable()
export class UsersService {
  protected readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly transactionHelperService: TransactionHelperService,
    private readonly agoraProvider: AgoraProvider,
  ) {}

  async createUser(createUserDto: Partial<UserDocument>) {
    return await this.usersRepository.create(createUserDto);
  }
  
  async getUserProfile(user: UserDocument) {
    return await this.usersRepository.findById(user._id.toString());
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
      const uid = generateAgoraUid()
      return this.agoraProvider.generateRtcToken(channelName, uid);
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
      return this.agoraProvider.generateRtmToken(agoraUsername);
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
      throw new UnauthorizedException('Unathorized');
    }
  }

  async deleteAccount(user: UserDocument) {
    await this.usersRepository.updateOne({ _id: user._id }, { deleted: true, accountStatus: AccountStatus.INACTIVE })
  }

  async updatePushToken(user: UserDocument, payload: UpdatePushTokenDto) {
    await this.usersRepository.findOneAndUpdate({ _id: user._id }, { pushToken: payload.pushToken });
  }

  async completeUserProfile(user: UserDocument, payload: CompleteUserProfileDto) {
    if(user?.hasCompletedProfile) throw new BadRequestException("Profile Completed Already");
    const { firstName, lastName, dob, gender, objective, preferredDistance, email } = payload;

    const agoraUsername = generateAgoraUsername();

    await this.transactionHelperService.runTransaction(
      async (session: mongoose.ClientSession) => {
        await this.agoraProvider.createChatUser(agoraUsername);
  
        await this.usersRepository.updateOne({ _id: user._id }, { 
          hasCompletedProfile: true,
          firstName, lastName, dob, gender, objective, preferredDistance, 
          email, agoraUsername
        }, session);
      },
    );
  }
}

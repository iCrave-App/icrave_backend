import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AbstractRepository } from 'src/common/database';
import { User, UserDocument } from '../schemas/user.schema';

@Injectable()
export class UsersRepository extends AbstractRepository<UserDocument> {
  protected readonly logger = new Logger(UsersRepository.name);

  constructor(@InjectModel(User.name) userModel: Model<UserDocument>) {
    super(userModel);
  }

  async findByEmail(email: string): Promise<UserDocument> {
    const user = await this.model
      .findOne({ email, deleted: false })
      .select('_id firstName lastName email password isEmailVerified googleId streak streakPoints');
    return user;
  }

  async findByUserId(id: string): Promise<UserDocument> {
    const user = await this.model
      .findOne({ _id: id, deleted: false })
      .select('_id firstName lastName email password googleId isEmailVerified refreshToken');
    return user;
  }
}

import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AbstractRepository } from 'src/common/database';
import { UserBlock, UserBlockDocument } from '../schemas';

@Injectable()
export class UserBlockRepository extends AbstractRepository<UserBlockDocument> {
  protected readonly logger = new Logger(UserBlockRepository.name);

  constructor(@InjectModel(UserBlock.name) userBlockModel: Model<UserBlockDocument>) {
    super(userBlockModel);
  }
}
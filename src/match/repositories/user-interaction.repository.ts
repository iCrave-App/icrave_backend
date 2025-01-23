import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AbstractRepository } from 'src/common/database';
import { UserInteraction, UserInteractionDocument } from '../schemas';

@Injectable()
export class UserInteractionRepository extends AbstractRepository<UserInteractionDocument> {
  protected readonly logger = new Logger(UserInteractionRepository.name);

  constructor(@InjectModel(UserInteraction.name) userInteractionModel: Model<UserInteractionDocument>) {
    super(userInteractionModel);
  }
}
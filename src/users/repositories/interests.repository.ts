import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AbstractRepository } from 'src/common/database';
import { Interest, InterestDocument } from '../schemas';

@Injectable()
export class InterestsRepository extends AbstractRepository<InterestDocument> {
  protected readonly logger = new Logger(InterestsRepository.name);

  constructor(@InjectModel(Interest.name) interestModel: Model<InterestDocument>) {
    super(interestModel);
  }
}
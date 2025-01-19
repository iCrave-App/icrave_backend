import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AbstractRepository } from 'src/common/database';
import { OnboardingQuestion, OnboardingQuestionDocument } from '../schemas';

@Injectable()
export class OnboardingQuestionRepository extends AbstractRepository<OnboardingQuestionDocument> {
  protected readonly logger = new Logger(OnboardingQuestionRepository.name);

  constructor(@InjectModel(OnboardingQuestion.name) interestModel: Model<OnboardingQuestionDocument>) {
    super(interestModel);
  }
}
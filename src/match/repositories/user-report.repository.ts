import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AbstractRepository } from 'src/common/database';
import { UserReport, UserReportDocument } from '../schemas';

@Injectable()
export class UserReportRepository extends AbstractRepository<UserReportDocument> {
  protected readonly logger = new Logger(UserReportRepository.name);

  constructor(@InjectModel(UserReport.name) userReportModel: Model<UserReportDocument>) {
    super(userReportModel);
  }
}

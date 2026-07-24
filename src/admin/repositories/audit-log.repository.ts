import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AbstractRepository } from 'src/common/database';
import { AuditLog, AuditLogDocument } from '../schemas/audit-log.schema';

@Injectable()
export class AuditLogRepository extends AbstractRepository<AuditLogDocument> {
  protected readonly logger = new Logger(AuditLogRepository.name);

  constructor(@InjectModel(AuditLog.name) auditLogModel: Model<AuditLogDocument>) {
    super(auditLogModel);
  }
}

import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AbstractRepository } from 'src/common/database';
import { PhysicalAppearance, PhysicalAppearanceDocument } from '../schemas';

@Injectable()
export class PhysicalAppearanceRepository extends AbstractRepository<PhysicalAppearanceDocument> {
  protected readonly logger = new Logger(PhysicalAppearanceRepository.name);

  constructor(@InjectModel(PhysicalAppearance.name) physicalAppearanceModel: Model<PhysicalAppearanceDocument>) {
    super(physicalAppearanceModel);
  }
}
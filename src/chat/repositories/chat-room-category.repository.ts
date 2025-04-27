import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AbstractRepository } from 'src/common/database';
import { ChatRoomCategory, ChatRoomCategoryDocument } from '../schemas';

@Injectable()
export class ChatRoomCategoryRepository extends AbstractRepository<ChatRoomCategoryDocument> {
  protected readonly logger = new Logger(ChatRoomCategoryRepository.name);

  constructor(@InjectModel(ChatRoomCategory.name) chatRoomCategoryModel: Model<ChatRoomCategoryDocument>) {
    super(chatRoomCategoryModel);
  }
}
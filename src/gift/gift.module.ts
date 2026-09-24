import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { GiftController } from './controllers/gift.controller';
import { GiftService } from './services/gift.service';
import { GiftTransaction, GiftTransactionSchema } from './schemas/gift-transaction.schema';
import { User, UserSchema } from '../users/schemas/user.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: GiftTransaction.name, schema: GiftTransactionSchema },
      { name: User.name, schema: UserSchema },
    ]),
  ],
  controllers: [GiftController],
  providers: [GiftService],
  exports: [GiftService],
})
export class GiftModule {}

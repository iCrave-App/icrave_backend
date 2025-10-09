import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { PaymentsController } from './controllers/payments.controller';
import { PaymentsService } from './services/payments.service';
import { GooglePlayService } from './services/google-play.service';
import { AppStoreService } from './services/app-store.service';
import { Subscription, SubscriptionSchema } from './schemas/subscription.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Subscription.name, schema: SubscriptionSchema }
    ]),
  ],
  controllers: [PaymentsController],
  providers: [PaymentsService, GooglePlayService, AppStoreService],
  exports: [PaymentsService]
})
export class PaymentsModule {}
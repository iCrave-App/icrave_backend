import { Module } from '@nestjs/common';
import { AdminController } from './controllers/admin.controller';
import { BlindDateAdminController } from './controllers/blind-date-admin.controller';
import { ChatAdminController } from './controllers/chat-admin.controller';
import { AdminService } from './services/admin.service';
import { BlindDateAdminService } from './services/blind-date-admin.service';
import { ChatAdminService } from './services/chat-admin.service';
import { UsersModule } from '../users/users.module';
import { MatchModule } from '../match/match.module';
import { ChatModule } from '../chat/chat.module';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [UsersModule, MatchModule, ChatModule, NotificationsModule],
  controllers: [AdminController, BlindDateAdminController, ChatAdminController],
  providers: [AdminService, BlindDateAdminService, ChatAdminService],
  exports: [AdminService, BlindDateAdminService, ChatAdminService],
})
export class AdminModule {}
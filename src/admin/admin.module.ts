import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AdminController } from './controllers/admin.controller';
import { AdminService } from './services/admin.service';
import { AuditLogRepository } from './repositories/audit-log.repository';
import { AuditLog, AuditLogSchema } from './schemas/audit-log.schema';
import { UsersModule } from 'src/users/users.module';
import { MatchModule } from 'src/match/match.module';
import { ChatModule } from 'src/chat/chat.module';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: AuditLog.name, schema: AuditLogSchema }]),
    UsersModule,
    MatchModule,
    ChatModule,
  ],
  controllers: [AdminController],
  providers: [AdminService, AuditLogRepository],
  exports: [AdminService],
})
export class AdminModule {}

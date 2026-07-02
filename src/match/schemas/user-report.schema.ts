import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { ReportReason } from '../enums';

export type UserReportDocument = HydratedDocument<UserReport>;

@Schema({
  versionKey: false,
  timestamps: true
})
export class UserReport {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  reportedBy: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  reportedUser: Types.ObjectId;

  @Prop({
    type: String,
    enum: ReportReason,
    required: true,
    index: true
  })
  reason: ReportReason;

  @Prop({ type: String, default: '' })
  description: string;

  @Prop({ type: String, default: 'pending', index: true })
  status: string;
}

export const UserReportSchema = SchemaFactory.createForClass(UserReport);
UserReportSchema.index({ reportedBy: 1, reportedUser: 1 }, { unique: true });

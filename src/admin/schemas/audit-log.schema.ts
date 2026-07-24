import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type AuditLogDocument = HydratedDocument<AuditLog>;

@Schema({ timestamps: true })
export class AuditLog {
  @Prop({ required: true })
  admin: string;

  @Prop({ required: true })
  action: string;

  @Prop({ required: true })
  details: string;

  @Prop({ required: true })
  module: string;

  @Prop({ required: true })
  ipAddress: string;

  @Prop({ required: true, default: 'low' })
  severity: string;

  @Prop({ required: true, default: 'success' })
  status: string;
}

export const AuditLogSchema = SchemaFactory.createForClass(AuditLog);

// Performance indexes
AuditLogSchema.index({ createdAt: -1 }); // sort by most recent
AuditLogSchema.index({ admin: 1 });
AuditLogSchema.index({ module: 1, severity: 1 });

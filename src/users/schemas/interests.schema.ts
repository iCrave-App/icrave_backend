import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type InterestDocument = HydratedDocument<Interest>;

@Schema({
  versionKey: false,
  timestamps: true,
  collation: { locale: 'en', strength: 2 }
})
export class Interest {
  @Prop({ 
    required: true, 
    unique: true, 
    trim: true,
    index: true 
  })
  name: string;

  @Prop({ 
    required: true,
    default: true
  })
  isActive?: boolean;

  @Prop({ 
    type: Number,
    default: 0,
    index: true // For popularity-based queries
  })
  userCount?: number;
}

export const InterestSchema = SchemaFactory.createForClass(Interest);
// Compound index for efficient querying
InterestSchema.index({ isActive: 1, userCount: -1 });
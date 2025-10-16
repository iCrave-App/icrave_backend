import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type FeatureDocument = Feature & Document;

@Schema({ 
  timestamps: true,
  collection: 'features'
})
export class Feature {
  @Prop({ 
    required: true, 
    unique: true,
    trim: true,
    lowercase: true,
    match: /^[a-z0-9_-]+$/,
    maxlength: 50
  })
  key: string;

  @Prop({ 
    required: true,
    trim: true,
    maxlength: 100
  })
  name: string;

  @Prop({ 
    required: true,
    trim: true,
    maxlength: 500
  })
  description: string;

  @Prop({ 
    default: true,
    index: true
  })
  isActive: boolean;

  @Prop({ 
    type: Object,
    default: {}
  })
  metadata?: Record<string, any>;

  @Prop({ 
    type: String,
    enum: ['basic', 'premium', 'enterprise'],
    default: 'basic'
  })
  tier?: string;

  @Prop({ 
    type: [String],
    default: []
  })
  tags?: string[];

  // Timestamps are automatically added by Mongoose when timestamps: true
  createdAt?: Date;
  updatedAt?: Date;
}

export const FeatureSchema = SchemaFactory.createForClass(Feature);

// Indexes for performance optimization
FeatureSchema.index({ key: 1 }, { unique: true });
FeatureSchema.index({ isActive: 1 });
FeatureSchema.index({ tier: 1, isActive: 1 });
FeatureSchema.index({ tags: 1 });
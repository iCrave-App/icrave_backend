import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type CategoryFeatureDocument = CategoryFeature & Document;

@Schema({ 
  timestamps: true,
  collection: 'category_features'
})
export class CategoryFeature {
  @Prop({ 
    type: Types.ObjectId, 
    ref: 'SubscriptionPlanCategory', 
    required: true,
    index: true
  })
  categoryId: Types.ObjectId;

  @Prop({ 
    type: Types.ObjectId, 
    ref: 'Feature', 
    required: true,
    index: true
  })
  featureId: Types.ObjectId;

  @Prop({ 
    default: true,
    index: true
  })
  isActive: boolean;

  @Prop({ 
    type: Object,
    default: {}
  })
  configuration?: Record<string, any>;

  @Prop({ 
    type: Number,
    min: 0
  })
  limit?: number;

  @Prop({ 
    type: String,
    enum: ['unlimited', 'limited', 'disabled'],
    default: 'unlimited'
  })
  accessType?: string;

  @Prop({ 
    type: Number,
    default: 0,
    min: 0
  })
  priority?: number;

  @Prop({ 
    type: Date
  })
  validFrom?: Date;

  @Prop({ 
    type: Date
  })
  validUntil?: Date;

  // Timestamps are automatically added by Mongoose when timestamps: true
  createdAt?: Date;
  updatedAt?: Date;
}

export const CategoryFeatureSchema = SchemaFactory.createForClass(CategoryFeature);

// Unique compound index for category-feature pairs
CategoryFeatureSchema.index(
  { categoryId: 1, featureId: 1 }, 
  { unique: true }
);

// Additional indexes for performance optimization
CategoryFeatureSchema.index({ categoryId: 1, isActive: 1 });
CategoryFeatureSchema.index({ featureId: 1, isActive: 1 });
CategoryFeatureSchema.index({ categoryId: 1, priority: 1 });
CategoryFeatureSchema.index({ validFrom: 1, validUntil: 1 });
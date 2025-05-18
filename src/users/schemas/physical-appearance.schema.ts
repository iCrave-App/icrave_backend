import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { Gender, PhysicalAppearanceCategory } from '../enums';

export type PhysicalAppearanceDocument = HydratedDocument<PhysicalAppearance>;

@Schema({
  versionKey: false,
  timestamps: true,
  collation: { locale: 'en', strength: 2 }
})
export class PhysicalAppearance {
  @Prop({ 
    required: true, 
    trim: true,
  })
  name: string;

  @Prop({ 
    required: true,
    type: String,
    enum: Gender,
    index: true
  })
  gender: Gender;

  @Prop({
    required: true,
    type: String,
    enum: PhysicalAppearanceCategory,
    index: true
  })
  category: PhysicalAppearanceCategory;

  @Prop({ 
    required: true,
    default: true
  })
  isActive?: boolean;

  @Prop({ 
    type: Number,
    default: 0,
    index: true
  })
  userCount?: number;
}

export const PhysicalAppearanceSchema = SchemaFactory.createForClass(PhysicalAppearance);
PhysicalAppearanceSchema.index({ name: 1, gender: 1 }, { unique: true });
PhysicalAppearanceSchema.index({ isActive: 1, gender: 1, userCount: -1 });
PhysicalAppearanceSchema.index({ gender: 1, category: 1 });

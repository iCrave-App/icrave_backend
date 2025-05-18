import { 
  IsOptional, 
  IsString, 
  IsNumber, 
  IsArray, 
  Min, 
  Max, 
  IsDateString, 
  MinLength,
  IsEnum, 
  IsNotEmpty,
  IsMongoId,
  ValidateIf,
  ValidateNested,
  IsNumberString
} from 'class-validator';
import { Type } from 'class-transformer';
import { AgePreferenceType, BlindDateStatus, BlindDateVenueType, DateType } from '../enums';
import { Gender } from 'src/users/enums';
import { Types } from 'mongoose';
import { IFilterDto } from 'src/common/dto';


export class BlindDatePreferencesDto {
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
  maxDistance?: number;

  @IsOptional()
  @IsEnum(AgePreferenceType)
  agePreferenceType?: AgePreferenceType;

  @IsOptional()
  @ValidateIf(o => !o.agePreferenceType)
  @IsNumber()
  @Min(18)
  @Max(99)
  minAge?: number;

  @IsOptional()
  @ValidateIf(o => !o.agePreferenceType)
  @IsNumber()
  @Min(18)
  @Max(99)
  maxAge?: number;

  @IsOptional()
  @IsEnum(Gender)
  gender?: Gender;

  @IsOptional()
  @IsArray()
  @IsMongoId({ each: true })
  interests?: Types.ObjectId[];
  
  @IsOptional()
  @IsArray()
  @IsMongoId({ each: true })
  physicalAppearances?: Types.ObjectId[];
}

export class CreateBlindDateRequestDto {  
  @ValidateNested()
  @Type(() => BlindDatePreferencesDto)
  preferences?: BlindDatePreferencesDto; 
  
  @IsNotEmpty()
  @IsString()
  dateType: string;
  
  @IsOptional()
  @IsArray()
  @IsEnum(BlindDateVenueType, { each: true })
  venueType?: string[];
  
  @IsOptional()
  @IsArray()
  @IsDateString({}, { each: true })
  proposedDates?: string[];
}

export class SelectBlindDateMatchDto {
  @IsNotEmpty()
  @IsMongoId()
  matchUserId: string;
}

export class ProvideDateDetailsDto {
  @IsDateString()
  proposedDate: string;

  @IsString()
  @MinLength(3)
  proposedVenue: string;

  @IsString()
  @MinLength(5)
  venueAddress: string;

  @IsEnum(BlindDateVenueType)
  @IsOptional()
  venueType?: BlindDateVenueType;

  @IsNumberString()
  @IsNotEmpty()
  longitude: string;
  
  @IsNumberString()
  @IsNotEmpty()
  latitude: string;
}

export class RateBlindDateDto {
  @IsNumber()
  @Min(1)
  @Max(5)
  rating: number;

  @IsOptional()
  @IsString()
  feedback?: string;
}

export class GetUserBlindatesDto extends IFilterDto {
  @IsOptional()
  @IsEnum(BlindDateStatus)
  status?: BlindDateStatus;
}